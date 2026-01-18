"use client"; // Marks this as a Client Component to use hooks (useRouter) and browser APIs (window)

import { loadRazorpay } from "@/lib/razorpay"; // Helper function to inject the Razorpay <script> tag
import { apiFetch } from "@/lib/api";           // Your custom fetch wrapper for API calls
import { useRouter } from "next/navigation";    // Next.js hook for programmatic navigation

export default function PayButton({ planId }: { planId: string }) {
  const router = useRouter(); // Initialize the router for redirecting after payment

  const handlePay = async () => {
    // 1. Ensure the Razorpay script is loaded on the window object
    const loaded = await loadRazorpay();
    
    if (!loaded) {
      alert("Razorpay SDK failed to load");
      return;
    }

    // 2. Request your backend to create a Razorpay Order
    const orderResponse = await apiFetch(`/clients/buy-plan/${planId}`, {
      method: "POST",
    });

    // Extract order details (ID, amount, currency, etc.) sent from your server
    let order = orderResponse.data;
   
    // 3. Configuration object for the Razorpay Checkout Modal
    const options = {
      key: order.key,            // Your public Razorpay Key ID
      amount: order.amount,      // Amount in paise
      currency: order.currency,  // e.g., "INR"
      name: order.name,          // Your business name shown in modal
      order_id: order.orderId,   // The actual Order ID created in Step 2
      prefill: order.prefill,    // Pre-populates user's email/contact
      theme: { color: "#0A0A0A" }, // Customizes the modal color

      // 4. Success Callback: Runs after the user completes payment successfully
      handler: async (response: any) => {
        // Send payment_id and signature to backend to verify the payment is real
        await apiFetch("/clients/payment-verification", {
          method: "POST",
          body: JSON.stringify(response),
        });

        // Redirect to a success page after verification
        router.push("/success");
      },

      // 5. Failure/Close Callback: Runs if the user closes the modal without paying
      modal: {
        ondismiss: () => router.push("/failed"),
      },
    };

    // 6. Initialize and open the Razorpay UI
    // @ts-ignore - Ignores TS error since 'Razorpay' is added globally at runtime
    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  return (
    <button
      onClick={handlePay}
      className="px-6 py-3 rounded-xl bg-red-600 text-white font-semibold"
    >
      Subscribe Now
    </button>
  );
}