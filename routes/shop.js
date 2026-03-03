const express = require("express");
const router = express.Router();
const Shop = require("../models/Shop");
const { authenticate, authorize } = require("../middleware/auth");

// ──────────────────────────────────────────────
//  GET ALL SHOPS  (Admin only)
// ──────────────────────────────────────────────
router.get("/", authenticate, authorize("ADMIN"), async (req, res) => {
  try {
    const { status } = req.query; // ?status=PENDING
    const filter = status ? { status: status.toUpperCase() } : {};
    const shops = await Shop.find(filter).populate("owner", "name email");
    res.json({ count: shops.length, shops });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  GET SINGLE SHOP
// ──────────────────────────────────────────────
router.get("/:id", authenticate, async (req, res) => {
  try {
    const shop = await Shop.findById(req.params.id).populate("owner", "name email");
    if (!shop) return res.status(404).json({ message: "Shop not found" });
    res.json({ shop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  APPROVE SHOP  (Admin only)
// ──────────────────────────────────────────────
router.patch("/:id/approve", authenticate, authorize("ADMIN"), async (req, res) => {
  try {
    const shop = await Shop.findById(req.params.id);
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    shop.status = "APPROVED";
    await shop.save();

    res.json({ message: "Shop approved successfully", shop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  REJECT SHOP  (Admin only)
// ──────────────────────────────────────────────
router.patch("/:id/reject", authenticate, authorize("ADMIN"), async (req, res) => {
  try {
    const shop = await Shop.findById(req.params.id);
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    shop.status = "REJECTED";
    await shop.save();

    res.json({ message: "Shop rejected", shop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  PAUSE (REJECT) SHOP  — same as reject, admin can "pause" an approved shop
// ──────────────────────────────────────────────
router.patch("/:id/pause", authenticate, authorize("ADMIN"), async (req, res) => {
  try {
    const shop = await Shop.findById(req.params.id);
    if (!shop) return res.status(404).json({ message: "Shop not found" });

    shop.status = "REJECTED";
    await shop.save();

    res.json({ message: "Shop paused (rejected) by admin", shop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  SEARCH NEARBY SHOPS  (User — public for approved shops)
//  ?lng=77.5&lat=28.6&maxDistance=5000  (metres, default 5 km)
// ──────────────────────────────────────────────
router.get("/nearby/search", async (req, res) => {
  try {
    const { lng, lat, maxDistance = 5000 } = req.query;
    if (!lng || !lat)
      return res.status(400).json({ message: "lng and lat query params required" });

    const shops = await Shop.find({
      status: "APPROVED",
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseInt(maxDistance)
        }
      }
    }).populate("owner", "name email");

    res.json({ count: shops.length, shops });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
