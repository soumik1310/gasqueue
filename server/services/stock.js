import { predictRunout } from "./prediction.js";

const HORIZON_DAYS = 7;

const typeKey = (h) => (h.cylinderType === "commercial_19kg" ? "commercial" : "domestic");

// today's date in India, as "YYYY-MM-DD"
const istDate = (now) => new Date(now.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);

// "Fri, 27 Nov"
const dayLabel = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const stockOf = (value) => (Number.isInteger(value) ? value : null);

// How many cylinders will be needed in the next 7 days, and does the stock cover it?
// Each household that runs out within the window (or is already overdue) needs one cylinder.
export function planStock(households, settings = {}, now = new Date()) {
  const today = istDate(now);
  const need = { domestic: 0, commercial: 0 };
  const perDay = {}; // "2026-11-27" -> how many cylinders that day

  for (const h of households) {
    const p = predictRunout(h, now);
    if (p.daysLeft === null || p.daysLeft > HORIZON_DAYS) continue;

    need[typeKey(h)]++;
    const day = p.daysLeft <= 0 ? today : p.runoutDate.toISOString().slice(0, 10);
    perDay[day] = (perDay[day] || 0) + 1;
  }

  const have = {
    domestic: stockOf(settings?.stockDomestic),
    commercial: stockOf(settings?.stockCommercial),
  };
  const short = {
    domestic: have.domestic === null ? null : Math.max(0, need.domestic - have.domestic),
    commercial: have.commercial === null ? null : Math.max(0, need.commercial - have.commercial),
  };

  const busiest = Object.entries(perDay).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  return {
    horizonDays: HORIZON_DAYS,
    need: { ...need, total: need.domestic + need.commercial },
    have,
    short,
    busiestDay: busiest ? { label: dayLabel(busiest[0]), count: busiest[1] } : null,
  };
}