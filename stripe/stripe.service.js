const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const SubscriptionModel = require("../models/subscription.model");

const stripeService = {
  createProduct: async ({ name, description, images = [], metadata = {} }) => {
    return stripe.products.create({
      name,
      description,
      images,
      metadata,
      active: true,
    });
  },

  createPrice: async ({
    productId,
    unit_amount,
    currency = "usd",
    interval = "month",
    interval_count = 1,
    metadata = {},
  }) => {
    const allowedIntervals = ["day", "week", "month", "year"];

    if (!allowedIntervals.includes(interval)) {
      throw new Error(`Invalid interval: ${interval}`);
    }

    return stripe.prices.create({
      product: productId,
      unit_amount,
      currency,
      recurring: {
        interval,
        interval_count,
      },
      metadata,
    });
  },

  // Fetch a plan (price + product details)
  fetchPlan: async (planId) => {
    try {
      return await stripe.prices.retrieve(planId, { expand: ["product"] });
    } catch (error) {
      if (error.type === "StripeInvalidRequestError") {
        console.warn(`Invalid planId: ${planId}`);
        return null;
      }
      throw error;
    }
  },

  // Update a plan (update product info)
  updatePlan: async (planId, updates) => {
    try {
      const price = await stripe.prices.retrieve(planId);
      return await stripe.products.update(price.product, updates);
    } catch (error) {
      console.error("Error updating plan:", error);
      throw error;
    }
  },

  // Deactivate a plan (disable product)
  deletePlan: async (planId) => {
    try {
      const price = await stripe.prices.retrieve(planId);
      const product = await stripe.products.update(price.product, {
        active: false,
      });
      return { message: `Plan ${planId} deactivated`, product };
    } catch (error) {
      console.error("Error deleting plan:", error);
      throw error;
    }
  },

  // Fetch all plans (products + prices)
  fetchAllPlans: async () => {
    try {
      const products = await stripe.products.list({ active: true });
      const prices = await stripe.prices.list({ active: true });

      return products.data.map((product) => {
        const price = prices.data.find((price) => price.product === product.id);
        return { product, price };
      });
    } catch (error) {
      console.error("Error fetching all plans:", error);
      throw error;
    }
  },

  // Create a checkout session
  createCheckoutSession: async (
    stripeCustomerId,
    plan,
    userId,
    userEmail,
    trial_period_days
  ) => {
    try {
      const session = await stripe.checkout.sessions.create({
        customer: stripeCustomerId,
        mode: "subscription",
        line_items: [{ price: plan.stripePriceId, quantity: 1 }],
        subscription_data: {
          trial_period_days,
          metadata: {
            tenantId: userId,
            planId: plan._id.toString(),
            userEmail,
          }, // 👈 move metadata inside subscription_data
        },
        success_url: `${process.env.FRONTEND_URL}/payment-success`,
        cancel_url: `${process.env.FRONTEND_URL}/payment-failed`,
        // (top-level metadata is optional but will only apply to session)
      });

      return session;
    } catch (error) {
      console.error("Error creating checkout session:", error);
      throw error;
    }
  },

  // Retrieve checkout session
  retrieveCheckoutSession: async (sessionId) => {
    try {
      return await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      console.error("Error retrieving checkout session:", error);
      throw error;
    }
  },

  // Retrieve subscription
  retrieveSubscription: async (subscriptionId) => {
    try {
      return await stripe.subscriptions.retrieve(subscriptionId);
    } catch (error) {
      console.error("Error retrieving subscription:", error);
      throw error;
    }
  },

  // Create or fetch a customer
  createOrFetchCustomer: async (userUid, email, name) => {
    console.log("Fetching or creating customer:", userUid, email, name);
    try {
      let customerRecord = await SubscriptionModel.findOne({
        tenantId: userUid,
      });

      if (customerRecord?.stripeCustomerId) return customerRecord;

      const existingCustomers = await stripe.customers.list({
        email,
        limit: 1,
      });
      let stripeCustomer = existingCustomers.data[0];

      if (stripeCustomer) {
        if (!stripeCustomer.metadata?.tenantId) {
          await stripe.customers.update(stripeCustomer.id, {
            metadata: { tenantId: userUid },
          });
        }
      } else {
        stripeCustomer = await stripe.customers.create({
          email,
          name,
          metadata: { tenantId: userUid },
        });
      }

      return stripeCustomer;
    } catch (error) {
      console.error("Error creating or fetching customer:", error);
      throw error;
    }
  },

  // Create a subscription directly (optional)
  createSubscription: async (customerId, priceId) => {
    try {
      return await stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        expand: ["latest_invoice.payment_intent"],
      });
    } catch (error) {
      console.error("Error creating subscription:", error);
      throw error;
    }
  },

  // Create a setup intent
  createSetupIntent: async (customerId) => {
    try {
      return await stripe.setupIntents.create({ customer: customerId });
    } catch (error) {
      console.error("Error creating SetupIntent:", error);
      throw error;
    }
  },

  // Cancel a subscription
  cancelSubscription: async (uid, subscriptionId) => {
    try {
      await SubscriptionModel.findOneAndUpdate(
        {  tenantId: uid },
        { status: "cancelled"},
        { new: true }
      );
      return await stripe.subscriptions.cancel(subscriptionId);
    } catch (error) {
      console.error("Error cancelling subscription:", error);
      throw error;
    }
  },

  archivePrice: async function (priceId) {
    return stripe.prices.update(priceId, { active: false });
  },

  hasActiveSubscriptions: async function (priceId) {
    const subs = await stripe.subscriptions.list({
      price: priceId,
      status: "active",
      limit: 1,
    });

    return subs.data.length > 0;
  },
};

module.exports = stripeService;
