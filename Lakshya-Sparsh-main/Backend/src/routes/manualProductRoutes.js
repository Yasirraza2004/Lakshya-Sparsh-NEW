import express from "express";
import mongoose from "mongoose";
import ManualProduct from "../models/manualProduct.models.js";
import { normalizeManualProduct } from "../services/manualProductValidation.js";
import { requireAuth, authorizeRole } from "../middleware/authorizeRole.js";

const router = express.Router();
router.use(requireAuth, authorizeRole("user"));
router.get("/", async (req, res, next) => {
  try {
    const products = await ManualProduct.find({ client: req.user._id }).sort({ createdAt: -1 }).limit(500).lean();
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, products });
  } catch (error) { return next(error); }
});
router.post("/", async (req, res, next) => {
  try {
    let data;
    try { data = normalizeManualProduct(req.body); } catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    const product = await ManualProduct.create({ ...data, client: req.user._id });
    return res.status(201).json({ success: true, product, message: "Manual product saved. No transaction was executed." });
  } catch (error) { return next(error); }
});
router.put("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Product not found." });
  try {
    let data;
    try { data = normalizeManualProduct(req.body); } catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    const product = await ManualProduct.findOneAndUpdate({ _id: req.params.id, client: req.user._id }, { $set: data }, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });
    return res.json({ success: true, product, message: "Manual product updated." });
  } catch (error) { return next(error); }
});
router.delete("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Product not found." });
  try {
    const removed = await ManualProduct.findOneAndDelete({ _id: req.params.id, client: req.user._id });
    if (!removed) return res.status(404).json({ success: false, message: "Product not found." });
    return res.json({ success: true, message: "Manual product removed." });
  } catch (error) { return next(error); }
});
export default router;
