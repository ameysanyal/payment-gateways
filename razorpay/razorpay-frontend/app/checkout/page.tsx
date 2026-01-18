"use client"; // Enables client-side features like hooks (useEffect) and browser APIs

import { useEffect, useState } from "react"; // React hooks for lifecycle and state management
import { useSearchParams, useRouter } from "next/navigation"; // Next.js hooks for URL params and navigation
import { loadRazorpay } from "@/lib/razorpay"; // Utility to load the Razorpay script
import { apiFetch } from "@/lib/api"; // Your API wrapper for backend communication

export default function CheckoutPage() {
  const searchParams = useSearchParams(); // Hook to access URL query parameters
  const router = useRouter(); // Hook to programmatically change pages
  const planId = searchParams.get("planId"); // Extracts the 'planId' from the URL (e.g., ?planId=123)

  const [loading, setLoading] = useState(true); // State to show/hide the loading message

  useEffect(() => {
    // 1. If no planId is found in the URL, redirect user back to home immediately
    if (!planId) {
      router.replace("/");
      return;
    }

    // 2. Automatically trigger the checkout process on page load
    startCheckout(planId);
    
    // Disable linting for exhaustive-deps because we only want this to run once when planId is first detected
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  const startCheckout = async (planId: string) => {
    try {
      console.log("Checkout started with planId:", planId);

      // 3. Load the Razorpay SDK script from their servers
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Razorpay SDK load failed");

      // 4. Hit your backend to create a Razorpay Order and get necessary details
      const response = await apiFetch(`/clients/buy-plan/${planId}`, {
        method: "POST",
      });

      console.log("API RESPONSE:", response);

      const order = response.data;
      // Safety check: if the backend didn't return a Key, the payment cannot proceed
      if (!order?.key) {
        throw new Error("Razorpay key missing");
      }

      console.log("ORDER:", order);

      // 5. Build the Razorpay configuration object
      const options = {
        key: order.key,            // Your Razorpay API Key ID
        amount: order.amount,      // Amount in paise
        currency: order.currency,  // e.g., "INR"
        name: order.name,          // Brand name shown in the modal
        order_id: order.orderId,   // The actual Order ID from your backend
        prefill: order.prefill,    // User's name/email to speed up checkout
        theme: { color: "#0A0A0A" }, // Customizes the modal color scheme

        // 6. Success Handler: Triggered only after successful payment authorization
        handler: async (response: any) => {
          // Send verification details (IDs and signature) to your backend
          await apiFetch("/payments/verify", {
            method: "POST",
            body: JSON.stringify(response),
          });

          // If verification is successful, move user to the success page
          router.replace("/success");
        },

        // 7. Modal Controls: Handles user closing the window without paying
        modal: {
          ondismiss: () => router.replace("/failed"),
        },
      };

      // 8. Open the actual Razorpay payment modal
      // @ts-ignore - 'Razorpay' exists on window but is not in standard TS types
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      // 9. If any step fails (SDK fail, API fail, etc.), log it and redirect to failure page
      console.error("Checkout error:", err);
      router.replace("/failed");
    } finally {
      // 10. Stop showing the "Redirecting" text once the process is done
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      {/* UI: Shows a simple message while the modal is being initialized */}
      {loading && <p>Redirecting to secure payment…</p>}
    </div>
  );
}