import crypto from "crypto";
import { predictRunout } from "./prediction.js";
import { planStock } from "./stock.js";
import { askGroq } from "./ai.js";

const keys = {
  Overdue: "overdue",
  Urgent: "urgent",
  "Due Soon": "dueSoon",
  Safe: "safe",
  "No data": "noData",
};

// 1. The facts: everything is counted by our own code, never by the AI
export function buildFacts({ households, settings, unreadAlerts = 0, now = new Date() }) {
  const counts = { overdue: 0, urgent: 0, dueSoon: 0, safe: 0, noData: 0 };
  const late = [];
  const areas = {};

  for (const h of households) {
    const p = predictRunout(h, now);
    counts[keys[p.status]]++;
    if (p.status === "Overdue") late.push({ name: h.name, daysOverdue: -p.daysLeft });
    if (["Overdue", "Urgent", "Due Soon"].includes(p.status) && h.area) {
      areas[h.area] = (areas[h.area] || 0) + 1;
    }
  }

  late.sort((a, b) => b.daysOverdue - a.daysOverdue);
  const top = Object.entries(areas).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  return {
    date: new Date(now.getTime() + 5.5 * 3600000).toLocaleDateString("en-IN", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
    totalHouseholds: households.length,
    counts,
    actionNeeded: counts.overdue + counts.urgent + counts.dueSoon,
    mostOverdue: late.slice(0, 3),
    busiestArea: top ? { name: top[0], count: top[1] } : null,
    unreadAlerts,
    stock: planStock(households, settings, now),
  };
}

// 2. The plain-text version, used when the AI is off, down, or says something odd
const stockSentence = (s) => {
  const { need, have, short } = s;
  if (need.total === 0) {
    return `No cylinders are expected to be needed in the next ${s.horizonDays} days.`;
  }
  let t = `Next ${s.horizonDays} days: about ${need.domestic} domestic and ${need.commercial} commercial cylinders needed`;
  t += s.busiestDay ? `, busiest on ${s.busiestDay.label} (${s.busiestDay.count}).` : ".";

  const lacking = [];
  if (short.domestic > 0) lacking.push(`${short.domestic} domestic`);
  if (short.commercial > 0) lacking.push(`${short.commercial} commercial`);
  const unknown =
    (have.domestic === null && need.domestic > 0) || (have.commercial === null && need.commercial > 0);

  if (lacking.length) t += ` You are short by ${lacking.join(" and ")}.`;
  if (unknown) t += " Set your cylinder stock in Settings to check coverage.";
  if (!lacking.length && !unknown) t += " Your stock covers it.";
  return t;
};

export function templateText(f) {
  const parts = [
    `Good morning! ${f.actionNeeded} of ${f.totalHouseholds} households need action: ${f.counts.overdue} overdue, ${f.counts.urgent} urgent, ${f.counts.dueSoon} due soon.`,
  ];
  if (f.mostOverdue.length) {
    parts.push(
      `Furthest behind: ${f.mostOverdue.map((m) => `${m.name} (${m.daysOverdue} day(s))`).join(", ")}.`
    );
  }
  if (f.busiestArea) {
    parts.push(`${f.busiestArea.name} has the most pending deliveries (${f.busiestArea.count}).`);
  }
  parts.push(stockSentence(f.stock));
  if (f.unreadAlerts) parts.push(`You have ${f.unreadAlerts} unread alert(s).`);
  return parts.join(" ");
}

// 3. The AI version: it only words the facts. Any number it uses must exist in the facts.
const SYSTEM = `You write a short morning briefing for an LPG gas cylinder distributor in India.
Rules:
- Use ONLY the facts in the JSON the user sends. Never invent names, areas, numbers or causes.
- Copy numbers exactly as given. Never add, subtract, round or estimate a number.
- 3 to 4 sentences of plain text. No markdown, no lists, no emojis.
- Start with "Good morning!". Say who or where to start with, and mention the busiest area if one is given.
- If stock numbers are given, say clearly whether the stock covers the next 7 days or is short, and by how much. If the stock values are null, say to set the stock in Settings.`;

const numbersIn = (s) => new Set(String(s).match(/\d+/g) ?? []);

export function looksSafe(text, facts) {
  if (!text || text.length > 800) return false;
  const allowed = numbersIn(JSON.stringify(facts));
  for (const n of numbersIn(text)) {
    if (!allowed.has(n)) return false;
  }
  return true;
}

// The text is cached per distributor, so a page refresh does not call the AI again.
// It is rewritten only when the facts change (a refill logged, stock edited, a new day).
const cache = new Map();
const FALLBACK_MINUTES = 5;

export async function generateBriefing(key, facts) {
  const hash = crypto.createHash("sha1").update(JSON.stringify(facts)).digest("hex");
  const hit = cache.get(key);
  if (
    hit &&
    hit.hash === hash &&
    (hit.source === "ai" || Date.now() - hit.at < FALLBACK_MINUTES * 60000)
  ) {
    return { text: hit.text, source: hit.source };
  }

  let result = { text: templateText(facts), source: "template" };

  if (process.env.GROQ_API_KEY) {
    try {
      const raw = await askGroq({ system: SYSTEM, user: JSON.stringify(facts) });
      const text = raw.replace(/[*`#]/g, "").trim();
      if (looksSafe(text, facts)) result = { text, source: "ai" };
      else console.error("Briefing: AI text rejected (it used numbers that are not in the facts)");
    } catch (err) {
      console.error("Briefing AI failed:", err.message);
    }
  }

  cache.set(key, { hash, ...result, at: Date.now() });
  return result;
}