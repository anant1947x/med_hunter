const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET
});

// Quick sanity check at startup
if (!process.env.CLOUD_NAME || !process.env.CLOUD_API_KEY || !process.env.CLOUD_API_SECRET) {
  console.warn("⚠️  Cloudinary credentials missing in .env");
} else if (process.env.CLOUD_API_SECRET.length < 27) {
  console.warn(
    `⚠️  CLOUD_API_SECRET looks too short (${process.env.CLOUD_API_SECRET.length} chars, expected 27). ` +
    "Uploads may fail with 'Invalid Signature'. Double-check your Cloudinary dashboard."
  );
}

module.exports = cloudinary;