const mongoose = require("mongoose");

const SubscriptionSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,

      required: true,

      index: true,

      unique: true, // 🔒 one active subscription per client
    },

    plan: {
      planId: String, // YOUR plan ID

      name: String,

      price: Number,

      currency: String,

      interval: {
        type: String,

        enum: ["monthly", "yearly"],
      },
    },

    status: {
      type: String,

      enum: [
        "inactive",

        "pending",

        "active",

        "past_due",

        "cancelled",

        "expired",
      ],

      default: "inactive",
    },

    razorpay: {
      customerId: String, // cust_XXXX

      orderId: String, // order_XXXX

      paymentId: String, // pay_XXXX

      verified: {
        type: Boolean,

        default: false,
      },
    },

    currentPeriodStart: Date,

    currentPeriodEnd: Date,

    cancelAtPeriodEnd: {
      type: Boolean,

      default: false,
    },
  },

  { timestamps: true },
);

module.exports = mongoose.model("Subscription", SubscriptionSchema);
