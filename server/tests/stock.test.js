import test from "node:test";
import assert from "node:assert/strict";
import { planStock } from "../services/stock.js";

const DAY = 86400000;
const NOW = new Date("2026-11-25T04:00:00Z"); // Wed 25 Nov 2026, morning in India

// a household whose last refill was `ago` days ago, with a known cycle length
const house = (name, area, type, ago, cycle) => ({
  name,
  area,
  cylinderType: type,
  expectedCycleDays: cycle,
  refills: ago === null ? [] : [{ date: new Date(NOW.getTime() - ago * DAY) }],
});

const households = [
  house("Sharma", "Vaishali", "domestic_14_2kg", 35, 30), // 5 days overdue
  house("Verma", "Vaishali", "domestic_14_2kg", 27, 30), // runs out in 3 days
  house("Hotel Raj", "Malviya Nagar", "commercial_19kg", 5, 10), // runs out in 5 days
  house("Gupta", "Mansarovar", "domestic_14_2kg", 10, 30), // 20 days left, not needed
  house("New", "Mansarovar", "domestic_14_2kg", null, 30), // no data
];

test("counts the cylinders needed in the next 7 days, by type", () => {
  const plan = planStock(households, {}, NOW);
  assert.deepEqual(plan.need, { domestic: 2, commercial: 1, total: 3 });
});

test("without stock set, shortfall is unknown (null), not zero", () => {
  const plan = planStock(households, {}, NOW);
  assert.deepEqual(plan.have, { domestic: null, commercial: null });
  assert.deepEqual(plan.short, { domestic: null, commercial: null });
});

test("shortfall is need minus stock, never below zero", () => {
  const plan = planStock(households, { stockDomestic: 1, stockCommercial: 5 }, NOW);
  assert.deepEqual(plan.short, { domestic: 1, commercial: 0 });
});

test("overdue households count as needed today, and today is the busiest day here", () => {
  const plan = planStock(households, {}, NOW);
  assert.equal(plan.busiestDay.count, 1);
  assert.equal(plan.busiestDay.label, "Wed, 25 Nov");
});

test("a stock of 0 is a real value, not 'not set'", () => {
  const plan = planStock(households, { stockDomestic: 0 }, NOW);
  assert.equal(plan.have.domestic, 0);
  assert.equal(plan.short.domestic, 2);
});