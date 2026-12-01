import express from "express";
import Supplier from "../models/supplier.js";
import Household from "../models/household.js";
import Alert from "../models/alert.js";
import { buildInput, generateBriefing } from "../services/briefing.js";
import { planStock } from "../services/stock.js";

const router = express.Router();

// GET /api/briefing  -> { text, source }
router.get("/", async (req, res) => {
  try {
    const [supplier, households, unreadAlerts] = await Promise.all([
      Supplier.findById(req.supplierId),
      Household.find({ supplier: req.supplierId }),
      Alert.countDocuments({ supplier: req.supplierId, read: false }),
    ]);
    if (!supplier) {
      return res.status(404).json({ message: "Supplier not found" });
    }

    const input = buildInput({ households, settings: supplier.settings, unreadAlerts });

    try {
      const { text, source } = await generateBriefing(String(req.supplierId), input);
      res.json({ text, source });
    } catch (err) {
      // the AI is a separate service, so a failure here is a 502, not our server's fault
      console.error("Briefing AI failed:", err.message);
      res.status(502).json({ message: "Could not write the briefing. Try again." });
    }
  } catch (err) {
    console.error("Briefing error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/briefing/stock  -> the stock plan only (no AI), for the Inventory page
router.get("/stock", async (req, res) => {
  try {
    const [supplier, households] = await Promise.all([
      Supplier.findById(req.supplierId),
      Household.find({ supplier: req.supplierId }),
    ]);
    if (!supplier) {
      return res.status(404).json({ message: "Supplier not found" });
    }

    res.json(planStock(households, supplier.settings));
  } catch (err) {
    console.error("Stock plan error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;