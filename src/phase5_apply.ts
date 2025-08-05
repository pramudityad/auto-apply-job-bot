import { promises as fs } from 'fs';
import { createHash } from 'crypto';
import * as readline from 'readline';
import { Job, Profile, AppliedJob, PhaseResult, ApplicationFormData } from './types';
import { getScrapingTarget } from './selectors';
import { createAuthenticatedPage } from './phase2_login';

const TARGETS_PATH = './data/targets.json';
const PROFILE_PATH = './data/profile.json';
const APPLIED_LOG_PATH = './data/applied.log';
const COVERS_DIR = './data/covers';
const CV_PATH = './data/cv.pdf';
const DEFAULT_PORTAL = 'linkedin';

export async function applyToJobs(portalName: string = DEFAULT_PORTAL): Promise<PhaseResult> {
  const { browser, context, page } = await createAuthenticatedPage(portalName);

  try {
    console.log('📄 Phase 5: Applying to jobs...');

    const jobs = await loadJobs();
    const profile = await loadProfile();
    const appliedUrls = await loadAppliedJobs();

    if (jobs.length === 0) {
      return {
        success: false,
        message: 'No jobs found',
        error: 'Please run the find phase first to collect job listings',
      };
    }

    console.log(`📋 Processing ${jobs.length} jobs...`);
    console.log(`📊 Already applied to ${appliedUrls.size} jobs`);

    const target = getScrapingTarget(portalName);
    let appliedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      console.log(`\n[${i + 1}/${jobs.length}] Processing: ${job.title} at ${job.company || 'Unknown Company'}`);

      if (appliedUrls.has(job.url)) {
        console.log('⏩ Already applied to this job, skipping...');
        skippedCount++;
        continue;
      }

      try {
        const applied = await processJobApplication(page, target, job, profile);
        
        if (applied) {
          await logApplication(job);
          appliedCount++;
          console.log('✅ Application submitted and logged');
          
          await new Promise(resolve => setTimeout(resolve, 3000));
        } else {
          skippedCount++;
        }

      } catch (error) {
        console.error(`❌ Error applying to ${job.title}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        skippedCount++;
      }
    }

    const message = `Applied to ${appliedCount} jobs, skipped ${skippedCount}`;
    console.log(`\n📊 Summary: ${message}`);

    return {
      success: true,
      message,
      data: { applied: appliedCount, skipped: skippedCount, total: jobs.length },
    };

  } catch (error) {
    return {
      success: false,
      message: 'Job application process failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  } finally {
    await context.close();
    await browser.close();
  }
}

async function loadJobs(): Promise<Job[]> {
  try {
    const fileContent = await fs.readFile(TARGETS_PATH, 'utf-8');
    return JSON.parse(fileContent) as Job[];
  } catch (error) {
    throw new Error(`Failed to load jobs: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function loadProfile(): Promise<Profile> {
  try {
    const fileContent = await fs.readFile(PROFILE_PATH, 'utf-8');
    return JSON.parse(fileContent) as Profile;
  } catch (error) {
    throw new Error(`Failed to load profile: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function loadAppliedJobs(): Promise<Set<string>> {
  const appliedUrls = new Set<string>();
  
  try {
    const fileContent = await fs.readFile(APPLIED_LOG_PATH, 'utf-8');
    const lines = fileContent.trim().split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      try {
        const entry: AppliedJob = JSON.parse(line);
        appliedUrls.add(entry.url);
      } catch (error) {
        console.warn(`⚠️  Invalid log entry: ${line}`);
      }
    }
  } catch (error) {
    console.log('📝 No previous applications found, starting fresh');
  }
  
  return appliedUrls;
}

async function processJobApplication(page: any, target: any, job: Job, profile: Profile): Promise<boolean> {
  try {
    console.log(`🌐 Navigating to: ${job.url}`);
    await page.goto(job.url);
    await page.waitForTimeout(3000);

    const applyButton = await page.$(target.selectors.jobDetailsPage.applyButton);
    if (!applyButton) {
      console.log('❌ Apply button not found');
      return false;
    }

    await applyButton.click();
    await page.waitForTimeout(2000);

    const coverLetterHash = generateJobHash(job);
    const coverLetterPath = `${COVERS_DIR}/cover_${coverLetterHash}.txt`;
    
    let coverLetter = '';
    try {
      coverLetter = await fs.readFile(coverLetterPath, 'utf-8');
    } catch (error) {
      console.log('⚠️  Cover letter not found, proceeding without it');
    }

    const formData: ApplicationFormData = {
      firstName: profile.fullName.split(' ')[0],
      lastName: profile.fullName.split(' ').slice(1).join(' '),
      email: profile.contact.email,
      phone: profile.contact.phone,
      location: profile.location,
      coverLetter: coverLetter,
    };

    await fillApplicationForm(page, target.selectors.applicationForm, formData);

    const userDecision = await promptUserForConfirmation(job, formData);

    if (userDecision === 'apply') {
      await submitApplication(page, target.selectors.applicationForm);
      return true;
    } else if (userDecision === 'edit') {
      console.log('🔧 Please make manual edits in the browser, then press Enter when ready to submit...');
      await waitForUserInput();
      await submitApplication(page, target.selectors.applicationForm);
      return true;
    } else {
      console.log('⏩ Skipping this application');
      return false;
    }

  } catch (error) {
    throw new Error(`Application process failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function fillApplicationForm(page: any, selectors: any, formData: ApplicationFormData): Promise<void> {
  const fillField = async (selector: string, value: string) => {
    if (!selector || !value) return;
    
    try {
      const element = await page.$(selector);
      if (element) {
        await element.clear();
        await element.fill(value);
      }
    } catch (error) {
      // Field might not exist or be visible, continue
    }
  };

  if (formData.firstName) await fillField(selectors.firstName, formData.firstName);
  if (formData.lastName) await fillField(selectors.lastName, formData.lastName);
  if (formData.email) await fillField(selectors.email, formData.email);
  if (formData.phone) await fillField(selectors.phone, formData.phone);
  if (formData.location) await fillField(selectors.location, formData.location);
  if (formData.coverLetter) await fillField(selectors.coverLetter, formData.coverLetter);

  if (selectors.resumeUpload) {
    try {
      const cvExists = await checkFileExists(CV_PATH);
      if (cvExists) {
        const fileInput = await page.$(selectors.resumeUpload);
        if (fileInput) {
          await fileInput.setInputFiles(CV_PATH);
          console.log('📎 CV uploaded');
        }
      }
    } catch (error) {
      console.log('⚠️  Could not upload CV');
    }
  }
}

async function promptUserForConfirmation(job: Job, formData: ApplicationFormData): Promise<'apply' | 'edit' | 'skip'> {
  console.log('\n📋 Application Preview:');
  console.log(`   Job: ${job.title} at ${job.company || 'Unknown Company'}`);
  console.log(`   Name: ${formData.firstName} ${formData.lastName}`);
  console.log(`   Email: ${formData.email}`);
  console.log(`   Phone: ${formData.phone}`);
  console.log(`   Location: ${formData.location}`);
  console.log(`   Cover Letter: ${formData.coverLetter ? 'Yes' : 'No'}`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question('\nChoose action: [A]pply, [E]dit manually, [S]kip (default: skip): ', (answer) => {
      rl.close();
      const choice = answer.toLowerCase().trim();
      
      if (choice === 'a' || choice === 'apply') {
        resolve('apply');
      } else if (choice === 'e' || choice === 'edit') {
        resolve('edit');
      } else {
        resolve('skip');
      }
    });
  });
}

async function waitForUserInput(): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question('Press Enter when ready to submit...', () => {
      rl.close();
      resolve();
    });
  });
}

async function submitApplication(page: any, selectors: any): Promise<void> {
  try {
    const submitButton = await page.$(selectors.submitButton);
    if (submitButton) {
      await submitButton.click();
      await page.waitForTimeout(3000);

      if (selectors.confirmationMessage) {
        try {
          await page.waitForSelector(selectors.confirmationMessage, { timeout: 5000 });
          console.log('✅ Application confirmation detected');
        } catch (error) {
          console.log('⚠️  Could not detect confirmation, but submission likely succeeded');
        }
      }
    } else {
      throw new Error('Submit button not found');
    }
  } catch (error) {
    throw new Error(`Submission failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function logApplication(job: Job): Promise<void> {
  const logEntry: AppliedJob = {
    ts: new Date().toISOString(),
    url: job.url,
    title: job.title,
    company: job.company,
    coverLetterHash: generateJobHash(job),
  };

  const logLine = JSON.stringify(logEntry) + '\n';
  await fs.appendFile(APPLIED_LOG_PATH, logLine);
}

function generateJobHash(job: Job): string {
  const hashData = `${job.title}-${job.company || 'unknown'}-${job.url}`;
  return createHash('md5').update(hashData).digest('hex').substring(0, 8);
}

async function checkFileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const portalName = args[0] || DEFAULT_PORTAL;

  applyToJobs(portalName)
    .then((result) => {
      if (result.success) {
        console.log('✅', result.message);
        process.exit(0);
      } else {
        console.error('❌', result.message);
        if (result.error) {
          console.error('   Error:', result.error);
        }
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('❌ Unexpected error:', error);
      process.exit(1);
    });
}