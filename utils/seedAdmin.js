const bcrypt = require("bcryptjs");
const User = require("../models/User");

/**
 * Create the default admin account if it doesn't exist.
 * Called once at server startup.
 */
const seedAdmin = async () => {
  try {
    const existing = await User.findOne({ role: "ADMIN" });
    if (existing) return;

    const hashed = await bcrypt.hash("admin123", 10);
    await User.create({
      name: "Admin",
      email: "admin@medhunter.com",
      password: hashed,
      role: "ADMIN",
      isEmailVerified: true
    });
    console.log("✅  Default admin seeded  →  admin@medhunter.com / admin123");
  } catch (err) {
    console.error("Admin seed error:", err.message);
  }
};

module.exports = seedAdmin;
