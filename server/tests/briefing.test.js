import test from "node:test";
import assert from "node:assert/strict";
import { buildInput, generateBriefing } from "../services/briefing.js";

const DAY = 86400000;
const NOW = new Date("2026-11-25T04:00:00Z"); // Wed 25 Nov 2026, morning in India

// a household whose last refill was `ago` days ago, with a known cycle length
const house = (name, area, type, ago, cycle) => ({
  name,
  area,
  cylinderType: type,
  expectedCycleDays: cycle,
  refills: [{ date: new Date(NOW.getTime() - ago * DAY) }],
});

const households = [
  house("Sharma", "Vaishali", "domestic_14kg", 35, 30), // 5 days overdue
  house("Gupta", "Malviya", "commercial_19kg", 5, 30), // safe
];

// stands in for Groq, and counts how many times it was called
const fakeGroq = (reply) => {
  const state = { calls: 0 };
  globalThis.fetch = async () => {
    state.calls++;
    return typeof reply === "string"
      ? { ok: true, json: async () => ({ choices: [{ message: { content: reply } }] }) }
      : reply;
  };
  return state;
};

test("buildInput gives the AI one compact row per household, plus stock", () => {
  const input = buildInput({ households, settings: { stockDomestic: 3 }, unreadAlerts: 2, now: NOW });
  assert.equal(input.households.length, 2);
  assert.deepEqual(input.households[0], {
    name: "Sharma",
    area: "Vaishali",
    type: "domestic",
    status: "Overdue",
    daysLeft: -5,
  });
  assert.equal(input.households[1].type, "commercial");
  assert.equal(input.households[1].status, "Safe");
  assert.deepEqual(input.stock, { domestic: 3, commercial: null });
  assert.equal(input.unreadAlerts, 2);
});

test("generateBriefing calls the AI once per set of data, then reuses the text", async () => {
  process.env.GROQ_API_KEY = "test-key";
  const realFetch = globalThis.fetch;
  const groq = fakeGroq("Good morning! **One** household is overdue.");
  try {
    const input = buildInput({ households, settings: {}, now: NOW });
    const first = await generateBriefing("supplier-1", input);
    const again = await generateBriefing("supplier-1", input);
    assert.equal(groq.calls, 1);
    assert.equal(first.text, "Good morning! One household is overdue."); // markdown stripped
    assert.equal(first.source, "ai");
    assert.equal(again.text, first.text);

    await generateBriefing("supplier-1", { ...input, unreadAlerts: 9 }); // data changed
    assert.equal(groq.calls, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("generateBriefing throws when the AI fails or returns nothing", async () => {
  process.env.GROQ_API_KEY = "test-key";
  const realFetch = globalThis.fetch;
  const input = buildInput({ households, settings: {}, now: NOW });
  try {
    fakeGroq("");
    await assert.rejects(generateBriefing("supplier-2", input), /unusable/);

    fakeGroq({ ok: false, status: 500, text: async () => "boom" });
    await assert.rejects(generateBriefing("supplier-3", input), /Groq error 500/);

    delete process.env.GROQ_API_KEY;
    await assert.rejects(generateBriefing("supplier-4", input), /GROQ_API_KEY/);
  } finally {
    globalThis.fetch = realFetch;
  }
});