# Auto-Apply Job Bot

An automated job application bot built with Node.js, TypeScript, and Playwright. This bot scrapes job listings from popular job portals, generates personalized cover letters using AI, and automates the application process with user confirmation at each step.

## Features

- 🤖 **5-Phase Modular Design**: Each phase handles a specific task and can be run independently
- 🔐 **Session Management**: Persistent login sessions to avoid repeated manual logins
- 🔍 **Smart Job Scraping**: Find jobs based on keywords with duplicate detection
- ✍️ **AI Cover Letters**: Generate personalized cover letters using OpenRouter API
- 📝 **NDJSON Logging**: Robust application tracking to prevent duplicate submissions
- 🎯 **Multi-Portal Support**: LinkedIn, Indeed, and Glassdoor (LinkedIn most tested)
- 🛡️ **User Confirmation**: Manual review before each application submission

## Quick Start

### 1. Installation

```bash
# Clone the repository
git clone <repository-url>
cd auto-apply-job-bot

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install
```

### 2. Configuration

```bash
# Copy example files
cp .env.example .env
cp data/profile.json.example data/profile.json

# Edit configuration files
nano .env           # Add your OpenRouter API key
nano data/profile.json  # Add your professional information
```

### 3. Add Your Resume

Place your resume as `data/cv.pdf` (optional but recommended):

```bash
cp /path/to/your/resume.pdf data/cv.pdf
```

### 4. First Run

```bash
# Validate your profile
npm run profile

# Login and save session (browser will open)
npm run login

# Find jobs (replace with your desired job title)
npm run find -- --title="react developer"

# Generate AI cover letters
npm run cover

# Apply to jobs (with manual confirmation for each)
npm run apply
```

## Detailed Usage

### Phase 1: Profile Validation

```bash
npm run profile
```

Validates your `data/profile.json` file for required fields and proper formatting.

### Phase 2: Login & Session Management

```bash
npm run login [portal]
```

- Opens a browser window for manual login
- Saves session cookies for future use
- Supports: `linkedin` (default), `indeed`, `glassdoor`

Example:
```bash
npm run login linkedin
```

### Phase 3: Job Discovery

```bash
npm run find -- --title="job title" [options]
```

**Options:**
- `--title, -t`: Job title keyword (required)
- `--location, -l`: Location filter (optional)
- `--portal, -p`: Job portal to search (default: linkedin)
- `--limit`: Maximum jobs to collect (default: 50)

**Examples:**
```bash
npm run find -- --title="frontend developer" --location="Jakarta"
npm run find -- --title="react" --portal="indeed" --limit=30
```

### Phase 4: Cover Letter Generation

```bash
npm run cover
```

- Generates personalized cover letters using OpenRouter API
- Uses Claude 3 Haiku by default (fast and cost-effective)
- Skips jobs with existing cover letters
- Saves letters as `data/covers/cover_[hash].txt`

### Phase 5: Job Applications

```bash
npm run apply [portal]
```

- Processes each job with user confirmation
- Shows application preview before submission
- Options for each job: **[A]pply**, **[E]dit manually**, **[S]kip**
- Logs successful applications to prevent duplicates

## File Structure

```
auto-apply-bot/
├── .env                    # API keys and configuration
├── package.json           # Project dependencies and scripts
├── tsconfig.json          # TypeScript configuration
├── data/
│   ├── profile.json       # Your professional information
│   ├── cv.pdf            # Your resume (optional)
│   ├── storageState.json # Browser session (auto-generated)
│   ├── targets.json      # Found jobs (auto-generated)
│   ├── applied.log       # Application history (auto-generated)
│   └── covers/           # AI-generated cover letters
├── src/
│   ├── types.ts          # TypeScript interfaces
│   ├── selectors.ts      # CSS selectors for job portals
│   ├── phase1_profile.ts # Profile validation
│   ├── phase2_login.ts   # Authentication
│   ├── phase3_find.ts    # Job scraping
│   ├── phase4_cover.ts   # Cover letter generation
│   └── phase5_apply.ts   # Application submission
└── README.md
```

## Environment Variables

Create a `.env` file with:

```env
# Required: OpenRouter API key
OPENROUTER_API_KEY=your_key_here

# Optional: Customize AI model
OPENROUTER_MODEL=anthropic/claude-3-haiku-20240307
```

Get an API key from [OpenRouter](https://openrouter.ai/keys).

## Profile Configuration

Edit `data/profile.json` with your information:

```json
{
  "fullName": "Your Name",
  "headline": "Your Professional Title",
  "location": "Your Location",
  "contact": {
    "email": "your.email@example.com",
    "phone": "+1-234-567-8900"
  },
  "summary": "Your professional summary...",
  "skills": ["Skill1", "Skill2", "Skill3"],
  "workHistory": [
    {
      "company": "Company Name",
      "position": "Job Title",
      "startDate": "2022-01",
      "endDate": null,
      "description": "Job description...",
      "achievements": ["Achievement 1", "Achievement 2"]
    }
  ]
}
```

## Supported Job Portals

| Portal | Status | Notes |
|--------|--------|-------|
| **LinkedIn** | ✅ Well tested | Primary focus, most reliable |
| **Indeed** | ⚠️ Basic support | May need selector updates |
| **Glassdoor** | ⚠️ Basic support | May need selector updates |

## Common Workflows

### Daily Job Hunt

```bash
npm run find -- --title="your job title"
npm run cover
npm run apply
```

### Full Pipeline

```bash
npm run full-run
# Note: You'll need to provide job title when prompted
```

### Targeting Specific Portal

```bash
npm run login indeed
npm run find -- --title="developer" --portal="indeed"
npm run apply indeed
```

## Troubleshooting

### Session Expired
```bash
# Delete stored session and re-login
rm data/storageState.json
npm run login
```

### Selector Issues
If job portal layouts change, update selectors in `src/selectors.ts`.

### API Errors
- Check your OpenRouter API key in `.env`
- Verify account balance at [OpenRouter](https://openrouter.ai)

### Profile Validation Errors
Run `npm run profile` to see specific validation issues.

## Safety Features

- **Manual Confirmation**: Every application requires user approval
- **Duplicate Prevention**: NDJSON logging prevents re-applying to same jobs
- **Session Persistence**: Avoids repeated logins
- **Error Handling**: Graceful failure with detailed error messages
- **Rate Limiting**: Built-in delays between applications

## Cost Estimation

Using Claude 3 Haiku (default model):
- ~$0.001-0.002 per cover letter
- 100 applications ≈ $0.10-0.20

## Contributing

1. Fork the repository
2. Create a feature branch
3. Update selectors in `src/selectors.ts` for new portals
4. Test thoroughly with different job types
5. Submit a pull request

## Disclaimer

This tool is for educational and personal use only. Always:
- Review applications before submission
- Respect job portal terms of service
- Use reasonable rate limits
- Follow local employment laws

## License

MIT License - see LICENSE file for details.

---

**Made with ❤️ for job seekers everywhere**

*Happy job hunting! 🚀*