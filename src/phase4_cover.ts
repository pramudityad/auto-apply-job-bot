import { promises as fs } from 'fs';
import { createHash } from 'crypto';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import { Job, Profile, PhaseResult, CoverLetterData } from './types';

dotenv.config();

const TARGETS_PATH = './data/targets.json';
const PROFILE_PATH = './data/profile.json';
const COVERS_DIR = './data/covers';

export async function generateCoverLetters(): Promise<PhaseResult> {
  try {
    console.log('✍️  Phase 4: Generating cover letters...');

    if (!process.env.OPENROUTER_API_KEY) {
      return {
        success: false,
        message: 'OpenRouter API key not found',
        error: 'Please set OPENROUTER_API_KEY in your .env file',
      };
    }

    const openai = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
    });

    const jobs = await loadJobs();
    const profile = await loadProfile();

    if (jobs.length === 0) {
      return {
        success: false,
        message: 'No jobs found',
        error: 'Please run the find phase first to collect job listings',
      };
    }

    console.log(`📝 Generating cover letters for ${jobs.length} jobs...`);

    let successCount = 0;
    let skipCount = 0;

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      console.log(`\n[${i + 1}/${jobs.length}] Processing: ${job.title} at ${job.company || 'Unknown Company'}`);

      try {
        const coverLetterHash = generateJobHash(job);
        const coverLetterPath = `${COVERS_DIR}/cover_${coverLetterHash}.txt`;

        const fileExists = await checkFileExists(coverLetterPath);
        if (fileExists) {
          console.log('⏩ Cover letter already exists, skipping...');
          skipCount++;
          continue;
        }

        const coverLetter = await generateCoverLetter(openai, profile, job);
        
        if (coverLetter) {
          await fs.writeFile(coverLetterPath, coverLetter);
          console.log(`✅ Generated cover letter: cover_${coverLetterHash}.txt`);
          successCount++;
        } else {
          console.log('❌ Failed to generate cover letter');
        }

        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error) {
        console.error(`❌ Error processing ${job.title}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    const message = `Generated ${successCount} cover letters, skipped ${skipCount} existing`;
    console.log(`\n📊 Summary: ${message}`);

    return {
      success: true,
      message,
      data: { generated: successCount, skipped: skipCount, total: jobs.length },
    };

  } catch (error) {
    return {
      success: false,
      message: 'Cover letter generation failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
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

async function checkFileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function generateJobHash(job: Job): string {
  const hashData = `${job.title}-${job.company || 'unknown'}-${job.url}`;
  return createHash('md5').update(hashData).digest('hex').substring(0, 8);
}

async function generateCoverLetter(openai: OpenAI, profile: Profile, job: Job): Promise<string | null> {
  try {
    const prompt = buildCoverLetterPrompt(profile, job);

    const response = await openai.chat.completions.create({
      model: 'anthropic/claude-3-haiku-20240307',
      messages: [
        {
          role: 'system',
          content: 'You are a professional cover letter writer. Generate concise, personalized cover letters that highlight relevant experience and skills for the specific job. Keep the tone professional but engaging. Limit to 3-4 paragraphs.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      max_tokens: 800,
      temperature: 0.7,
    });

    const coverLetter = response.choices[0]?.message?.content;
    
    if (!coverLetter) {
      throw new Error('No content generated');
    }

    return coverLetter.trim();

  } catch (error) {
    console.error(`API Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return null;
  }
}

function buildCoverLetterPrompt(profile: Profile, job: Job): string {
  const relevantSkills = profile.skills.slice(0, 8).join(', ');
  const recentExperience = profile.workHistory.slice(0, 2);
  
  let experienceText = '';
  for (const work of recentExperience) {
    experienceText += `- ${work.position} at ${work.company} (${work.startDate} - ${work.endDate || 'Present'}): ${work.description.substring(0, 150)}...\n`;
  }

  return `
Write a professional cover letter for the following job application:

**Job Details:**
- Position: ${job.title}
- Company: ${job.company || 'the company'}
- Job URL: ${job.url}

**Candidate Profile:**
- Name: ${profile.fullName}
- Headline: ${profile.headline}
- Location: ${profile.location}
- Email: ${profile.contact.email}

**Professional Summary:**
${profile.summary}

**Key Skills:**
${relevantSkills}

**Recent Work Experience:**
${experienceText}

**Requirements:**
1. Address the hiring manager professionally
2. Express genuine interest in the specific role and company
3. Highlight 2-3 most relevant experiences and skills that match the job
4. Mention specific achievements or quantifiable results when possible
5. Show enthusiasm and cultural fit
6. End with a strong call-to-action
7. Keep it concise (3-4 paragraphs max)
8. Use a professional but personable tone

Do not include placeholders like [Company Name] or [Your Name] - use the actual information provided.
`;
}

if (require.main === module) {
  generateCoverLetters()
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