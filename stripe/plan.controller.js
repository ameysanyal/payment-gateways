const createClientPlan = async (req, res) => {
  let stripeProduct = null;
  let stripePrice = null;

  try {
    const {
      title,
      description,
      price,
      interval = "month",
      interval_count = 1,
      limits = {},
    } = req.body;

    const { storage, message } = limits;

    if (
      title == null ||
      description == null ||
      price == null ||
      storage == null ||
      message == null 
    ) {
      return sendError(res, 400, "Please provide all required fields");
    }

    const normalizedTitle = title.trim();

    const exists = await PlanModel.findOne({
      clientId: req.client._id,
      title: normalizedTitle,
    });

    if (exists) {
      return sendError(res, 400, "Plan with this title already exists");
    }

    // ---------- Upload Image ----------
    let imageUrls = [];

    if (req.file) {
      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(req.file.mimetype))
        return sendError(res, 400, "INVALID_FILE_TYPE");

      imageUrls.push(await uploadToS3(req.file));
    }

    // ---------- Stripe Product ----------
    stripeProduct = await stripeService.createProduct({
      name: normalizedTitle,
      description,
      images: imageUrls,
      metadata: {
        clientId: req.client._id.toString(),
        planTitle: normalizedTitle,
      },
    });

    // ---------- Stripe Price ----------
    stripePrice = await stripeService.createPrice({
      productId: stripeProduct.id,
      unit_amount: Math.round(price * 100),
      interval,
      interval_count,
      metadata: {
        clientId: req.client._id.toString(),
      },
    });

    // ---------- Save in DB ----------
    const planRecord = await PlanModel.create({
      clientId: req.client._id,
      title: normalizedTitle,
      description,
      limits: { storage, llm, agents, crm },
      price,
      interval,
      interval_count,
      stripeProductId: stripeProduct.id,
      stripePriceId: stripePrice.id,
      isActive: true,
    });

    return sendResponse(res, 201, planRecord, "Plan created successfully");
  } catch (error) {
    // Cleanup: deactivate Stripe product
    if (stripeProduct?.id) {
      try {
        await stripeService.deactivateProduct(stripeProduct.id);
      } catch (e) {
        console.error("Stripe cleanup failed:", e.message);
      }
    }

    return sendError(res, 500, "Error creating client plan", error);
  }
};


const getClientPlans = async (req, res) => {
  try {
    const clientId = req.clientId._id;
    const plans = await PlanModel.find({ clientId });
    return sendResponse(res, 200, plans, "Plans retrieved successfully");
  } catch (error) {
    sendError(res, 500, "Error retrieving client plans", error);
  }
};