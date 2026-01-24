const mongoose = require("mongoose");

const planSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true,
    },
    limits: {
      storage: { type: Number, required: true, min: 0 },
      message:{type:Number, required:true, min:0},
    },
    interval: {
      type: String,
      enum: ["day", "week", "month", "year"],
      default: "month",
    },
    interval_count: {
      type: Number,
      default: 1,
      min: 1,
    },
    stripePriceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    stripeProductId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountedPrice: {
      type: Number,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// ✅ compound uniqueness
//For each clientId, the title must be unique.
planSchema.index({ clientId: 1, title: 1 }, { unique: true });

module.exports = mongoose.model("Plan", planSchema);