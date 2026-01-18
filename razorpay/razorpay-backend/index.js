//Add below webhook route in the main backend file index.js or server.js and 
// this route should be above any middleware.

app.post(
  "/razorpay/webhook",
  express.raw({ type: "application/json" }),
  razorpayWebhookHandler,
);
