// JD keyword extractor — regex + dictionary first, falls back to LLM if requested.
//
// The regex-based path is free, deterministic, and fast. The LLM path is
// optional and recommended for ambiguous JDs (e.g. "we use ML" without
// specifying which libraries). v0.2 will let users opt into the LLM
// extractor per-application; v0.1 uses regex only.

import type { ScoringConfig } from "@/lib/config/types";

export interface KeywordHit {
  keyword: string;
  frequency: number;
  confidence: "high" | "medium" | "low";
}

export interface JDAnalysis {
  keywords: KeywordHit[];
  matchedUserSkills: string[];
  missingFromUserSkills: string[];
  techStack: string[];
}

// Curated technical-keyword dictionary covering languages, frameworks,
// libraries, databases, infra, and methodology terms commonly seen in JDs.
// Each entry includes alternate spellings to maximise recall.
const TECH_DICTIONARY: { canonical: string; aliases: string[] }[] = [
  { canonical: "React", aliases: ["react.js", "reactjs"] },
  { canonical: "Next.js", aliases: ["nextjs", "next js"] },
  { canonical: "TypeScript", aliases: ["typescript", "ts"] },
  { canonical: "JavaScript", aliases: ["javascript", "js", "ecmascript", "es6"] },
  { canonical: "Node.js", aliases: ["nodejs", "node js", "node"] },
  { canonical: "Express", aliases: ["expressjs", "express.js"] },
  { canonical: "Fastify", aliases: [] },
  { canonical: "Python", aliases: [] },
  { canonical: "Flask", aliases: [] },
  { canonical: "FastAPI", aliases: ["fast api"] },
  { canonical: "Django", aliases: [] },
  { canonical: "Go", aliases: ["golang"] },
  { canonical: "Rust", aliases: [] },
  { canonical: "Java", aliases: [] },
  { canonical: "Spring", aliases: ["spring boot", "spring-boot"] },
  { canonical: "C#", aliases: ["csharp", "c sharp"] },
  { canonical: ".NET", aliases: ["dotnet", "net core"] },
  { canonical: "Ruby", aliases: [] },
  { canonical: "Rails", aliases: ["ruby on rails"] },
  { canonical: "PHP", aliases: [] },
  { canonical: "Laravel", aliases: [] },
  { canonical: "Vue", aliases: ["vue.js", "vuejs"] },
  { canonical: "Angular", aliases: ["angular.js", "angularjs"] },
  { canonical: "Svelte", aliases: [] },
  { canonical: "SvelteKit", aliases: ["sveltekit"] },
  { canonical: "Tailwind", aliases: ["tailwind css", "tailwindcss"] },
  { canonical: "HTML", aliases: ["html5"] },
  { canonical: "CSS", aliases: ["css3"] },

  { canonical: "PostgreSQL", aliases: ["postgres", "psql"] },
  { canonical: "MongoDB", aliases: ["mongo"] },
  { canonical: "MySQL", aliases: [] },
  { canonical: "Redis", aliases: [] },
  { canonical: "SQLite", aliases: [] },
  { canonical: "Prisma", aliases: ["prisma orm"] },
  { canonical: "DynamoDB", aliases: ["dynamo"] },
  { canonical: "GraphQL", aliases: [] },

  { canonical: "Docker", aliases: [] },
  { canonical: "Kubernetes", aliases: ["k8s"] },
  { canonical: "Terraform", aliases: [] },
  { canonical: "AWS", aliases: ["amazon web services"] },
  { canonical: "GCP", aliases: ["google cloud", "google cloud platform"] },
  { canonical: "Azure", aliases: ["microsoft azure"] },
  { canonical: "Vercel", aliases: [] },
  { canonical: "Cloudflare", aliases: [] },

  { canonical: "REST", aliases: ["rest api", "restful", "rest apis"] },
  { canonical: "WebSocket", aliases: ["websockets", "ws"] },
  { canonical: "Socket.IO", aliases: ["socket.io", "socketio"] },
  { canonical: "OAuth", aliases: ["oauth2", "oauth 2"] },
  { canonical: "JWT", aliases: ["json web token"] },

  { canonical: "Stripe", aliases: [] },
  { canonical: "Playwright", aliases: [] },
  { canonical: "Puppeteer", aliases: [] },
  { canonical: "Selenium", aliases: [] },
  { canonical: "Vitest", aliases: [] },
  { canonical: "Jest", aliases: [] },
  { canonical: "Cypress", aliases: [] },
  { canonical: "pytest", aliases: [] },

  { canonical: "AI", aliases: ["a.i.", "artificial intelligence"] },
  { canonical: "ML", aliases: ["machine learning", "m.l."] },
  { canonical: "LLM", aliases: ["large language model", "large language models"] },
  { canonical: "NLP", aliases: ["natural language processing"] },
  { canonical: "RAG", aliases: ["retrieval augmented generation"] },
  { canonical: "OpenAI", aliases: ["open ai"] },
  { canonical: "Anthropic", aliases: ["claude api"] },
  { canonical: "Groq", aliases: [] },
  { canonical: "LangChain", aliases: ["lang chain"] },
  { canonical: "TensorFlow", aliases: [] },
  { canonical: "PyTorch", aliases: [] },
  { canonical: "Hugging Face", aliases: ["huggingface"] },
  { canonical: "Vector Database", aliases: ["vector db", "pinecone", "chroma", "weaviate"] },

  { canonical: "Microservices", aliases: ["micro services"] },
  { canonical: "Event-driven", aliases: ["event driven", "event sourcing"] },
  { canonical: "CI/CD", aliases: ["continuous integration", "continuous deployment", "ci cd"] },
  { canonical: "Git", aliases: [] },
  { canonical: "GitHub Actions", aliases: ["github action"] },
];

// Build a flat lookup once per module load.
interface DictEntry {
  canonical: string;
  pattern: RegExp;
}

const COMPILED: DictEntry[] = TECH_DICTIONARY.map(({ canonical, aliases }) => {
  const all = [canonical, ...aliases].map((s) => s.toLowerCase());
  const escaped = all.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Word-boundary match, allow surrounding punctuation
  const pattern = new RegExp(`(^|\\W)(${escaped.join("|")})(\\W|$)`, "gi");
  return { canonical, pattern };
});

export function analyzeJD(description: string, config: ScoringConfig): JDAnalysis {
  const text = description.toLowerCase();
  const hits: KeywordHit[] = [];
  const techStack: string[] = [];

  for (const entry of COMPILED) {
    entry.pattern.lastIndex = 0;
    const matches = text.matchAll(entry.pattern);
    let frequency = 0;
    for (const _ of matches) frequency++;
    if (frequency > 0) {
      hits.push({
        keyword: entry.canonical,
        frequency,
        confidence: frequency >= 3 ? "high" : frequency === 2 ? "medium" : "low",
      });
      techStack.push(entry.canonical);
    }
  }

  hits.sort((a, b) => b.frequency - a.frequency);

  const userSkillSet = new Set(
    [...config.skills.core, ...config.skills.strong, ...config.skills.ai, ...config.skills.bonus].map(
      (s) => s.toLowerCase(),
    ),
  );

  const matchedUserSkills: string[] = [];
  const missingFromUserSkills: string[] = [];

  for (const hit of hits) {
    if (userSkillSet.has(hit.keyword.toLowerCase())) {
      matchedUserSkills.push(hit.keyword);
    } else {
      missingFromUserSkills.push(hit.keyword);
    }
  }

  return {
    keywords: hits,
    matchedUserSkills,
    missingFromUserSkills,
    techStack,
  };
}

export function getMatchPercentage(analysis: JDAnalysis): number {
  const total = analysis.keywords.length;
  if (total === 0) return 0;
  return Math.round((analysis.matchedUserSkills.length / total) * 100);
}