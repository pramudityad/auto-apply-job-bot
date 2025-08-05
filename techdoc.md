
---

# Auto-Apply Job Bot – Technical Design (v1.3 - Final MVP)

*   **Status:** Final
*   **Last Updated:** 30 Jul 2025
*   **Key Features:** Modular 5-phase execution, Playwright automation, OpenRouter for AI, persistent session state, and NDJSON application logging for robust deduplication.

---

## 1. Executive Summary (TL;DR)

This document outlines the technical design for a command-line bot that automates job applications. It is built with **Node.js/TypeScript** and uses **Playwright** for browser automation.

The core workflow is broken into five distinct, runnable phases: validating the user's profile, managing login sessions, finding target jobs, generating tailored cover letters via **OpenRouter**, and finally, filling and submitting applications with manual user confirmation.

All data, including the user profile, session cookies, and a log of applied jobs, is stored locally. The application log (`applied.log`) uses the robust **NDJSON** format to prevent parsing errors and reliably track submissions.

## 2. High-Level Flow

The bot operates through a chain of scripts, each producing a file used by the next, ensuring modularity and easy debugging.

```
                  ┌────────────────────┐
profile.json ────▶│ phase1_profile.ts  ├─▶ (profile object in memory) ─┐
                  └────────────────────┘                                 │
                  ┌────────────────────┐                                 │
storageState.json ◀┤  phase2_login.ts   ├─▶ (authenticated page) ───────┤
                  └────────────────────┘                                 │
                  ┌────────────────────┐                        ┌────────┴────────┐
targets.json    ◀─┤  phase3_find.ts    ├◀── (search keyword) ──▶ │ phase4_cover.ts │
                  └────────────────────┘                        └────────┬────────┘
                                                                         │
                  ┌────────────────────┐                        ┌────────▼────────┐
applied.log (read)▶│  phase5_apply.ts   ├◀── (cover files) ◀────┤ cover_*.txt     │
                  └────────┬───────────┘                        └─────────────────┘
                           │
                           ▼
                  applied.log (write)
```

## 3. Tech Stack & Key Libraries

| Purpose | Library / Tool | Reason |
| :--- | :--- | :--- |
| **Language / Runtime** | **Node.js 20 LTS + TypeScript** | Excellent for I/O-heavy tasks; type safety prevents common errors. |
| **Browser Automation** | **Playwright** | Modern, fast, and reliable with auto-waits and superior tooling. |
| **AI Content Gen** | **OpenRouter** (via `openai` SDK) | Access to multiple LLMs (GPT, Claude, etc.) for cost/performance flexibility. |
| **Data Format (Log)** | **NDJSON (Newline Delimited JSON)** | Robust, single-line JSON entries prevent parsing errors from special characters. |
| **Selector Mgmt** | **Centralized `selectors.ts` file** | Isolates brittle selectors from logic, making maintenance easy. |
| **CLI Flags** | `yargs` | Lightweight and effective for passing arguments like search keywords. |
| **Environment Vars** | `dotenv` | Standard for managing secrets like API keys. |

## 4. Repository Layout

```
auto-apply-bot/
│
├─ .env                  # OPENROUTER_API_KEY
├─ package.json
├─ tsconfig.json
│
├─ data/
│  ├─ profile.json          # User's professional data
│  ├─ cv.pdf                # Single résumé file for uploads
│  ├─ storageState.json     # Playwright session cookies/state (generated)
│  ├─ targets.json          # Scraped jobs matching criteria (generated)
│  ├─ applied.log           # NDJSON log of all submitted jobs (generated)
│  └─ covers/
│     └─ cover_<hash>.txt   # AI-generated cover letters (generated)
│
├─ src/
│   ├─ phase1_profile.ts   # Load and validate the user profile
│   ├─ phase2_login.ts     # Handle login and session state
│   ├─ phase3_find.ts      # Find jobs and save them to targets.json
│   ├─ phase4_cover.ts     # Generate cover letters using OpenRouter
│   ├─ phase5_apply.ts     # Fill forms, prompt user, submit, and log
│   │
│   ├─ selectors.ts        # **Central repository for all CSS selectors**
│   └─ types.ts            # TypeScript interfaces (Profile, Job, etc.)
│
└─ README.md
```

## 5. Data Schemas & Core Files

### 5.1 `data/profile.json`
```jsonc
// Holds all personal information needed to fill forms.
{
  "fullName": "Jane Doe",
  "headline": "Frontend Developer – React & TypeScript",
  "location": "Jakarta, ID",
  "contact": { "email": "jane@example.com", "phone": "+62-812-3456-7890" },
  "summary": "5+ years building responsive SPAs...",
  "skills": ["React", "Next.js", "Tailwind", "REST"],
  "workHistory": [ /* ... */ ]
}
```

### 5.2 `data/applied.log` (NDJSON Format)
Each line is a complete, self-contained JSON object. This is robust against special characters in job titles.
```json
{"ts":"2025-07-30T19:48:13Z","url":"https://jobportal.com/jobs/12345","title":"Senior React Developer"}
{"ts":"2025-07-30T19:51:02Z","url":"https://jobportal.com/jobs/67890","title":"Frontend Engineer, Growth Team"}
```

### 5.3 `src/selectors.ts`
The single source of truth for all CSS selectors, making the bot easy to update when a website's layout changes.
```typescript
// src/selectors.ts
export const portalSelectors = {
  loginPage: {
    usernameInput: '#session_key',
    passwordInput: '#session_password',
    submitButton: 'button[type="submit"]',
  },
  searchPage: {
    jobCard: '.job-search-card',
    jobTitle: '.job-card-list__title',
    jobUrl: 'a.job-card-list__title',
  },
  applicationForm: {
    // ... selectors for the form fields
  },
};
```

## 6. Phase Specifications

### 6.1 `phase2_login.ts` (Login & Session)
Handles authentication by reusing a saved session state, avoiding manual login on every run.
1.  Launch Playwright.
2.  If `storageState.json` exists, create a browser context with it.
3.  Navigate to the portal and check for a "logged-in" element (e.g., avatar).
4.  If not logged in, prompt the user to sign in manually.
5.  After successful login, save the browser context's state to `storageState.json` for future runs.

### 6.2 `phase3_find.ts` (Find Jobs)
Scrapes job listings based on a keyword and uses `try...catch` for resilience.
```typescript
// src/phase3_find.ts (simplified logic)
import { portalSelectors as s } from './selectors';

const cards = await page.$$(s.searchPage.jobCard);
for (const card of cards) {
  try {
    const title = await card.locator(s.searchPage.jobTitle).innerText();
    if (title.toLowerCase().includes(keyword)) {
      const url = await card.locator(s.searchPage.jobUrl).getAttribute('href');
      targets.push({ title, url });
    }
  } catch (error) {
    console.warn(`⚠️ Could not process a job card. Skipping.`);
  }
}
await fs.writeFile('data/targets.json', JSON.stringify(targets, null, 2));
```

### 6.3 `phase4_cover.ts` (Generate Cover Letters)
Uses the `openai` SDK configured for **OpenRouter**, providing model flexibility and fallback resilience.
```typescript
// src/phase4_cover.ts (simplified logic)
import OpenAI from 'openai';

const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
});

for (const job of targets) {
  // Logic to generate prompt from profile and job details
  const prompt = `...`;
  try {
    const { choices } = await openai.chat.completions.create({
      model: 'anthropic/claude-3-haiku-20240307', // Fast, cheap model
      messages: [{ role: 'user', content: prompt }],
    });
    // Save to data/covers/cover_<hash>.txt
  } catch (error) {
    console.error(`❌ Failed to generate cover letter for ${job.title}`);
  }
}
```

### 6.4 `phase5_apply.ts` (Apply & Log)
The final step. It reads the `applied.log` to skip duplicates, presents a final review prompt to the user, and logs successful applications in NDJSON format.
```typescript
// src/phase5_apply.ts (simplified logic)

// 1. Load applied.log and populate a Set with previously applied URLs
const appliedSet = new Set<string>();
// ... read file, split by '\n', JSON.parse(line).url

for (const job of targets) {
  if (appliedSet.has(job.url)) {
    console.log(`⏩ Skipping already applied job: ${job.title}`);
    continue;
  }

  // 2. Navigate to job, fill form fields using selectors
  // ...

  // 3. Prompt user for final confirmation (Apply/Edit/Skip)
  const answer = await prompt('...');

  if (answer === 'apply') {
    // 4. Click submit and wait for confirmation
    // ...

    // 5. Log the application to applied.log in NDJSON format
    const logEntry = { ts: new Date().toISOString(), url: job.url, title: job.title };
    await fs.appendFile('data/applied.log', JSON.stringify(logEntry) + '\n');
    console.log(`✅ Applied and logged: ${job.title}`);
  }
}
```

## 7. CLI Scripts (`package.json`)

```jsonc
"scripts": {
  "build": "tsc",
  "lint": "eslint . --ext .ts",
  "login": "ts-node src/phase2_login.ts",
  "find": "ts-node src/phase3_find.ts",
  "cover": "ts-node src/phase4_cover.ts",
  "apply": "ts-node src/phase5_apply.ts",
  "full-run": "npm run login && npm run find && npm run cover && npm run apply"
}
```
**Example Usage:**
```bash
# First time setup
npm run login

# Daily run
npm run find -- --title="typescript developer"
npm run cover
npm run apply
```

## 8. Final Handoff Checklist

-   [ ] Initialize a Node.js/TypeScript project and install dependencies (`playwright`, `openai`, `yargs`, `dotenv`).
-   [ ] Create the repository structure as defined in Section 4.
-   [ ] Populate the initial `src/selectors.ts` file with the correct selectors for the primary target job portal.
-   [ ] Implement the logic for each of the five phase scripts, adhering to the specifications.
-   [ ] Ensure the `applied.log` is parsed and written correctly in **NDJSON** format.
-   [ ] Configure the `openai` SDK to point to the **OpenRouter API endpoint**.
-   [ ] Add comprehensive error handling (`try...catch`) within all loops that process external data (job cards, API calls).
-   [ ] Create a sample `profile.json.example` and a detailed `README.md` for user setup.