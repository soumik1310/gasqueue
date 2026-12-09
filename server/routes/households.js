import express from "express";
import mongoose from "mongoose";
import Household from "../models/household.js";
import Supplier from "../models/supplier.js";
import { predictRunout } from "../services/prediction.js";
import { sendRefillEmail } from "../services/email.js";

const router = express.Router();

const EDITABLE = ["name", "area", "email", "people", "cylinderType", "location", "expectedCycleDays", "alertLeadDays"];

// calendar date in India (IST = UTC+5:30), as "YYYY-MM-DD"
const istDay = (d) => new Date(new Date(d).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
const todayIST = () => istDay(Date.now());
const refilledToday = (h) => h.refills.some((r) => istDay(r.date) === todayIST());

const own = (req) => ({ _id: req.params.id, supplier: req.supplierId });
const notFound = (res) => res.status(404).json({ message: "Household not found" });

// plannedToday   = marked for today's delivery, refill not recorded yet
// deliveredToday = marked for today's delivery AND the refill is recorded
// (a plan made on an earlier day has expired, so it counts as neither)
const withPrediction = (h) => {
  const planned = h.deliveryPlannedFor === todayIST();
  const done = refilledToday(h);
  return {
    ...h.toObject(),
    prediction: predictRunout(h),
    plannedToday: planned && !done,
    deliveredToday: planned && done,
  };
};

// a bad id is rejected before any route runs
router.param("id", (req, res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : res.status(400).json({ message: "Invalid household id" })
);

// GET /api/households  -> everyone, most urgent first
router.get("/", async (req, res) => {
  const households = await Household.find({ supplier: req.supplierId });
  const days = (h) => h.prediction.daysLeft ?? Number.MAX_SAFE_INTEGER;
  res.json(households.map(withPrediction).sort((a, b) => days(a) - days(b)));
});

// GET /api/households/summary  (must stay above /:id routes)
router.get("/summary", async (req, res) => {
  const households = await Household.find({ supplier: req.supplierId });
  const c = { Overdue: 0, Urgent: 0, "Due Soon": 0, Safe: 0, "No data": 0 };
  households.forEach((h) => c[predictRunout(h).status]++);

  res.json({
    total: households.length,
    overdue: c.Overdue,
    urgent: c.Urgent,
    dueSoon: c["Due Soon"],
    safe: c.Safe,
    noData: c["No data"],
    actionNeeded: c.Overdue + c.Urgent + c["Due Soon"],
  });
});

// POST /api/households  (past refill dates are optional, e.g. ["2026-08-18", "2026-10-01"])
router.post("/", async (req, res) => {
  const data = Object.fromEntries(EDITABLE.filter((k) => req.body[k] !== undefined).map((k) => [k, req.body[k]]));
  const refills = Array.isArray(req.body.refills) ? req.body.refills.map((date) => ({ date })) : [];

  const household = await Household.create({ ...data, refills, supplier: req.supplierId });
  res.status(201).json(household);
});

// DELETE /api/households/:id
router.delete("/:id", async (req, res) => {
  const household = await Household.findOneAndDelete(own(req));
  if (!household) return notFound(res);
  res.json({ message: "Household deleted" });
});

// POST /api/households/:id/plan-refill
// Step 1: the order is confirmed and the cylinder goes out today. This puts the house on today's
// route. Nothing is added to the refill history yet, so the prediction is not touched.
router.post("/:id/plan-refill", async (req, res) => {
  const household = await Household.findOne(own(req));
  if (!household) return notFound(res);
  if (refilledToday(household)) {
    return res.status(409).json({ message: "This household is already refilled today" });
  }

  household.deliveryPlannedFor = todayIST();
  await household.save();
  res.json(withPrediction(household));
});

// DELETE /api/households/:id/plan-refill  -> delivery fell through, back in the queue
router.delete("/:id/plan-refill", async (req, res) => {
  const household = await Household.findOneAndUpdate(
    own(req),
    { $unset: { deliveryPlannedFor: "" } },
    { returnDocument: "after" }
  );
  if (!household) return notFound(res);
  res.json(withPrediction(household));
});

// POST /api/households/:id/refills
// Step 2: the cylinder was delivered. Saves today's refill (this is what the prediction learns from),
// starts a new alert cycle, takes one cylinder off the stock and emails the customer.
router.post("/:id/refills", async (req, res) => {
  const household = await Household.findOne(own(req));
  if (!household) return notFound(res);
  if (refilledToday(household)) {
    return res.status(409).json({ message: "A refill is already logged for today" });
  }

  const date = new Date();
  household.refills.push({ date });
  household.alertedForCycle = false; // a new cycle starts, so alerts can fire again
  await household.save();

  // one cylinder leaves the stock (only matches while stock is above 0, so it never goes negative)
  const stock = household.cylinderType === "commercial_19kg" ? "settings.stockCommercial" : "settings.stockDomestic";
  await Supplier.updateOne({ _id: req.supplierId, [stock]: { $gt: 0 } }, { $inc: { [stock]: -1 } }).catch((err) =>
    console.error("Stock update failed:", err.message)
  );

  // tell the customer if we have their email (runs in the background, never blocks the refill)
  if (household.email) {
    Supplier.findById(req.supplierId)
      .select("name settings.phone")
      .then((supplier) =>
        sendRefillEmail({ household, supplier, date, nextRunout: predictRunout(household).runoutDate })
      )
      .catch((err) => console.error("Refill email failed:", err.message));
  }

  res.status(201).json(household);
});

// every error thrown above ends up here (Express 5 forwards async errors automatically)
router.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ message: "A household with this name already exists" });
  if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
  console.error("Households error:", err.message);
  res.status(500).json({ message: "Server error" });
});

export default router;