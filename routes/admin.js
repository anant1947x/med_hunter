const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Shop = require("../models/Shop");
const Inventory = require("../models/Inventory");
const { authenticate, authorize } = require("../middleware/auth");

// All routes in this file require ADMIN role
router.use(authenticate, authorize("ADMIN"));

// ──────────────────────────────────────────────
//  DASHBOARD STATS
// ──────────────────────────────────────────────
router.get("/stats", async (req, res) => {
  try {
    const [totalUsers, totalShops, pendingShops, approvedShops, rejectedShops, totalMedicines] =
      await Promise.all([
        User.countDocuments({ role: "USER" }),
        Shop.countDocuments(),
        Shop.countDocuments({ status: "PENDING" }),
        Shop.countDocuments({ status: "APPROVED" }),
        Shop.countDocuments({ status: "REJECTED" }),
        Inventory.countDocuments()
      ]);

    res.json({ totalUsers, totalShops, pendingShops, approvedShops, rejectedShops, totalMedicines });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  LIST ALL USERS
// ──────────────────────────────────────────────
router.get("/users", async (req, res) => {
  try {
    const { role } = req.query; // ?role=SHOP
    const filter = role ? { role: role.toUpperCase() } : {};
    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  LIST ALL SHOPS  (with owner info)
// ──────────────────────────────────────────────
router.get("/shops", async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status: status.toUpperCase() } : {};
    const shops = await Shop.find(filter).populate("owner", "name email").sort({ createdAt: -1 });
    res.json({ count: shops.length, shops });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  VIEW A SHOP'S FULL INVENTORY
// ──────────────────────────────────────────────
router.get("/shops/:shopId/inventory", async (req, res) => {
  try {
    const inventory = await Inventory.find({ shop: req.params.shopId })
      .populate("medicine", "name normalizedName")
      .sort({ updatedAt: -1 });
    res.json({ count: inventory.length, inventory });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
