// node tests/benchPrediction.js
// (1) THROUGHPUT of the runout engine + 7-day stock planner on synthetic households
// (2) ACCURACY BACKTEST on SIMULATED households with a known true cycle (clearly synthetic).
import { predictRunout, getCycle } from "../services/prediction.js";
import { planStock } from "../services/stock.js";
import { getDefaultDays } from "../data/cylinderDefaults.js";

let seed = 42; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const DAY = 86400000, NOW = new Date("2026-11-26");
const TYPES = ["domestic_14_2kg", "commercial_19kg"];

// ---------- (1) throughput ----------
function makeHouseholds(n) {
  return Array.from({ length: n }, () => {
    const type = TYPES[rnd() < 0.85 ? 0 : 1], cyc = getDefaultDays(type) * (0.6 + rnd());
    const k = 1 + Math.floor(rnd() * 8); let t = NOW.getTime() - cyc * k * DAY;
    const refills = []; for (let i = 0; i < k; i++) { refills.push({ date: new Date(t) }); t += cyc * DAY; }
    return { cylinderType: type, refills };
  });
}
console.log("== Throughput ==");
for (const n of [1000, 10000, 50000]) {
  const hs = makeHouseholds(n);
  predictRunout(hs[0], NOW);                              // warm-up
  const t0 = performance.now(); hs.forEach((h) => predictRunout(h, NOW)); const a = performance.now() - t0;
  const t1 = performance.now(); planStock(hs, { stockDomestic: 50, stockCommercial: 5 }, NOW); const b = performance.now() - t1;
  console.log(`${String(n).padStart(6)} households: predictRunout ${a.toFixed(1)} ms (${(n / a * 1000 | 0).toLocaleString()}/s)  |  planStock ${b.toFixed(1)} ms`);
}

// ---------- (2) accuracy backtest (SIMULATED) ----------
// Each household has its own true cycle (0.6x-1.6x of the type default) and refills with +-3 day noise.
// We hide the next refill and measure how many days off the predicted runout date is, per tier.
console.log("\n== Accuracy backtest (simulated, 20,000 households) ==");
const err = { history: [], supplier: [], default: [] };
for (let i = 0; i < 20000; i++) {
  const type = TYPES[rnd() < 0.85 ? 0 : 1], trueCycle = Math.round(getDefaultDays(type) * (0.6 + rnd()));
  const k = 1 + Math.floor(rnd() * 8); let t = NOW.getTime() - trueCycle * (k + 1) * DAY; const refills = [];
  for (let j = 0; j < k; j++) { refills.push({ date: new Date(t + Math.round(normal() * 3) * DAY) }); t += trueCycle * DAY; }
  const actualNext = t + Math.round(normal() * 3) * DAY;
  const h = { cylinderType: type, refills, expectedCycleDays: rnd() < 0.5 ? Math.round(trueCycle * (0.8 + rnd() * 0.4)) : undefined };
  const p = predictRunout(h, NOW), cyc = getCycle(h);
  if (!p.runoutDate) continue;
  err[cyc.source].push(Math.abs((p.runoutDate.getTime() - actualNext) / DAY));
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [s, a] of Object.entries(err)) if (a.length) console.log(`${s.padEnd(9)} n=${String(a.length).padStart(5)}  mean abs error: ${mean(a).toFixed(1)} days`);