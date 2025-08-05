export interface Profile {
  fullName: string;
  headline: string;
  location: string;
  contact: {
    email: string;
    phone: string;
  };
  summary: string;
  skills: string[];
  workHistory: WorkExperience[];
  education?: Education[];
  certifications?: string[];
}

export interface WorkExperience {
  company: string;
  position: string;
  startDate: string;
  endDate: string | null;
  description: string;
  achievements?: string[];
}

export interface Education {
  institution: string;
  degree: string;
  field: string;
  graduationYear: string;
  gpa?: string;
}

export interface Job {
  title: string;
  company?: string;
  url: string;
  location?: string;
  description?: string;
  requirements?: string[];
  salary?: string;
  postedDate?: string;
}

export interface AppliedJob {
  ts: string;
  url: string;
  title: string;
  company?: string;
  coverLetterHash?: string;
}

export interface CoverLetterData {
  jobTitle: string;
  company: string;
  jobDescription: string;
  requirements: string[];
  profileSummary: string;
  skills: string[];
  workHistory: WorkExperience[];
}

export interface ApplicationFormData {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  location?: string;
  coverLetter?: string;
  resumeFile?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  expectedSalary?: string;
  availability?: string;
  workAuthorization?: string;
  yearsOfExperience?: string;
  additionalInfo?: string;
}

export interface ScrapingTarget {
  baseUrl: string;
  loginUrl: string;
  searchUrl: string;
  selectors: PortalSelectors;
}

export interface PortalSelectors {
  loginPage: {
    usernameInput: string;
    passwordInput: string;
    submitButton: string;
    loggedInIndicator: string;
  };
  searchPage: {
    searchInput: string;
    locationInput?: string;
    searchButton: string;
    jobCard: string;
    jobTitle: string;
    jobUrl: string;
    company?: string;
    location?: string;
    nextPageButton?: string;
  };
  jobDetailsPage: {
    title: string;
    company: string;
    location?: string;
    description: string;
    requirements?: string;
    applyButton: string;
  };
  applicationForm: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    location?: string;
    coverLetter?: string;
    resumeUpload?: string;
    submitButton: string;
    confirmationMessage?: string;
  };
}

export interface PhaseResult {
  success: boolean;
  message: string;
  data?: any;
  error?: string;
}