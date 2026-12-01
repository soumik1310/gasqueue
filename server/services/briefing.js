import crypto from "crypto";
import { predictRunout } from "./prediction.js";
import { askGroq } from "./ai.js";

const HORIZON_DAYS = 7;

const typeKey = (h) => (h.cylinderType === "commercial_19kg" ? "commercial" : "domestic");
const stockOf = (value) => (Number.isInteger(value) ? value : null);

// 1. The data the AI works from.
// Our prediction engine gives each household its status and days left.
// The AI does the counting and the stock maths on top of that.
export function buildInput({ households, settings, unreadAlerts = 0, now = new Date() }) {
  return {
    today: new Date(now.getTime() + 5.5 * 3600000).toLocaleDateString("en-IN", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
    horizonDays: HORIZON_DAYS,
    unreadAlerts,
    stock: {
      domestic: stockOf(settings?.stockDomestic),
      commercial: stockOf(settings?.stockCommercial),
    },
    households: households.map((h) => {
      const p = predictRunout(h, now);
      return {
        name: h.name,
        area: h.area || null,
        type: typeKey(h),
        status: p.status,
        daysLeft: p.daysLeft,
      };
    }),
  };
}

// 2. The instructions: what to calculate and how to write it up
const SYSTEM = `You write a short morning briefing for an LPG gas cylinder distributor in India.
You are given JSON with every household's status and days left. Work out the numbers yourself, carefully, using only that JSON:
1. Count the households in each status (Overdue, Urgent, Due Soon, Safe, No data) using each household's "status" field.
2. "Need action" means Overdue + Urgent + Due Soon. Say how many of the total need action.
3. Find the 3 most overdue households (lowest daysLeft, below 0). Give each one's name and how many days overdue it is (its daysLeft without the minus sign).
4. Find the area with the most households that need action.
5. Cylinders needed in the next "horizonDays" days: every household whose daysLeft is a number and at most horizonDays needs one cylinder, and that includes overdue ones (negative daysLeft). Households with a null daysLeft are not counted. Count domestic and commercial separately and compare each with "stock". If a stock value is null, say to set the stock in Settings. Otherwise say whether the stock covers the need, or by how many it falls short.
6. If unreadAlerts is more than 0, mention it.
Rules:
- Never invent names, areas or numbers. Recount before you answer.
- Plain text only: 3 to 5 sentences, no markdown, no lists, no emojis.
- Start with "Good morning!".`;

// 3. The text is cached per distributor, so asking again with the same data does not call the AI again.
const cache = new Map();

export async function generateBriefing(key, input) {
  const hash = crypto.createHash("sha1").update(JSON.stringify(input)).digest("hex");
  const hit = cache.get(key);//// hit = { hash: "3f5a9c…", text: "Good morning! …" }
  if (hit && hit.hash === hash) return { text: hit.text, source: "ai" };
  /*FOR EVERY REQUEST--
  1)Hash the new input.
  2)Find the entry by distributor id: cache.get(key).
  3)Compare the stored hash with the new hash.
  4)If they match, return the stored text. If not, call the AI and overwrite the entry.*/

  const raw = await askGroq({
    system: SYSTEM,
    user: JSON.stringify(input),
    maxTokens: 400,
    temperature: 0, // counting needs the most predictable answer
    timeoutMs: 15000, // the AI reads every household, so allow more time
  });

  const text = raw.replace(/[*`#]/g, "").trim();
  if (!text || text.length > 900) {
    throw new Error("AI returned an unusable briefing");
  }

  cache.set(key, { hash, text });
  return { text, source: "ai" };
}