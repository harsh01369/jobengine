// Second pass over a drafted cover letter: a separate request that only compares
// each sentence with the facts. Writing and checking in one request lets the
// writer approve its own inventions.

import type Groq from "groq-sdk";

const INSTRUCTIONS = `You check a job application letter against a fact sheet.
A sentence is unsupported if it states anything about the applicant, their work or the company that the fact sheet does not say, even if it sounds likely. Added features, tools, habits, team work and experience all count.
Restating the job's requirements, saying the applicant's listed work matches them, and offering to talk are supported.
Reply with JSON only: {"unsupported": [sentence numbers]}`;

export function splitSentences(letter: string): string[][] {
  return letter
    .split(/\n\s*\n/)
    .map((p) => p.trim().split(/(?<=[.!?])\s+(?=["'(]?[A-Z])/).map((s) => s.trim()).filter(Boolean))
    .filter((p) => p.length);
}

export async function checkAgainstFacts(
  groq: Groq,
  model: string,
  letter: string,
  facts: string,
): Promise<{ text: string; removed: string[] }> {
  const paragraphs = splitSentences(letter);
  const sentences = paragraphs.flat();

  const completion = await groq.chat.completions.create({
    model,
    temperature: 0,
    max_tokens: 2000,
    messages: [
      { role: "system", content: INSTRUCTIONS },
      { role: "user", content: `# Fact sheet\n${facts}\n\n# Sentences\n${sentences.map((s, i) => `${i + 1}. ${s}`).join("\n")}` },
    ],
  });

  // An unreadable answer means the letter was not checked, so it is not returned.
  const reply = completion.choices[0]?.message?.content ?? "";
  const json = reply.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error("Could not check the draft against your profile. Try again.");
  const numbers: unknown = JSON.parse(json).unsupported;
  if (!Array.isArray(numbers)) throw new Error("Could not check the draft against your profile. Try again.");
  const bad = new Set(numbers.map(Number));

  let n = 0;
  const removed: string[] = [];
  const text = paragraphs
    .map((p) => p.filter((s) => (bad.has(++n) ? (removed.push(s), false) : true)).join(" "))
    .filter(Boolean)
    .join("\n\n");

  return { text, removed };
}
