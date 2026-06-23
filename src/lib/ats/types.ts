import { Page } from "playwright";

export interface ApplicationData {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedIn: string;
  portfolio: string;
  github: string;
  coverLetter: string;
  cvPdfPath: string; // temp file path for upload
  // Job-specific
  jobTitle: string;
  company: string;
  salaryExpectation?: string;
}

export interface ATSResult {
  status: "submitted" | "partial" | "blocked" | "failed";
  platform: string;
  fieldsCompleted: string[];
  fieldsFailed: string[];
  customQuestionsFound: string[];
  customQuestionsAnswered: string[];
  screenshotBase64?: string;
  error?: string;
  submissionUrl?: string;
}

export interface ATSHandler {
  name: string;
  detect(url: string, page: Page): Promise<boolean>;
  fill(page: Page, data: ApplicationData): Promise<ATSResult>;
}
