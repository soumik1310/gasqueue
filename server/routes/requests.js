import express from "express";
import mongoose from "mongoose";
import Request from "../models/request.js";

const router = express.Router();

const STATUSES = ["requested", "scheduled", "out_for_delivery", "delivered", "cancelled"];

// today's calendar date in India (IST = UTC+5:30), as "YYYY-MM-DD"
const todayIST = () =>
  new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

const checkId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid request id" });
  }
  next();
};

// GET /api/requests?status=requested  -> this distributor's requests, newest first
router.get("/", async (req, res) => {
  try {
    const filter = { supplier: req.supplierId };

    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(", ")}` });
      }
      filter.status = req.query.status;
    }

    const requests = await Request.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("household", "name area");
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// PATCH /api/requests/:id/schedule  body: { "date": "2026-11-05" }
router.patch("/:id/schedule", checkId, async (req, res) => {
  try {
    const date = req.body?.date;

    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: "Date must look like 2026-11-05" });
    }
    const scheduledFor = new Date(`${date}T00:00:00Z`);
    if (isNaN(scheduledFor)) {
      return res.status(400).json({ message: "Invalid date" });
    }
    if (date < todayIST()) {
      return res.status(400).json({ message: "Pick today or a later date" });
    }

    // only a request that hasn't gone out yet can be (re)scheduled
    const request = await Request.findOneAndUpdate(
      {
        _id: req.params.id,
        supplier: req.supplierId,
        status: { $in: ["requested", "scheduled"] },
      },
      { status: "scheduled", scheduledFor },
      { returnDocument: "after" }
    ).populate("household", "name area");

    if (!request) {
      return res.status(404).json({ message: "No schedulable request found" });
    }
    res.json(request);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// PATCH /api/requests/:id/cancel
router.patch("/:id/cancel", checkId, async (req, res) => {
  try {
    const request = await Request.findOneAndUpdate(
      {
        _id: req.params.id,
        supplier: req.supplierId,
        status: { $in: ["requested", "scheduled", "out_for_delivery"] },
      },
      { status: "cancelled" },
      { returnDocument: "after" }
    ).populate("household", "name area");

    if (!request) {
      return res.status(404).json({ message: "No open request found" });
    }
    res.json(request);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;