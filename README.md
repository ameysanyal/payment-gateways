# Some points about stripe

- How to setup stripe for testing
- expose localhost port using ngrok, copy that ngrok url
- create a webhook endpoint on the stripe account, select events checkout.session.completed, customer.subscription.created, customer.subscription.updated, invoice.payment_succeeded.
- copy STRIPE_WEBHOOK_SECRET and paste it in .env file.


- Stripe does NOT guarantee event order, Webhooks are asynchronous. Sometimes the invoice.payment_succeeded arrives before the checkout.session.completed
- Fields may be missing in early events.
- computePeriods() is a safety fallback , It uses billing_cycle_anchor → Stripe’s official start , Plan interval (month, year) , Interval count (1, 3, etc.) and gives  currentPeriodStart and currentPeriodEnd.
- In SubscriptionModel, cancelAtPeriodEnd = Should this subscription stop automatically at the end of the current billing period?
Metadata is free-form key/value storage that: Lives in Stripe, Can be mirrored in your DB, Must be strings only in Stripe

# Some points about razarpay

- Razorpay does not allow you to edit a Plan once created

- Razorpay rule (very important) = Razorpay allows ONLY ONE customer per email per merchant (mode-specific)
So if any customer already exists in Razorpay test mode with the same email, then:
customers.create({ email })
❌ Customer already exists for the merchant

Orders-based SaaS model
Plan (your DB)
  ↓
Create Razorpay Order
  ↓
Checkout (hosted)
  ↓
payment.captured webhook
  ↓
Activate subscription
  ↓
Cron job → create next order

Razorpay flow timing

1) User completes payment in Checkout
2) Razorpay immediately captures payment
3) Razorpay fires webhook events (payment.captured, order.paid)
4) Only after that, Razorpay returns data to browser
5) Browser then calls your verifyPayment API

👉 Webhook is server-to-server
👉 verifyPayment is client-driven

Real-World Example (Stripe, Razorpay, PayPal)

| Provider | Client Verify | Webhook |
|---|---|
Stripe | confirmCardPayment() | invoice.payment_succeeded |
Razorpay | verifyPayment | payment.captured |
PayPal | onApprove() | PAYMENT.CAPTURE.COMPLETED |
