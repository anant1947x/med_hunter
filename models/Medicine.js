const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  normalizedName: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  }
});

module.exports = mongoose.model("Medicine", medicineSchema);