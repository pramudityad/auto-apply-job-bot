import { PortalSelectors, ScrapingTarget } from './types';

export const linkedinSelectors: PortalSelectors = {
  loginPage: {
    usernameInput: '#session_key',
    passwordInput: '#session_password',
    submitButton: 'button[type="submit"]',
    loggedInIndicator: '.global-nav__me-photo, .global-nav__me-text',
  },
  searchPage: {
    searchInput: '.jobs-search-box__text-input[placeholder*="title"]',
    locationInput: '.jobs-search-box__text-input[placeholder*="location"]',
    searchButton: '.jobs-search-form__submit-button',
    jobCard: '.jobs-search__results-list .job-search-card',
    jobTitle: '.job-search-card__title-link',
    jobUrl: '.job-search-card__title-link',
    company: '.job-search-card__subtitle-link',
    location: '.job-search-card__location',
    nextPageButton: '.artdeco-pagination__button--next',
  },
  jobDetailsPage: {
    title: '.job-details-jobs-unified-top-card__job-title',
    company: '.job-details-jobs-unified-top-card__company-name',
    location: '.job-details-jobs-unified-top-card__bullet',
    description: '.jobs-description__content',
    requirements: '.jobs-description__content',
    applyButton: '.jobs-apply-button',
  },
  applicationForm: {
    firstName: 'input[name="firstName"]',
    lastName: 'input[name="lastName"]',
    email: 'input[name="email"]',
    phone: 'input[name="phoneNumber"]',
    location: 'input[name="location"]',
    coverLetter: 'textarea[name="coverLetter"]',
    resumeUpload: 'input[type="file"]',
    submitButton: 'button[type="submit"]',
    confirmationMessage: '.artdeco-toast-message',
  },
};

export const indeedSelectors: PortalSelectors = {
  loginPage: {
    usernameInput: '#ifl-InputFormField-3',
    passwordInput: '#ifl-InputFormField-4',
    submitButton: 'button[type="submit"]',
    loggedInIndicator: '[data-testid="gnav-AccountMenu-avatar"]',
  },
  searchPage: {
    searchInput: 'input[name="q"]',
    locationInput: 'input[name="l"]',
    searchButton: 'button[type="submit"]',
    jobCard: '.job_seen_beacon',
    jobTitle: '[data-jk] h2 a span',
    jobUrl: '[data-jk] h2 a',
    company: '[data-testid="company-name"]',
    location: '[data-testid="job-location"]',
    nextPageButton: 'a[aria-label="Next Page"]',
  },
  jobDetailsPage: {
    title: '[data-testid="jobsearch-JobInfoHeader-title"]',
    company: '[data-testid="inlineHeader-companyName"]',
    location: '[data-testid="job-location"]',
    description: '#jobDescriptionText',
    requirements: '#jobDescriptionText',
    applyButton: '.ia-IndeedApplyButton-applyButton',
  },
  applicationForm: {
    firstName: 'input[name="firstName"]',
    lastName: 'input[name="lastName"]',
    email: 'input[name="email"]',
    phone: 'input[name="phoneNumber"]',
    coverLetter: 'textarea[name="coverLetter"]',
    resumeUpload: 'input[type="file"]',
    submitButton: 'button[type="submit"]',
    confirmationMessage: '.ia-ApplicationConfirmation',
  },
};

export const glassdoorSelectors: PortalSelectors = {
  loginPage: {
    usernameInput: '#userEmail',
    passwordInput: '#userPassword',
    submitButton: 'button[type="submit"]',
    loggedInIndicator: '.logged-in-user',
  },
  searchPage: {
    searchInput: '#searchBar-keyword',
    locationInput: '#searchBar-location',
    searchButton: '#searchButton',
    jobCard: '.react-job-listing',
    jobTitle: '[data-test="job-title"]',
    jobUrl: '[data-test="job-title"]',
    company: '[data-test="employer-name"]',
    location: '[data-test="job-location"]',
    nextPageButton: '[data-test="pagination-next"]',
  },
  jobDetailsPage: {
    title: '[data-test="job-title"]',
    company: '[data-test="employer-name"]',
    location: '[data-test="job-location"]',
    description: '.jobDescriptionContent',
    requirements: '.jobDescriptionContent',
    applyButton: '[data-test="apply-button"]',
  },
  applicationForm: {
    firstName: 'input[name="firstName"]',
    lastName: 'input[name="lastName"]',
    email: 'input[name="email"]',
    phone: 'input[name="phone"]',
    coverLetter: 'textarea[name="coverLetter"]',
    resumeUpload: 'input[type="file"]',
    submitButton: 'button[type="submit"]',
    confirmationMessage: '.application-success',
  },
};

export const jobTargets: { [key: string]: ScrapingTarget } = {
  linkedin: {
    baseUrl: 'https://www.linkedin.com',
    loginUrl: 'https://www.linkedin.com/login',
    searchUrl: 'https://www.linkedin.com/jobs/search',
    selectors: linkedinSelectors,
  },
  indeed: {
    baseUrl: 'https://www.indeed.com',
    loginUrl: 'https://secure.indeed.com/account/login',
    searchUrl: 'https://www.indeed.com/jobs',
    selectors: indeedSelectors,
  },
  glassdoor: {
    baseUrl: 'https://www.glassdoor.com',
    loginUrl: 'https://www.glassdoor.com/profile/login_input.htm',
    searchUrl: 'https://www.glassdoor.com/Job/index.htm',
    selectors: glassdoorSelectors,
  },
};

export function getPortalSelectors(portalName: string): PortalSelectors {
  const target = jobTargets[portalName.toLowerCase()];
  if (!target) {
    throw new Error(`Unsupported job portal: ${portalName}`);
  }
  return target.selectors;
}

export function getScrapingTarget(portalName: string): ScrapingTarget {
  const target = jobTargets[portalName.toLowerCase()];
  if (!target) {
    throw new Error(`Unsupported job portal: ${portalName}`);
  }
  return target;
}