const mongoose = require("mongoose");

const shopSchema = new mongoose.Schema(
{
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  shopName: {
    type: String,
    required: true,
    trim: true
  },

  gstNumber: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    match: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]{3}$/ // GST format validation
  },

  pharmacyLicenseNumber: {
    type: String,
    required: true
  },

  // Cloudinary will return a URL → we store it here
  pharmacyLicenseDocument: {
    type: String,
    required: true
  },

  shopPhoto: {
    type: String,
    required: true
  },

  location: {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point"
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },

  status: {
    type: String,
    enum: ["PENDING", "APPROVED", "REJECTED"],
    default: "PENDING"
  }

},
{ timestamps: true }
);

shopSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Shop", shopSchema);