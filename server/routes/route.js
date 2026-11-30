import express from "express";
import mongoose from "mongoose";
import Supplier from "../models/supplier.js";
import Household from "../models/household.js";
import { predictRunout } from "../services/prediction.js";
import { routeDistance } from "../services/routing.js";
import { osrmTrip } from "../services/osrm.js";

const router = express.Router();

const MAX_STOPS = 30;
const round2 = (n) => Math.round(n * 100) / 100;

// POST /api/route/plan   body: { ids: ["householdId", ...] }
// Plans the best drive for the households the distributor picked, and only those.
router.post("/plan", async (req, res) => {
  try {
    const rawIds = req.body?.ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return res.status(400).json({ message: "Pick at least one household" });
    }
    const ids = [...new Set(rawIds.map(String))];
    if (ids.length > MAX_STOPS) {
      return res.status(400).json({ message: `Pick at most ${MAX_STOPS} households` });
    }
    if (!ids.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: "Invalid household id" });
    }

    // 1. The depot is where the route starts and ends
    const supplier = await Supplier.findById(req.supplierId);
    const d = supplier?.settings?.depot;
    if (!d || d.lat == null || d.lng == null) {
      return res.status(400).json({ message: "Set your depot location in Settings first" });
    }
    const depot = { lat: d.lat, lng: d.lng };

    // 2. Only the picked households that belong to this distributor, most urgent first
    const households = await Household.find({ _id: { $in: ids }, supplier: req.supplierId });
    if (households.length === 0) {
      return res.status(400).json({ message: "None of the picked households were found" });
    }

    const stops = households
      .map((h) => ({ h, p: predictRunout(h) }))
      .sort((a, b) => (a.p.daysLeft ?? 9999) - (b.p.daysLeft ?? 9999))
      .map(({ h, p }) => ({
        id: String(h._id),
        name: h.name,
        area: h.area,
        lat: h.location.lat,
        lng: h.location.lng,
        status: p.status,
        daysLeft: p.daysLeft,
        runoutDate: p.runoutDate,
        cylinderType: h.cylinderType,
        people: h.people,
      }));

    // 3. "Before" = visiting in urgency order (straight-line distance)
    const before = routeDistance(depot, stops);

    // 4. Ask OSRM for the best visiting order
    const trip = await osrmTrip(depot, stops);
    const after = routeDistance(depot, trip.order);

    res.json({
      depot,
      stops: trip.order.map((s, i) => ({ ...s, sequence: i + 1 })),
      distanceBeforeKm: round2(before),
      distanceAfterKm: round2(after),
      savedKm: round2(Math.max(0, before - after)),
      roadDistanceKm: trip.roadDistanceKm,
      roadDurationMin: trip.roadDurationMin,
    });
  } catch (err) {
    console.error("Route error:", err.message);
    if (err.message.startsWith("OSRM") || err.name === "TimeoutError") {
      return res
        .status(502)
        .json({ message: "Route service is unavailable. Try again shortly." });
    }
    res.status(500).json({ message: "Server error" });
  }
});

export default router;