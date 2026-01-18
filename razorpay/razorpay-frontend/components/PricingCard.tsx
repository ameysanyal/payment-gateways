import PayButton from "./PayButton";

export default function PricingCard() {
  return (
    <div className="border rounded-2xl p-6 max-w-sm">
      <h2 className="text-2xl font-bold">Client Plan</h2>
      <p className="text-gray-500 mt-2">₹8,000 / month</p>

      <ul className="mt-4 space-y-2">
        <li>✔ Unlimited access</li>
        <li>✔ Priority support</li>
        <li>✔ Analytics dashboard</li>
      </ul>

      <div className="mt-6">
        <PayButton planId="plan_S0XaunoynGJqKu" />
      </div>
    </div>
  );
}
