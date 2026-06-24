// Builds the ApplicationData payload that ATS handlers expect, sourcing
// every field from the active UserProfile. The handlers were originally
// designed for a single hardcoded applicant; this loader makes them work
// for any JobEngine user.

import { getActiveApplicantProfile } from "@/lib/config/loader";
import type { ApplicationData } from "./types";

export interface BuildApplicationDataInput {
  jobTitle: string;
  company: string;
  coverLetter: string;
  cvPdfPath: string;
  salaryExpectation?: string;
}

export async function buildApplicationData(
  input: BuildApplicationDataInput,
): Promise<ApplicationData> {
  const applicant = await getActiveApplicantProfile();

  return {
    firstName: applicant.firstName,
    lastName: applicant.lastName,
    fullName: applicant.fullName,
    email: applicant.email,
    phone: applicant.phone ?? "",
    location: applicant.location ?? "",
    linkedIn: applicant.linkedin ?? "",
    portfolio: applicant.portfolio ?? "",
    github: applicant.github ?? "",
    coverLetter: input.coverLetter,
    cvPdfPath: input.cvPdfPath,
    jobTitle: input.jobTitle,
    company: input.company,
    salaryExpectation: input.salaryExpectation,
  };
}