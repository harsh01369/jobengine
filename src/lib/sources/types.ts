export interface RawOpportunity {
  source: string;
  externalId: string;
  title: string;
  company: string;
  companyUrl?: string;
  url: string;
  description: string;
  location?: string;
  salary?: string;
  techStack: string[];
  level?: string;
  postedAt?: Date;

  // Opportunity type hint (adapter decides)
  type?: "JOB" | "FREELANCE" | "LEAD";

  // Freelance-specific
  budget?: string;
  duration?: string;
  projectType?: string;
  clientRating?: number;
  proposalCount?: number;

  // Lead-specific
  businessType?: string;
  contactEmail?: string;
  contactPhone?: string;
  hygieneRating?: number; // FSA: 0-5 star hygiene rating
  reviewRating?: number;  // Google Places: 1-5 star rating
  reviewCount?: number;   // Google Places: number of reviews

  // PageSpeed enrichment (for leads with websites)
  pageSpeedScore?: number; // 0-100 mobile performance
  pageSpeedSeo?: number; // 0-100 SEO score
  pageSpeedDiagnostics?: string[];
}

export interface SourceAdapter {
  name: string;
  fetch(): Promise<RawOpportunity[]>;
}

// Utility: extract tech stack keywords from description text
const TECH_KEYWORDS = [
  "React", "TypeScript", "JavaScript", "Node.js", "Python", "Next.js",
  "Express", "Fastify", "Flask", "Django", "Ruby", "Rails", "Go", "Golang",
  "Rust", "Java", "Spring", "C#", ".NET", "PHP", "Laravel", "Vue", "Angular",
  "Svelte", "SvelteKit", "PostgreSQL", "MongoDB", "MySQL", "Redis", "SQLite",
  "GraphQL", "REST", "Docker", "Kubernetes", "AWS", "GCP", "Azure",
  "Terraform", "CI/CD", "Git", "Prisma", "Tailwind", "CSS", "HTML",
  "Stripe", "Firebase", "Supabase", "Vercel", "Netlify", "Heroku",
  "Socket.IO", "WebSocket", "Puppeteer", "Playwright",
  "TensorFlow", "PyTorch", "Hugging Face", "LLM", "GPT", "AI", "ML",
  "Groq", "OpenAI", "Anthropic", "Claude", "Langchain", "NLP",
  "Zod", "Vitest", "Jest", "Cypress", "Playwright", "Storybook",
];

export function extractTechStack(text: string): string[] {
  const found: string[] = [];
  for (const tech of TECH_KEYWORDS) {
    const pattern = new RegExp(`\\b${tech.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(text)) {
      found.push(tech);
    }
  }
  return [...new Set(found)];
}
