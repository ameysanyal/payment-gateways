//Add this declaration to your file (usually at the top or in a global.d.ts file):
declare global {
  interface Window {
    Razorpay: any;
  }
}

//TypeScript's default Window interface only contains standard web APIs. 
// Since Razorpay is a third-party library injected at runtime, 
// you must explicitly tell the compiler it exists to avoid the ts(2339) error.
export function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}