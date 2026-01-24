const getPaymentPlansByClientId = async (req, res) => {
  try {
    const clientId = req.params.clientId;
    const plans = await PlanModel.find({ clientId });
    return sendResponse(
      res,
      200,
      plans,
      "Payment plans fetched successfully for client id"
    );
  } catch (error) {
    sendError(res, 500, "Error fetching payment plans for client id", error);
  }
};

const buyPlanStripe = async (req, res) => {
  try {
    const { planId } = req.params;
    const user = req.user;

    const plan = await PlanModel.findById(planId);
    if (!plan || !plan.stripePriceId) {
      return sendError(res, 404, "PLAN_NOT_FOUND");
    }

    // Get existing customer if any
    const existingSub = await SubscriptionModel.findOne({ tenantId :user.id});
    let stripeCustomerId = existingSub?.stripeCustomerId;

    if (existingSub) {
      return sendError(res, 400, "Active subscription already exists");
    }

    if (!stripeCustomerId) {
      const customer = await stripeService.createOrFetchCustomer(
        user.id.toString(),
        user.email,
        user.name
      );
      stripeCustomerId = customer.id;
    }

    // Create checkout session ONLY
    const session = await stripeService.createCheckoutSession(
      stripeCustomerId,
      plan,
      user.id.toString(),
      user.email,
      plan.trial_days
    );

    return sendResponse(res, 200, {
      checkoutUrl: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("buyPlanStripe error:", error);
    return sendError(res, 500, "PAYMENT_INIT_FAILED");
  }
};
