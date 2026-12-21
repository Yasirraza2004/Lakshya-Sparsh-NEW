import mongoose from "mongoose";

// Client-entered portfolio notes. They are not verified securities holdings,
// transaction instructions, or part of the FinnSys portfolio valuation.
const schema = new mongoose.Schema({
  client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  category: { type: String, required: true, enum: ["Mutual Fund", "Stock", "NPS", "Fixed Deposit", "Recurring Deposit", "Bond", "Gold / Metal", "Other"] },
  assetType: { type: String, enum: ["", "Debt", "Equity", "Hybrid", "Gold", "Other"], default: "" },
  productName: { type: String, required: true, trim: true, maxlength: 160 },
  institution: { type: String, trim: true, maxlength: 120, default: "" },
  distributor: { type: String, trim: true, maxlength: 120, default: "" },
  folioNumber: { type: String, trim: true, maxlength: 80, default: "" },
  purchaseDate: { type: Date, required: true },
  maturityDate: { type: Date, default: null },
  investedAmount: { type: Number, required: true, min: 0.01, max: 1e12 },
  quantity: { type: Number, min: 0, default: null },
  unitPrice: { type: Number, min: 0, default: null },
  interestRate: { type: Number, min: 0, max: 100, default: null },
  compounding: { type: String, enum: ["None", "Monthly", "Quarterly", "Half-yearly", "Yearly"], default: "None" },
  notes: { type: String, trim: true, maxlength: 500, default: "" },
  source: { type: String, enum: ["client-entered"], default: "client-entered", immutable: true },
}, { timestamps: true });

schema.index({ client: 1, createdAt: -1 });
export default mongoose.models.ManualProduct || mongoose.model("ManualProduct", schema);
