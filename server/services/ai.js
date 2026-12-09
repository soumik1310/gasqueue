const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// Groq retired llama-3.3-70b-versatile on 16 Aug 2026. This is their recommended replacement.
// To switch models later, change GROQ_MODEL in .env (no code change needed).
const DEFAULT_MODEL = "openai/gpt-oss-120b";

// Sends one question to Groq and returns the reply text. Throws on any failure,
// so the caller can decide what to do.
export async function askGroq({
  system,
  user,
  maxTokens = 300,
  temperature = 0.3,
  timeoutMs = 8000,
}) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("AI is not set up (GROQ_API_KEY is missing)");
  }

  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  // gpt-oss models think before they answer, and that thinking counts toward max_tokens.
  // So keep the thinking short and leave extra room, or the answer can come back empty.
  const thinks = model.startsWith("openai/gpt-oss");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature,
      max_tokens: thinks ? maxTokens + 1000 : maxTokens,
      ...(thinks && { reasoning_effort: "low" }),
    }),
    signal: AbortSignal.timeout(timeoutMs), // give up after this long
  });

  if (!res.ok) {
    throw new Error(`Groq error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}