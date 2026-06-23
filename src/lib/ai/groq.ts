import Groq from "groq-sdk";

let client: Groq | null = null;

export function getGroqClient(): Groq {
  if (!client) {
    client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return client;
}

export async function chat(
  systemPrompt: string,
  userMessage: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const groq = getGroqClient();

  // Retry with backoff for rate limits
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: options?.temperature ?? 0.3,
        max_tokens: options?.maxTokens ?? 2048,
      });
      return response.choices[0]?.message?.content || "";
    } catch (err: unknown) {
      const isRateLimit = err instanceof Error && "status" in err && (err as { status: number }).status === 429;
      if (isRateLimit && attempt < 2) {
        const waitSec = [60, 180, 360][attempt];
        console.warn(`Groq rate limit hit, waiting ${waitSec}s before retry ${attempt + 1}/2...`);
        await new Promise(r => setTimeout(r, waitSec * 1000));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Groq chat failed after 3 attempts");
}

export async function chatStream(
  systemPrompt: string,
  messages: { role: "user" | "assistant"; content: string }[],
  options?: { temperature?: number; maxTokens?: number }
) {
  const groq = getGroqClient();
  return groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: systemPrompt },
      ...messages,
    ],
    temperature: options?.temperature ?? 0.4,
    max_tokens: options?.maxTokens ?? 2048,
    stream: true,
  });
}
