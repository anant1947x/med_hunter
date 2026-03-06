require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const seedAdmin = require("./utils/seedAdmin");

const app = express();

// ─── Middleware ──────────────────────────────
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  process.env.FRONTEND_URL,       // e.g. https://med-hunter.vercel.app
].filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // allow requests with no origin (curl, Postman, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(null, true); // be permissive for now; tighten later if needed
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Routes ─────────────────────────────────
app.use("/api/auth", require("./routes/auth"));
app.use("/api/shop", require("./routes/shop"));
// smart-search MUST come before the generic /api/medicine to avoid interception
app.use("/api/medicine/smart-search", require("./routes/smartSearch"));
app.use("/api/medicine", require("./routes/medicine"));
app.use("/api/admin", require("./routes/admin"));

// Health check
app.get("/", (req, res) => res.json({ status: "MedHunter API is running 🚀" }));

// ─── Global error handler ───────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || "Internal server error" });
});

// ─── Connect DB & Start ─────────────────────
const PORT = process.env.PORT || 8080;

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅  MongoDB connected");
    await seedAdmin();
    app.listen(PORT, () => console.log(`🚀  Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("❌  MongoDB connection error:", err.message);
    process.exit(1);
  });
