const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// Sends one question to Groq and returns the reply text. Throws on any failure,
// so the caller can fall back to plain text.
export async function askGroq({ system, user, maxTokens = 300 }) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("AI is not set up (GROQ_API_KEY is missing)");
  }

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.3,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(8000), // give up after 8 seconds
  });

  if (!res.ok) {
    throw new Error(`Groq error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}