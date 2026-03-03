const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Shop = require("../models/Shop");
const generateToken = require("../utils/generateToken");
const { authenticate } = require("../middleware/auth");
const { upload, uploadToCloudinary } = require("../middleware/upload");

// ──────────────────────────────────────────────
//  USER SIGNUP  (role = USER)
// ──────────────────────────────────────────────
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password)
      return res.status(400).json({ message: "name, email & password are required" });

    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashed,
      role: "USER"
    });

    const token = generateToken(user);
    res.status(201).json({
      message: "User registered successfully",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  USER / SHOP-OWNER / ADMIN LOGIN
// ──────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: "email & password required" });

    const user = await User.findOne({ email });
    if (!user || !user.password)
      return res.status(401).json({ message: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    // If the user is a SHOP owner, check shop approval status
    if (user.role === "SHOP") {
      const shop = await Shop.findOne({ owner: user._id });
      if (!shop) {
        return res.status(403).json({
          message: "Shop profile not found. Please complete shop registration first."
        });
      }
      if (shop.status === "PENDING") {
        return res.status(403).json({
          message: "Your shop is pending admin approval. Please wait."
        });
      }
      if (shop.status === "REJECTED") {
        return res.status(403).json({
          message: "Your shop registration was rejected. Contact support."
        });
      }
    }

    const token = generateToken(user);
    res.json({
      message: "Login successful",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  GOOGLE LOGIN / SIGNUP  (role = USER)
// ──────────────────────────────────────────────
router.post("/google", async (req, res) => {
  try {
    const { googleId, name, email } = req.body;
    if (!googleId || !email)
      return res.status(400).json({ message: "googleId & email required" });

    let user = await User.findOne({ googleId });

    if (!user) {
      // Also check if email already exists with password-based account
      user = await User.findOne({ email });
      if (user) {
        // Link Google ID to existing account
        user.googleId = googleId;
        await user.save();
      } else {
        user = await User.create({
          name: name || email.split("@")[0],
          email,
          googleId,
          role: "USER"
        });
      }
    }

    const token = generateToken(user);
    res.json({
      message: "Google login successful",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  SHOP OWNER SIGNUP — STEP 1  (create account)
// ──────────────────────────────────────────────
router.post("/shop/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: "name, email & password required" });

    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashed,
      role: "SHOP"
    });

    const token = generateToken(user);
    res.status(201).json({
      message: "Shop owner account created. Now complete shop registration.",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ──────────────────────────────────────────────
//  SHOP OWNER SIGNUP — STEP 2  (fill shop details + upload docs)
//  Requires token from Step 1
//  Fields: shopName, gstNumber, pharmacyLicenseNumber, longitude, latitude
//  Files : pharmacyLicenseDocument, shopPhoto
// ──────────────────────────────────────────────
router.post(
  "/shop/register",
  authenticate,
  upload.fields([
    { name: "pharmacyLicenseDocument", maxCount: 1 },
    { name: "shopPhoto", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      if (req.user.role !== "SHOP")
        return res.status(403).json({ message: "Only SHOP accounts can register a shop" });

      const existing = await Shop.findOne({ owner: req.user._id });
      if (existing)
        return res.status(409).json({ message: "Shop already registered", shop: existing });

      const { shopName, gstNumber, pharmacyLicenseNumber, longitude, latitude } = req.body;
      if (!shopName || !gstNumber || !pharmacyLicenseNumber || !longitude || !latitude)
        return res.status(400).json({
          message: "shopName, gstNumber, pharmacyLicenseNumber, longitude, latitude are required"
        });

      if (!req.files?.pharmacyLicenseDocument || !req.files?.shopPhoto)
        return res.status(400).json({
          message: "pharmacyLicenseDocument and shopPhoto files are required"
        });

      // Upload files to Cloudinary
      let licenseUrl, shopPhotoUrl;
      try {
        licenseUrl = await uploadToCloudinary(
          req.files.pharmacyLicenseDocument[0].buffer,
          "med_hunter/licenses"
        );
      } catch (cloudErr) {
        console.error("Cloudinary license upload error:", cloudErr.message);
        return res.status(502).json({
          message: "Failed to upload license document. Check Cloudinary credentials.",
          error: cloudErr.message
        });
      }
      try {
        shopPhotoUrl = await uploadToCloudinary(
          req.files.shopPhoto[0].buffer,
          "med_hunter/shops"
        );
      } catch (cloudErr) {
        console.error("Cloudinary shop photo upload error:", cloudErr.message);
        return res.status(502).json({
          message: "Failed to upload shop photo. Check Cloudinary credentials.",
          error: cloudErr.message
        });
      }

      const shop = await Shop.create({
        owner: req.user._id,
        shopName,
        gstNumber,
        pharmacyLicenseNumber,
        pharmacyLicenseDocument: licenseUrl,
        shopPhoto: shopPhotoUrl,
        location: {
          type: "Point",
          coordinates: [parseFloat(longitude), parseFloat(latitude)]
        },
        status: "PENDING"
      });

      res.status(201).json({
        message: "Shop registered! Awaiting admin approval.",
        shop
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// ──────────────────────────────────────────────
//  GET CURRENT USER PROFILE
// ──────────────────────────────────────────────
router.get("/me", authenticate, async (req, res) => {
  try {
    const data = { user: req.user };

    // If shop owner, also return shop details
    if (req.user.role === "SHOP") {
      const shop = await Shop.findOne({ owner: req.user._id });
      data.shop = shop || null;
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
