import test from "node:test";
import assert from "node:assert/strict";
import { haversineKm, routeDistance } from "../services/routing.js";
import { osrmTrip } from "../services/osrm.js";

const JAIPUR = { lat: 26.9124, lng: 75.7873 };
const DELHI = { lat: 28.6139, lng: 77.209 };

test("haversine: Jaipur-Delhi is ~233 km (within 3 km)", () => {
  const d = haversineKm(JAIPUR, DELHI);
  assert.ok(Math.abs(d - 233) < 3, `got ${d}`);
});
test("haversine: same point is 0, and distance is symmetric", () => {
  assert.equal(haversineKm(JAIPUR, JAIPUR), 0);
  assert.ok(Math.abs(haversineKm(JAIPUR, DELHI) - haversineKm(DELHI, JAIPUR)) < 1e-9);
});
test("routeDistance: no stops = 0; one stop = out and back", () => {
  assert.equal(routeDistance(JAIPUR, []), 0);
  assert.ok(Math.abs(routeDistance(JAIPUR, [DELHI]) - 2 * haversineKm(JAIPUR, DELHI)) < 1e-9);
});

// ---- osrmTrip with a mocked OSRM response (no network) ----
const mockFetch = (body, ok = true, status = 200) => {
  global.fetch = async () => ({ ok, status, json: async () => body });
};
const depot = { lat: 26.9, lng: 75.8, name: "depot" };
const A = { lat: 26.91, lng: 75.81, name: "A" };
const B = { lat: 26.92, lng: 75.82, name: "B" };
const C = { lat: 26.93, lng: 75.83, name: "C" };

test("osrmTrip: empty stops -> no network call, zero trip", async () => {
  let called = false; global.fetch = async () => { called = true; };
  const r = await osrmTrip(depot, []);
  assert.deepEqual(r, { order: [], roadDistanceKm: 0, roadDurationMin: 0 });
  assert.equal(called, false);
});
test("osrmTrip: rotates the loop so the depot is first, then returns stops in order", async () => {
  // points = [depot, A, B, C]; OSRM visits B -> depot -> C -> A (a loop), so order must be C, A, B
  mockFetch({ code: "Ok",
    waypoints: [{ waypoint_index: 1 }, { waypoint_index: 3 }, { waypoint_index: 0 }, { waypoint_index: 2 }],
    trips: [{ distance: 12345, duration: 1805 }] });
  const r = await osrmTrip(depot, [A, B, C]);
  assert.deepEqual(r.order.map((s) => s.name), ["C", "A", "B"]);
  assert.equal(r.roadDistanceKm, 12.35);
  assert.equal(r.roadDurationMin, 30);
});
test("osrmTrip: HTTP error and non-Ok codes throw an OSRM error", async () => {
  mockFetch({}, false, 502);
  await assert.rejects(() => osrmTrip(depot, [A]), /OSRM error 502/);
  mockFetch({ code: "NoRoute" });
  await assert.rejects(() => osrmTrip(depot, [A]), /OSRM said: NoRoute/);
});