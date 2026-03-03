const express = require("express");
const router = express.Router();
const Medicine = require("../models/Medicine");
const Inventory = require("../models/Inventory");
const Shop = require("../models/Shop");
const { authenticate, authorize } = require("../middleware/auth");

// ──────────────────────────────────────────────
//  ADD A MEDICINE (Shop owner — creates medicine + adds to inventory)
// ──────────────────────────────────────────────
router.post("/", authenticate, authorize("SHOP"), async (req, res) => {
  try {
    const { name, quantity } = req.body;
    if (!name)
      return res.status(400).json({ message: "Medicine name is required" });

    const shop = await Shop.findOne({ owner: req.user._id, status: "APPROVED" });
    if (!shop) return res.status(403).json({ message: "No approved shop found for you" });

    const normalizedName = name.trim().toLowerCase();

    // Check if medicine already exists globally
    let medicine = await Medicine.findOne({ normalizedName });
    if (!medicine) {
      medicine = await Medicine.create({ name: name.trim(), normalizedName });
    }

    // Check if already in this shop's inventory
    const existing = await Inventory.findOne({ shop: shop._id, medicine: medicine._id });
    if (existing)
      return res.status(409).json({ message: "Medicine already in your inventory", inventory: existing });

    const inventory = await Inventory.create({
      shop: shop._id,
      medicine: medicine._id,
      quantity: quantity || 0,
      isAvailable: (quantity || 0) > 0
    });

    res.status(201).json({
      message: "Medicine added to your shop inventory",
      medicine,
      inventory
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  LIST MY INVENTORY  (Shop owner)
// ──────────────────────────────────────────────
router.get("/my-inventory", authenticate, authorize("SHOP"), async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    const inventory = await Inventory.find({ shop: shop._id })
      .populate("medicine", "name normalizedName")
      .sort({ updatedAt: -1 });

    res.json({ count: inventory.length, inventory });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  UPDATE STOCK  (Shop owner)
//  PATCH /api/medicine/:inventoryId/stock
//  Body: { quantity: 0, isAvailable: false }
// ──────────────────────────────────────────────
router.patch("/:inventoryId/stock", authenticate, authorize("SHOP"), async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    const inv = await Inventory.findOne({ _id: req.params.inventoryId, shop: shop._id });
    if (!inv) return res.status(404).json({ message: "Inventory item not found" });

    if (req.body.quantity !== undefined) {
      inv.quantity = req.body.quantity;
      inv.isAvailable = req.body.quantity > 0;
    }
    if (req.body.isAvailable !== undefined) {
      inv.isAvailable = req.body.isAvailable;
    }

    await inv.save();
    res.json({ message: "Stock updated", inventory: inv });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  MARK STOCK AS EMPTY  (Shop owner — quick shortcut)
//  PATCH /api/medicine/:inventoryId/out-of-stock
// ──────────────────────────────────────────────
router.patch("/:inventoryId/out-of-stock", authenticate, authorize("SHOP"), async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    const inv = await Inventory.findOne({ _id: req.params.inventoryId, shop: shop._id });
    if (!inv) return res.status(404).json({ message: "Inventory item not found" });

    inv.quantity = 0;
    inv.isAvailable = false;
    await inv.save();

    res.json({ message: "Medicine marked as out of stock", inventory: inv });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  REMOVE MEDICINE FROM INVENTORY  (Shop owner)
// ──────────────────────────────────────────────
router.delete("/:inventoryId", authenticate, authorize("SHOP"), async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    const inv = await Inventory.findOneAndDelete({ _id: req.params.inventoryId, shop: shop._id });
    if (!inv) return res.status(404).json({ message: "Inventory item not found" });

    res.json({ message: "Medicine removed from inventory" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  SEARCH MEDICINES ACROSS ALL APPROVED SHOPS  (Public / User)
//  GET /api/medicine/search?name=paracetamol&lng=77.5&lat=28.6
// ──────────────────────────────────────────────
router.get("/search", async (req, res) => {
  try {
    const { name, lng, lat, maxDistance = 5000 } = req.query;
    if (!name)
      return res.status(400).json({ message: "name query param required" });

    // Find matching medicines
    const medicines = await Medicine.find({
      normalizedName: { $regex: name.toLowerCase(), $options: "i" }
    });
    const medicineIds = medicines.map((m) => m._id);

    // Build shop filter — only approved shops
    let shopFilter = { status: "APPROVED" };
    if (lng && lat) {
      shopFilter.location = {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseInt(maxDistance)
        }
      };
    }
    const approvedShops = await Shop.find(shopFilter).select("_id");
    const shopIds = approvedShops.map((s) => s._id);

    const results = await Inventory.find({
      medicine: { $in: medicineIds },
      shop: { $in: shopIds },
      isAvailable: true
    })
      .populate("medicine", "name")
      .populate({
        path: "shop",
        select: "shopName shopPhoto location",
        populate: { path: "owner", select: "name" }
      });

    res.json({ count: results.length, results });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
