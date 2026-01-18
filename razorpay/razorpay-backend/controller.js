// Add below controller methods in payment related module.

const makePayment = async (req, res) => {
  try {
    const { planId } = req.params;
    const client = req.client;

    if (!client?._id || !client?.email) {
      return sendError(res, 401, "CLIENT_NOT_AUTHENTICATED");
    }

    const plan = await razorpayService.getPlanDetails(planId);

    if (!plan) {
      return sendError(res, 404, "PLAN_NOT_FOUND");
    }

    const amountInPaise = plan?.item?.amount;
    const currency = plan?.item?.currency;

    // 1️⃣ Ensure subscription record
    let subscription = await SubscriptionModel.findOne({
      clientId: client._id,
    });

    if (!subscription) {
      subscription = await SubscriptionModel.create({
        clientId: client._id,
        plan: {
          planId,
          name: plan.item.name,
          price: plan.item.amount/100,
          interval: plan.period,
          currency: plan.item.currency
        },
        status: "pending",
      });
    } else {

      subscription =
        await SubscriptionModel.findOneAndUpdate(
          { clientId: client._id },
          {
            $set: {
              plan: {
                planId,
                name: plan?.item?.name,
                price: plan?.item?.amount/100,
                interval: plan.period,
                currency: plan.item.currency
              },
              status: "pending",
            },
          },
          { new: true, runValidators: true }
        );

    }

    // 2️⃣ Ensure Razorpay customer
    if (!subscription.razorpay?.customerId) {
      const customer = await razorpayService.createCustomer({
        name: client.name,
        email: client.email,
        tenantId: client._id.toString(),
      });

      subscription.razorpay = { customerId: customer.id };
      await subscription.save();
    }

    // 3️⃣ Create Razorpay Order
    const order = await razorpayService.createOrder({
      amount: amountInPaise,
      currency,
      receipt: `rcpt_${Date.now()}`,
      notes: {
        clientId: client._id.toString(),
        planId,
      },
    });

    // 4️⃣ Save order
    subscription.razorpay.orderId = order.id;
    await subscription.save();

    // 5️⃣ Send checkout data
    return sendResponse(res, 200, {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: process.env.RAZORPAY_KEY_ID,
      name: "Business Name",
      description: plan.name,
      prefill: {
        email: client.email,
        name: client.name,
      },
    });
  } catch (err) {
    console.error("❌ Buy plan error:", err);
    return sendError(res, 500, "SERVICE_ERROR");
  }
};

const verifyPayment = async (req, res) => {
  const {
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_signature,
  } = req.body;

  console.log('in verfiy payment api')

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment signature",
    });
  }

  await ClientSubscriptionModel.updateOne(
    { "razorpay.orderId": razorpay_order_id },
    {
      $set: {
        "razorpay.paymentId": razorpay_payment_id,
        "razorpay.verified": true,
      },
    }
  );

  return res.json({ success: true });
};
