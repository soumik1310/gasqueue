import test from "node:test";
import assert from "node:assert/strict";
import { getRequestWindow } from "../services/requestWindow.js";

const TODAY = new Date("2026-10-20");

// runs out on 2026-10-31, so 11 days left on TODAY
const household = (extra = {}) => ({
  cylinderType: "domestic_14_2kg",
  expectedCycleDays: 30,
  refills: [{ date: new Date("2026-10-01") }],
  ...extra,
});

test("too early: blocked, and says when the button opens", () => {
  const r = getRequestWindow(household(), 5, null, TODAY);
  assert.equal(r.canRequest, false);
  assert.equal(r.reason, "too_early");
  assert.equal(r.opensOn.toISOString().slice(0, 10), "2026-10-26");
});

test("exactly on the window boundary: allowed", () => {
  const r = getRequestWindow(household(), 11, null, TODAY);
  assert.equal(r.canRequest, true);
  assert.equal(r.reason, "due");
});

test("overdue: allowed", () => {
  const r = getRequestWindow(
    household({ refills: [{ date: new Date("2026-08-01") }] }),
    5,
    null,
    TODAY
  );
  assert.equal(r.canRequest, true);
});

test("no refills yet: allowed", () => {
  const r = getRequestWindow(household({ refills: [] }), 5, null, TODAY);
  assert.equal(r.canRequest, true);
  assert.equal(r.reason, "no_data");
});

test("an open request blocks a new one, even when due", () => {
  const r = getRequestWindow(household(), 11, { status: "requested" }, TODAY);
  assert.equal(r.canRequest, false);
  assert.equal(r.reason, "open_request");
});

test("the household's own window overrides the distributor's", () => {
  const r = getRequestWindow(household({ alertLeadDays: 15 }), 5, null, TODAY);
  assert.equal(r.canRequest, true);
});