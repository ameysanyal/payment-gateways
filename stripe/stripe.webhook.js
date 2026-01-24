//Stripe does NOT guarantee event order
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const SubscriptionModel = require("../models/subscription.model");

/**
 * Calculates start and end dates for a billing period.
 * @param {number} anchor - Unix timestamp (in seconds) representing the start.
 * @param {string} interval - Unit of time ("month" or "year").
 * @param {number} count - Number of units per cycle (e.g., 3 for quarterly).
 */
function computePeriods(anchor, interval = "month", count = 1) {
  // If no start timestamp is provided, return an empty object to prevent errors
  if (!anchor) return {};

  // Convert Stripe's Unix timestamp (seconds) to a JavaScript Date (milliseconds)
  const start = new Date(anchor * 1000);

  // Create a copy of the start date to manipulate into the end date
  const end = new Date(start);

  // If monthly, increment the month by the specified count (Stripe handles overflow, e.g., Jan 31 -> Feb 28)
  if (interval === "month") end.setMonth(end.getMonth() + count);

  // If yearly, increment the year by the specified count
  if (interval === "year") end.setFullYear(end.getFullYear() + count);

  // Return both Date objects for database storage
  return {
    currentPeriodStart: start,
    currentPeriodEnd: end,
  };
}

/**
 * Stripe Webhook Handler
 * IMPORTANT:
 * - express.raw({ type: 'application/json' }) MUST be used for this route
 */
const stripeWebhookHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];
  let event;

  /**
   * 1️⃣ Verify webhook signature
   */
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error(
      "❌ Stripe webhook signature verification failed:",
      err.message,
    );
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      /**
       * ------------------------------------------------
       * Checkout completed
       * Purpose: map tenant ↔ Stripe customer
       * ------------------------------------------------
       */
      case "checkout.session.completed": {
        console.log("checkout.session.completed");

        const session = event.data.object;
        const tenantId = session.metadata?.tenantId;

        if (!tenantId || !session.customer) break;

        await SubscriptionModel.findOneAndUpdate(
          { tenantId },
          { stripeCustomerId: session.customer },
          { new: true },
        );

        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        console.log("customer.subscription event:", event.type);
        const sub = event.data.object;

        const tenantId = sub.metadata?.tenantId;
        if (!tenantId) break;

        console.log("tenantId =", tenantId);

        let periodData = {};

        if (sub.current_period_start && sub.current_period_end) {
          periodData = {
            currentPeriodStart: new Date(sub.current_period_start * 1000),
            currentPeriodEnd: new Date(sub.current_period_end * 1000),
          };
        } else if (sub.billing_cycle_anchor) {
          periodData = computePeriods(
            sub.billing_cycle_anchor,
            sub.items.data[0].price.recurring.interval,
            sub.items.data[0].price.recurring.interval_count,
          );
        }

        await SubscriptionModel.findOneAndUpdate(
          { tenantId },
          {
            $set: {
              tenantId,
              stripeSubscriptionId: sub.id,
              stripeCustomerId: sub.customer,
              status: sub.status,
              cancelAtPeriodEnd: sub.cancel_at_period_end,
              ...periodData,
            },
          },
          { new: true, upsert: true },
        );

        break;
      }

      case "invoice.payment_succeeded": {
        console.log("invoice.payment_succeeded");
        const invoice = event.data.object;

        // Ignore subscription_create invoices
        if (invoice.billing_reason === "subscription_create") {
          console.log("ℹ️ Initial invoice — skipping period update");
          break;
        }

        if (!invoice.subscription) break;

        const sub = await stripe.subscriptions.retrieve(invoice.subscription);

        let periodData = {};

        if (sub.current_period_start && sub.current_period_end) {
          periodData = {
            currentPeriodStart: new Date(sub.current_period_start * 1000),
            currentPeriodEnd: new Date(sub.current_period_end * 1000),
          };
        } else if (sub.billing_cycle_anchor) {
          periodData = computePeriods(
            sub.billing_cycle_anchor,
            sub.items.data[0].price.recurring.interval,
            sub.items.data[0].price.recurring.interval_count,
          );
        }

        const tenantId = sub.metadata?.tenantId;
        if (!tenantId) {
          console.warn("⚠️ Missing tenantId on subscription", sub.id);
          break;
        }

        await SubscriptionModel.findOneAndUpdate(
          { tenantId: sub.metadata?.tenantId },
          {
            $set: {
              latestInvoiceId: invoice.id,
              status: sub.status,
              ...periodData,
            },
          },
          { new: true, upsert: true },
        );

        break;
      }

      /**
       * ------------------------------------------------
       * Payment failed
       * ------------------------------------------------
       */
      case "invoice.payment_failed": {
        console.log("invoice.payment_failed");

        const invoice = event.data.object;
        if (!invoice.subscription) break;

        const sub = await stripe.subscriptions.retrieve(invoice.subscription);

        await SubscriptionModel.findOneAndUpdate(
          { tenantId: sub.metadata?.tenantId },
          {
            $set: {
              status: "past_due",
            },
          },
          { new: true, upsert: true },
        );

        break;
      }

      /**
       * ------------------------------------------------
       * Subscription cancelled
       * ------------------------------------------------
       */
      case "customer.subscription.deleted": {
        console.log("customer.subscription.deleted");

        const sub = event.data.object;

        await SubscriptionModel.findOneAndUpdate(
          { tenantId: sub.metadata?.tenantId },
          {
            $set: {
              status: "canceled",
              currentPeriodEnd: sub.current_period_end
                ? new Date(sub.current_period_end * 1000)
                : new Date(),
            },
          },
          { new: true, upsert: true },
        );
        break;
      }

      default:
        // Ignore unneeded events
        break;
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error("❌ Stripe webhook processing error:", err);
    return res.status(500).send("Webhook handler failed");
  }
};

module.exports = stripeWebhookHandler;
