const multer = require("multer");
const cloudinary = require("../config/cloudinary");

// Store files in memory (buffer) so we can pipe them to Cloudinary
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPEG, PNG, WebP images and PDF files are allowed"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
});

/**
 * Upload a single buffer to Cloudinary and return the secure URL.
 * Converts the buffer to a base64 data URI and uses the simpler
 * `cloudinary.uploader.upload()` method (more reliable than upload_stream).
 */
const uploadToCloudinary = async (fileBuffer, folder = "med_hunter") => {
  // Convert buffer to base64 data URI
  const base64 = fileBuffer.toString("base64");
  const dataUri = `data:application/octet-stream;base64,${base64}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder,
    resource_type: "auto",
  });
  return result.secure_url;
};

module.exports = { upload, uploadToCloudinary };
