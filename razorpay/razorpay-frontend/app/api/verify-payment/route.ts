import { NextRequest, NextResponse } from "next/server"; // Import Next.js server-side types for requests and responses
import crypto from "crypto"; // Built-in Node.js module used for secure data hashing/encryption

export async function POST(req: NextRequest) {
  try {
    // 1. Extract the raw JSON body from the incoming request
    const body = await req.json();

    // 2. Destructure the specific fields sent back by the Razorpay Frontend Checkout
    const {
      razorpay_order_id,   // The ID of the order you created on the backend
      razorpay_payment_id, // The unique ID for this specific transaction attempt
      razorpay_signature,  // The encrypted hash sent by Razorpay to prove the payment is valid
    } = body;

    // 3. Validation: Ensure all three critical fields are present
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { success: false, message: "INVALID_PAYMENT_RESPONSE" },
        { status: 400 }
      );
    }

    // 4. Verification Logic: Create a local hash to compare against Razorpay's signature
    // We combine the Order ID and Payment ID separated by a pipe character (|)
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!) // Sign using your secret key
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)   // Data format required by Razorpay
      .digest("hex");                                        // Convert to hexadecimal string

    // 5. Comparison: If our hash doesn't match theirs, the request might be tampered with
    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        { success: false, message: "SIGNATURE_MISMATCH" },
        { status: 400 }
      );
    }

    // 6. Success: Signature is valid. You should now update your Database (e.g., set status to 'active')
    return NextResponse.json({ success: true });

  } catch (err) {
    // Catch unexpected errors (like JSON parsing issues or network failures)
    console.error("Payment verify error:", err);
    return NextResponse.json(
      { success: false, message: "VERIFY_FAILED" },
      { status: 500 }
    );
  }
}