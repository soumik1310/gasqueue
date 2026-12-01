import "dotenv/config";
import { askGroq } from "./services/ai.js";

try {
  const reply = await askGroq({
    system: "Reply with one short word.",
    user: "Say OK",
    maxTokens: 10,
  });
  console.log("Groq is up. Reply:", reply);
} catch (err) {
  console.error("Groq check failed:", err.message);
}