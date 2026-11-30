// LIVE benchmark of GasQueue's route optimisation against the real OSRM server.
// Run from server/:   node tests/benchRoute.js
// Emulates a delivery day: stops are in URGENCY order (unrelated to geography, like the app's
// "before"), then osrmTrip() reorders them. Reports distance saved + OSRM latency.
// Random stops are scattered around a Jaipur depot with a fixed seed, so results are repeatable.
import { osrmTrip } from "../services/osrm.js";
import { routeDistance } from "../services/routing.js";

const DEPOT = { lat: 26.9124, lng: 75.7873, name: "depot" };
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const TRIALS = Number(process.argv[2]) || 5;

const stops = (n) => Array.from({ length: n }, (_, i) => ({
  name: `S${i}`, lat: DEPOT.lat + (rnd() - 0.5) * 0.14, lng: DEPOT.lng + (rnd() - 0.5) * 0.14, // ~ +-8 km box
}));

(async () => {
  const lat = [], saved = [];
  console.log("stops | before(km) after(km) saved%  | OSRM ms | road km, min");
  for (const n of [5, 10, 20, 30]) {
    const sv = [];
    for (let t = 0; t < TRIALS; t++) {
      const s = stops(n), before = routeDistance(DEPOT, s), t0 = Date.now();
      try {
        const trip = await osrmTrip(DEPOT, s); const ms = Date.now() - t0;
        const after = routeDistance(DEPOT, trip.order);
        const pctSaved = Math.max(0, (before - after) / before * 100);
        lat.push(ms); sv.push(pctSaved); saved.push(pctSaved);
        console.log(`${String(n).padStart(5)} | ${before.toFixed(1).padStart(9)} ${after.toFixed(1).padStart(9)} ${pctSaved.toFixed(0).padStart(6)}% | ${String(ms).padStart(7)} | ${trip.roadDistanceKm} km, ${trip.roadDurationMin} min`);
      } catch (e) { console.log(`${String(n).padStart(5)} | FAILED: ${e.message}`); }
      await sleep(1100); // be polite to the free public OSRM server
    }
    if (sv.length) console.log(`      -> ${n} stops: average distance saved ${mean(sv).toFixed(0)}%\n`);
  }
  console.log("===== RESULTS (paste back) =====");
  console.log(`Routes optimised: ${lat.length}   Average distance saved vs urgency order: ${mean(saved).toFixed(0)}%   (min ${Math.min(...saved).toFixed(0)}%, max ${Math.max(...saved).toFixed(0)}%)`);
  console.log(`OSRM Trip latency  p50: ${pct(lat, 50)} ms   p95: ${pct(lat, 95)} ms`);
})();