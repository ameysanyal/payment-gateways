const Razorpay = require("razorpay");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const razorpayService = {
  async getPlanDetails(planId) {
    const plan = await razorpay.plans.fetch(planId);
    return plan;
  },

  async createOrder({ amount, currency = "INR", receipt, notes = {} }) {
    try {
      const order = await razorpay.orders.create({
        amount,
        currency,
        receipt,
        notes,
      });

      return order;
    } catch (err) {
      console.error("❌ Razorpay createOrder error:", err);
      throw err;
    }
  },

  async createCustomer({ name, email, tenantId }) {
    try {
      return await new Promise((resolve, reject) => {
        razorpay.customers.create(
          {
            name,
            email,
            notes: { tenantId },
          },
          (err, customer) => {
            if (err) return reject(err);
            resolve(customer);
          }
        );
      });
    } catch (error) {
      console.error("❌ Razorpay createCustomer error:", error);
      throw error;
    }
  },

  async fetchCustomerByEmail(email) {
    const customers = await razorpay.customers.all({ count: 100 });

    return customers.items.find(
      (c) => c.email && c.email.toLowerCase() === email.toLowerCase()
    );
  },

  async updateCustomer(razorpayCustomerId, name, email) {
    try {
      const customer = await razorpay.customers.update(razorpayCustomerId, {
        name,
        email,
      });
      return customer;
    } catch (error) {
      console.error("❌ Error updating customer:", error);
      throw error;
    }
  },

};

module.exports = razorpayService;
