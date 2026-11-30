
import express from "express";
import Supplier from "../models/supplier.js";

const router = express.Router();

const PHONE_FORMAT = /^\+?[0-9\s-]{7,20}$/;

// GET /api/settings -> returns the supplier's settings
router.get("/", async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.supplierId);

    if (!supplier) {
      return res.status(404).json({ message: "Supplier not found" });
    }

    res.json(supplier.settings);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// PUT /api/settings -> changes only the fields that are sent
router.put("/", async (req, res) => {
  try {
    const {
      alertLeadDays,
      vehicleCapacity,
      depot,
      phone,
      stockDomestic,
      stockCommercial,
    } = req.body ?? {};

    const updates = {};

    if (alertLeadDays !== undefined) {
      updates["settings.alertLeadDays"] = alertLeadDays;
    }

    if (vehicleCapacity !== undefined) {
      updates["settings.vehicleCapacity"] = vehicleCapacity;
    }

    if (depot !== undefined) {
      // the depot needs both numbers, or the route can't start
      if (typeof depot?.lat !== "number" || typeof depot?.lng !== "number") {
        return res.status(400).json({
          message: "Depot needs lat and lng as numbers",
        });
      }

      updates["settings.depot"] = {
        lat: depot.lat,
        lng: depot.lng,
      };
    }

    // Validate and update stock values
    for (const [field, value] of [
      ["stockDomestic", stockDomestic],
      ["stockCommercial", stockCommercial],
    ]) {
      if (value === undefined) continue;

      if (!Number.isInteger(value) || value < 0) {
        return res.status(400).json({
          message: "Stock must be a whole number, 0 or more",
        });
      }

      updates[`settings.${field}`] = value;
    }

    if (phone !== undefined) {
      // an empty string clears the number
      if (
        typeof phone !== "string" ||
        (phone.trim() !== "" && !PHONE_FORMAT.test(phone.trim()))
      ) {
        return res.status(400).json({
          message: "Enter a valid phone number",
        });
      }

      updates["settings.phone"] = phone.trim();
    }

    const supplier = await Supplier.findByIdAndUpdate(
      req.supplierId,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    if (!supplier) {
      return res.status(404).json({ message: "Supplier not found" });
    }

    res.json(supplier.settings);
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }

    res.status(500).json({ message: "Server error" });
  }
});

export default router;
