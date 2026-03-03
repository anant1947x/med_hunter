const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema(
{
  shop: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Shop",
    required: true
  },
  medicine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medicine",
    required: true
  },
  quantity: {
    type: Number,
    default: 0
  },
  isAvailable: {
    type: Boolean,
    default: true
  }
},
{ timestamps: true }
);

// Prevent duplicate medicine per shop
inventorySchema.index({ shop: 1, medicine: 1 }, { unique: true });

module.exports = mongoose.model("Inventory", inventorySchema);