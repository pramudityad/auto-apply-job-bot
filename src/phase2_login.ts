import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { promises as fs } from 'fs';
import { PhaseResult } from './types';
import { getScrapingTarget } from './selectors';
import * as readline from 'readline';

const STORAGE_STATE_PATH = './data/storageState.json';
const DEFAULT_PORTAL = 'linkedin';

export async function handleLogin(portalName: string = DEFAULT_PORTAL): Promise<PhaseResult> {
  let browser: Browser | null = null;
  let context: BrowserContext | null = null;

  try {
    console.log(`🔐 Phase 2: Handling login for ${portalName}...`);

    const target = getScrapingTarget(portalName);
    browser = await chromium.launch({ headless: false });

    const storageStateExists = await checkFileExists(STORAGE_STATE_PATH);
    
    if (storageStateExists) {
      console.log('📁 Loading existing session state...');
      try {
        const storageState = JSON.parse(await fs.readFile(STORAGE_STATE_PATH, 'utf-8'));
        context = await browser.newContext({ storageState });
      } catch (error) {
        console.log('⚠️  Failed to load session state, will create new session');
        context = await browser.newContext();
      }
    } else {
      console.log('🆕 Creating new browser session...');
      context = await browser.newContext();
    }

    const page = await context.newPage();
    
    await page.goto(target.baseUrl);
    await page.waitForTimeout(2000);

    const isLoggedIn = await checkIfLoggedIn(page, target.selectors.loginPage.loggedInIndicator);

    if (!isLoggedIn) {
      console.log('🔑 Not logged in, redirecting to login page...');
      await page.goto(target.loginUrl);
      
      console.log('👤 Please log in manually in the browser window that opened.');
      console.log('   Once logged in, the session will be saved for future use.');
      
      await waitForUserLogin(page, target.selectors.loginPage.loggedInIndicator);
      
      console.log('✅ Login detected! Saving session state...');
    } else {
      console.log('✅ Already logged in with existing session');
    }

    const storageState = await context.storageState();
    await fs.writeFile(STORAGE_STATE_PATH, JSON.stringify(storageState, null, 2));

    console.log('💾 Session state saved successfully');

    return {
      success: true,
      message: 'Login completed and session saved',
      data: { storageStatePath: STORAGE_STATE_PATH },
    };

  } catch (error) {
    return {
      success: false,
      message: 'Login process failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  } finally {
    if (context) {
      await context.close();
    }
    if (browser) {
      await browser.close();
    }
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

async function checkIfLoggedIn(page: Page, loggedInSelector: string): Promise<boolean> {
  try {
    await page.waitForSelector(loggedInSelector, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

async function waitForUserLogin(page: Page, loggedInSelector: string): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve, reject) => {
    const checkLogin = async () => {
      try {
        const isLoggedIn = await checkIfLoggedIn(page, loggedInSelector);
        if (isLoggedIn) {
          rl.close();
          resolve();
          return;
        }
        
        rl.question('Press Enter after you have logged in, or type "check" to verify login status: ', (answer) => {
          if (answer.toLowerCase() === 'check') {
            checkLogin();
          } else {
            checkLogin();
          }
        });
      } catch (error) {
        rl.close();
        reject(error);
      }
    };

    checkLogin();
  });
}

export async function createAuthenticatedPage(portalName: string = DEFAULT_PORTAL): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  const storageStateExists = await checkFileExists(STORAGE_STATE_PATH);
  
  if (!storageStateExists) {
    throw new Error('No session state found. Please run login phase first.');
  }

  const browser = await chromium.launch({ headless: false });
  const storageState = JSON.parse(await fs.readFile(STORAGE_STATE_PATH, 'utf-8'));
  const context = await browser.newContext({ storageState });
  const page = await context.newPage();

  const target = getScrapingTarget(portalName);
  await page.goto(target.baseUrl);

  const isLoggedIn = await checkIfLoggedIn(page, target.selectors.loginPage.loggedInIndicator);
  
  if (!isLoggedIn) {
    await context.close();
    await browser.close();
    throw new Error('Session expired or invalid. Please run login phase again.');
  }

  return { browser, context, page };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const portalName = args[0] || DEFAULT_PORTAL;

  handleLogin(portalName)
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