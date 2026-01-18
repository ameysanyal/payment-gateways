export interface RazorpayOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  key: string;
  name: string;
  prefill: {
    name: string;
    email: string;
  };
}
