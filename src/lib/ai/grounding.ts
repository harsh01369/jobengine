// A cover letter goes to an employer under the applicant's name, so a sentence the
// model made up is worse than a missing one. This drops sentences that state
// something the applicant's data and the job description never said.

// Claims of having seen or used the company's product. The model cannot have.
const WITNESSED = /\b(i|i've|i have)\s+(recently\s+)?(saw|seen|noticed|read|came across|watched|tried|used your|been following|followed)\b|\byour\s+(latest|newest|recent|new)\b/i;

// Words that usually carry a result or a habit the model likes to add. Allowed only if the source text uses them.
const RESULT_WORDS = ["latency", "uptime", "throughput", "percent", "revenue", "conversion", "downtime", "sub-second", "milliseconds", "thousands", "millions", "doubled", "tripled", "halved",
  "unit test", "automated test", "ci pipeline", "pipelines", "monitoring", "code review", "pull request", "pull-request", "linting", "migrations", "mentor", "several years", "in production", "production environments"];

const plain = (s: string) => s.toLowerCase().replace(/[‐-―]/g, "-").replace(/[’]/g, "'");

export function unsupportedReason(sentence: string, source: string): string | null {
  const s = plain(sentence);
  const src = plain(source);

  if (WITNESSED.test(s)) return "claims to have seen or used something";

  for (const number of s.match(/\d+(?:[.,]\d+)*/g) ?? []) {
    if (!new RegExp(`(?<![\\d.,])${number.replace(/[.]/g, "\\.")}(?![\\d])`).test(src)) {
      return `number "${number}" is not in your data or the job description`;
    }
  }

  for (const word of RESULT_WORDS) {
    if (s.includes(word) && !src.includes(word)) return `"${word}" is not in your data or the job description`;
  }

  return null;
}

export function removeUnsupportedSentences(letter: string, source: string): { text: string; removed: string[] } {
  const removed: string[] = [];
  const paragraphs = letter
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        // split after sentence punctuation that is followed by a space and a capital
        .split(/(?<=[.!?])\s+(?=["'(]?[A-Z])/)
        .filter((sentence) => {
          if (!unsupportedReason(sentence, source)) return true;
          removed.push(sentence.trim());
          return false;
        })
        .join(" ")
        .trim(),
    )
    .filter(Boolean);

  return { text: paragraphs.join("\n\n"), removed };
}
