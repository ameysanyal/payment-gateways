const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      index: true,
    },

    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      required: true,
    },

    stripeCustomerId: {
      type: String,
      index: true,
    },

    stripeSubscriptionId: {
      type: String,
      index: true,
    },

    status: {
      type: String,
      enum: [
        "incomplete",
        "trialing",
        "active",
        "past_due",
        "canceled",
        "unpaid",
        "paused",
      ],
      default: "incomplete",
    },

    currentPeriodStart: Date,
    currentPeriodEnd: Date,

    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },

    trialEndsAt: Date,

    latestInvoiceId: String,

    metadata: {
      type: Object,
      default: {},
    },
  },
  { timestamps: true }
);


module.exports = mongoose.model("Subscription", subscriptionSchema);