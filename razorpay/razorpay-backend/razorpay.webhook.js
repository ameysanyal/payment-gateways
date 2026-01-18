const crypto = require("crypto");
const SubscriptionModel = require("../models/Subscription.model");

/* -------------------------------------------------------
 * 1️⃣ Verify Razorpay Webhook Signature (RAW BODY)
 * ----------------------------------------------------- */
function verifyWebhookSignature(req) {
  const signature = req.headers["x-razorpay-signature"];
  if (!signature) return false;

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(req.body) // ✅ RAW BUFFER ONLY
    .digest("hex");

  return signature === expectedSignature;
}

/* -------------------------------------------------------
 * 2️⃣ Razorpay Webhook Handler
 * ----------------------------------------------------- */
const razorpayWebhookHandler = async (req, res) => {
  try {
    // 1️⃣ Verify signature FIRST
    if (!verifyWebhookSignature(req)) {
      console.error("❌ Invalid Razorpay webhook signature");
      return res.status(400).send("Invalid signature");
    }

    // 2️⃣ Parse JSON AFTER verification
    const event = JSON.parse(req.body.toString());

    console.log("🔔 Razorpay Webhook Event:", event.event);

    const payload = event.payload;

    /* =====================================================
     * ✅ PAYMENT CAPTURED
     * =================================================== */
    if (event.event === "payment.captured") {
      const payment = payload.payment.entity;

      await SubscriptionModel.updateOne(
        {
          "razorpay.orderId": payment.order_id,
          status: { $ne: "active" }, // idempotency
        },
        {
          $set: {
            status: "active",
            "razorpay.paymentId": payment.id,
            currentPeriodStart: new Date(),
            currentPeriodEnd: addMonths(new Date(), 1),
          },
        }
      );

      console.log("✅ Subscription activated:", payment.order_id);
    }

    /* =====================================================
     * ❌ PAYMENT FAILED
     * =================================================== */
    if (event.event === "payment.failed") {
      const payment = payload.payment.entity;

      await SubscriptionModel.updateOne(
        { "razorpay.orderId": payment.order_id },
        { $set: { status: "past_due" } }
      );

      console.log("⚠️ Payment failed:", payment.order_id);
    }

    /* =====================================================
     * ℹ️ ORDER PAID (OPTIONAL)
     * =================================================== */
    if (event.event === "order.paid") {
      const order = payload.order.entity;
      console.log("ℹ️ Order paid:", order.id);
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error("❌ Razorpay Webhook Error:", err);
    return res.status(500).send("Webhook error");
  }
};

/* -------------------------------------------------------
 * 3️⃣ Utility: Add Months Safely
 * ----------------------------------------------------- */
function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

module.exports = {
  razorpayWebhookHandler,
};
