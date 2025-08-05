import { promises as fs } from 'fs';
import { Profile, PhaseResult } from './types';

const PROFILE_PATH = './data/profile.json';
const CV_PATH = './data/cv.pdf';

export async function validateProfile(): Promise<PhaseResult> {
  try {
    console.log('📋 Phase 1: Validating user profile...');

    const profileExists = await checkFileExists(PROFILE_PATH);
    if (!profileExists) {
      return {
        success: false,
        message: 'Profile file not found',
        error: `Please create ${PROFILE_PATH} with your professional information. See profile.json.example for the required format.`,
      };
    }

    const cvExists = await checkFileExists(CV_PATH);
    if (!cvExists) {
      console.log(`⚠️  Warning: CV file not found at ${CV_PATH}. You may need to upload your resume manually during applications.`);
    }

    const profileData = await loadProfile();
    const validationResult = validateProfileData(profileData);

    if (!validationResult.success) {
      return validationResult;
    }

    console.log('✅ Profile validation completed successfully');
    console.log(`   Name: ${profileData.fullName}`);
    console.log(`   Email: ${profileData.contact.email}`);
    console.log(`   Skills: ${profileData.skills.join(', ')}`);
    console.log(`   Work Experience: ${profileData.workHistory.length} entries`);

    return {
      success: true,
      message: 'Profile validation completed',
      data: profileData,
    };
  } catch (error) {
    return {
      success: false,
      message: 'Profile validation failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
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

async function loadProfile(): Promise<Profile> {
  try {
    const fileContent = await fs.readFile(PROFILE_PATH, 'utf-8');
    return JSON.parse(fileContent) as Profile;
  } catch (error) {
    throw new Error(`Failed to load profile: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function validateProfileData(profile: Profile): PhaseResult {
  const requiredFields = [
    'fullName',
    'headline',
    'location',
    'contact',
    'summary',
    'skills',
    'workHistory',
  ];

  const missingFields: string[] = [];

  for (const field of requiredFields) {
    if (!(field in profile) || !profile[field as keyof Profile]) {
      missingFields.push(field);
    }
  }

  if (!profile.contact?.email || !profile.contact?.phone) {
    missingFields.push('contact.email or contact.phone');
  }

  if (!Array.isArray(profile.skills) || profile.skills.length === 0) {
    missingFields.push('skills (must be non-empty array)');
  }

  if (!Array.isArray(profile.workHistory) || profile.workHistory.length === 0) {
    missingFields.push('workHistory (must be non-empty array)');
  }

  for (let i = 0; i < profile.workHistory?.length || 0; i++) {
    const work = profile.workHistory[i];
    if (!work.company || !work.position || !work.startDate || !work.description) {
      missingFields.push(`workHistory[${i}] missing required fields (company, position, startDate, description)`);
    }
  }

  if (profile.fullName && profile.fullName.trim().split(' ').length < 2) {
    missingFields.push('fullName (should include first and last name)');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (profile.contact?.email && !emailRegex.test(profile.contact.email)) {
    missingFields.push('contact.email (invalid format)');
  }

  if (missingFields.length > 0) {
    return {
      success: false,
      message: 'Profile validation failed',
      error: `Missing or invalid fields: ${missingFields.join(', ')}`,
    };
  }

  return {
    success: true,
    message: 'Profile data is valid',
  };
}

if (require.main === module) {
  validateProfile()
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