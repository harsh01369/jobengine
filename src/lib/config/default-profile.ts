// Safe default scoring configuration shipped with JobEngine.
// Users override this from the dashboard settings page. No personal data lives here.

import type { ScoringConfig, ApplicantProfile } from "./types";

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  name: process.env.DEFAULT_USER_NAME ?? "User",
  email: "user@example.com",
  location: undefined,
  portfolioUrl: undefined,

  skills: {
    core: [
      "React", "TypeScript", "JavaScript", "Node.js", "Next.js",
      "Python", "HTML", "CSS",
    ],
    strong: [
      "PostgreSQL", "MongoDB", "REST API", "Git", "Docker",
      "Express", "Tailwind",
    ],
    ai: [
      "AI", "ML", "Machine Learning", "LLM", "NLP",
      "OpenAI", "Anthropic", "Groq", "RAG", "Prompt Engineering",
      "Generative AI",
    ],
    bonus: [
      "Stripe", "Playwright", "Puppeteer", "Web Scraping",
      "CI/CD", "Vercel", "AWS", "Testing", "Vitest", "Jest",
    ],
    avoid: [
      "Java", "Spring", "C#", ".NET", "Ruby", "Rails",
      "PHP", "Laravel", "Angular",
    ],
  },

  preferredTitles: [
    "full stack", "fullstack", "full-stack",
    "frontend", "front-end",
    "backend", "back-end",
    "software engineer", "software developer",
    "web developer", "web engineer",
    "react developer", "node developer",
    "typescript developer",
    "ai engineer", "ml engineer",
    "founding engineer", "product engineer",
    "platform engineer", "growth engineer",
  ],

  rejectLevels: ["principal", "staff", "director", "head of", "vp", "manager", "architect"],
  softRejectLevels: ["senior", "lead"],

  rejectExperience: ["6+ years", "7+ years", "8+ years", "10+ years"],

  nonDevTitles: [
    "office assistant", "marketing", "sales", "customer support",
    "recruiter", "hr", "accounting", "finance", "legal",
    "data entry", "copywriter", "graphic designer", "video editor",
  ],

  targetRegions: [
    "UK", "US", "USA", "United States", "Canada",
    "Europe", "EU", "EMEA", "Global", "Worldwide",
    "Remote", "Anywhere",
  ],
  excludedRegions: [],

  salary: {
    USD: { min: 50000, max: 150000 },
    GBP: { min: 35000, max: 90000 },
    EUR: { min: 40000, max: 100000 },
  },

  dealbreakers: [
    "on-site only", "office only", "in-office",
    "no remote", "security clearance",
    "unpaid", "volunteer",
  ],

  blacklistedCompanies: [],

  workAuthRestrictions: [
    "must be a u.s. citizen",
    "us citizens only",
    "no visa sponsorship",
    "will not sponsor",
  ],

  nonEnglishTitleWords: [
    "(m/w/d)", "(m/f/d)", "(m/f/x)", "(h/f)",
    "werkstudent", "praktikant", "entwicklung", "entwickler",
    "ingénieur", "développeur",
  ],

  startupSignals: [
    "startup", "early stage", "seed", "series a", "series b",
    "pre-seed", "bootstrapped", "y combinator", "yc",
    "small team", "founding team", "first hire",
    "ownership", "wear many hats", "equity",
  ],
};

export const DEFAULT_APPLICANT_PROFILE: ApplicantProfile = {
  firstName: "First",
  lastName: "Last",
  fullName: "First Last",
  email: "user@example.com",
  phone: undefined,
  location: undefined,
  portfolio: undefined,
  github: undefined,
  linkedin: undefined,
  degreeTitle: undefined,
  university: undefined,
  graduationYear: undefined,
  gpa: undefined,
  yearsExperience: {},
  salaryMin: 50000,
  salaryPreferred: 80000,
  salaryCurrency: "USD",
  workAuth: {},
  willingToRelocate: false,
  remotePreferred: true,
  languages: [{ language: "English", level: "Fluent" }],
};