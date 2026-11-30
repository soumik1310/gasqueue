import mongoose from "mongoose";

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },

    // the supplier's own settings
    settings: {
      // both the alert window AND the customer's "request refill" window
      alertLeadDays: { type: Number, default: 5, min: 0 },
      vehicleCapacity: { type: Number, default: 40, min: 1 }, // cylinders per trip
      depot: {
        lat: { type: Number, min: -90, max: 90 },
        lng: { type: Number, min: -180, max: 180 },
      }, // starts empty until the supplier sets it
      phone: { type: String, trim: true }, // NEW: customer care number shown to customers
            stockDomestic: { type: Number, min: 0 }, // cylinders in stock (empty until set)
      stockCommercial: { type: Number, min: 0 },
    },
  },
  { timestamps: true }
);

export default mongoose.model("Supplier", supplierSchema);