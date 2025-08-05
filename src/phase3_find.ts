import { promises as fs } from 'fs';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { Job, PhaseResult } from './types';
import { getScrapingTarget } from './selectors';
import { createAuthenticatedPage } from './phase2_login';

const TARGETS_PATH = './data/targets.json';
const DEFAULT_PORTAL = 'linkedin';

interface FindJobsArgs {
  title: string;
  location?: string;
  portal?: string;
  limit?: number;
}

export async function findJobs(args: FindJobsArgs): Promise<PhaseResult> {
  const { browser, context, page } = await createAuthenticatedPage(args.portal || DEFAULT_PORTAL);

  try {
    console.log(`🔍 Phase 3: Finding jobs for "${args.title}"...`);

    const target = getScrapingTarget(args.portal || DEFAULT_PORTAL);
    const jobs: Job[] = [];

    await page.goto(target.searchUrl);
    await page.waitForTimeout(2000);

    await searchForJobs(page, target, args.title, args.location);

    const jobCards = await page.$$(target.selectors.searchPage.jobCard);
    console.log(`📋 Found ${jobCards.length} job cards to process`);

    let processedCount = 0;
    const limit = args.limit || 50;

    for (const card of jobCards) {
      if (processedCount >= limit) {
        console.log(`⏹️  Reached limit of ${limit} jobs`);
        break;
      }

      try {
        const job = await extractJobFromCard(card, target.selectors.searchPage, args.title);
        if (job) {
          jobs.push(job);
          processedCount++;
          console.log(`✅ [${processedCount}] ${job.title} at ${job.company || 'Unknown Company'}`);
        }
      } catch (error) {
        console.warn(`⚠️  Could not process a job card: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    if (jobs.length === 0) {
      return {
        success: false,
        message: 'No matching jobs found',
        error: 'Try adjusting your search criteria or check if you are logged in properly',
      };
    }

    await fs.writeFile(TARGETS_PATH, JSON.stringify(jobs, null, 2));

    console.log(`💾 Saved ${jobs.length} jobs to ${TARGETS_PATH}`);

    return {
      success: true,
      message: `Found and saved ${jobs.length} jobs`,
      data: { jobCount: jobs.length, filePath: TARGETS_PATH },
    };

  } catch (error) {
    return {
      success: false,
      message: 'Job search failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  } finally {
    await context.close();
    await browser.close();
  }
}

async function searchForJobs(page: any, target: any, title: string, location?: string): Promise<void> {
  const selectors = target.selectors.searchPage;

  try {
    const titleInput = await page.$(selectors.searchInput);
    if (titleInput) {
      await titleInput.clear();
      await titleInput.fill(title);
    }

    if (location && selectors.locationInput) {
      const locationInput = await page.$(selectors.locationInput);
      if (locationInput) {
        await locationInput.clear();
        await locationInput.fill(location);
      }
    }

    const searchButton = await page.$(selectors.searchButton);
    if (searchButton) {
      await searchButton.click();
      await page.waitForTimeout(3000);
    } else {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3000);
    }

    await page.waitForSelector(selectors.jobCard, { timeout: 10000 });
  } catch (error) {
    throw new Error(`Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function extractJobFromCard(card: any, selectors: any, keyword: string): Promise<Job | null> {
  try {
    const titleElement = await card.$(selectors.jobTitle);
    const urlElement = await card.$(selectors.jobUrl);
    
    if (!titleElement || !urlElement) {
      return null;
    }

    const title = await titleElement.innerText();
    const url = await urlElement.getAttribute('href');

    if (!title || !url) {
      return null;
    }

    const titleLower = title.toLowerCase();
    const keywordLower = keyword.toLowerCase();
    
    if (!titleLower.includes(keywordLower)) {
      return null;
    }

    let company: string | undefined;
    if (selectors.company) {
      try {
        const companyElement = await card.$(selectors.company);
        if (companyElement) {
          company = await companyElement.innerText();
        }
      } catch (error) {
        // Company extraction is optional
      }
    }

    let location: string | undefined;
    if (selectors.location) {
      try {
        const locationElement = await card.$(selectors.location);
        if (locationElement) {
          location = await locationElement.innerText();
        }
      } catch (error) {
        // Location extraction is optional
      }
    }

    const fullUrl = url.startsWith('http') ? url : `https://www.linkedin.com${url}`;

    return {
      title: title.trim(),
      company: company?.trim(),
      url: fullUrl,
      location: location?.trim(),
      postedDate: new Date().toISOString(),
    };

  } catch (error) {
    throw new Error(`Failed to extract job data: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

const argv = yargs(hideBin(process.argv))
  .option('title', {
    alias: 't',
    type: 'string',
    demandOption: true,
    description: 'Job title keyword to search for',
  })
  .option('location', {
    alias: 'l',
    type: 'string',
    description: 'Location to search in',
  })
  .option('portal', {
    alias: 'p',
    type: 'string',
    default: DEFAULT_PORTAL,
    description: 'Job portal to search (linkedin, indeed, glassdoor)',
  })
  .option('limit', {
    type: 'number',
    default: 50,
    description: 'Maximum number of jobs to collect',
  })
  .help()
  .parseSync();

if (require.main === module) {
  findJobs(argv as FindJobsArgs)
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