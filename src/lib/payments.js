// Buying a plan on the data service (Razorpay). The server calculates every price; the
// frontend only shows what it returns. Steps:
//   1. POST /subscriptions/quote          price preview (also for coupons)
//   2. POST /subscriptions                returns `payment`; missing = already active
//   3. Razorpay Checkout with that payment
//   4. POST /payments/verify              success ONLY when status is PAID
// If verifying fails on the network, poll GET /subscriptions/me: Razorpay also tells the server.
// Retry an unpaid checkout with POST /payments/orders { subscriptionId }.

import { get, post } from "./data";

export const quote = ({ plan, type = "NEW", couponCode }) => post("/subscriptions/quote", { plan, type, couponCode: couponCode || undefined });

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load the payment window. Check your connection."));
    document.body.appendChild(s);
  });
}

/** Opens Razorpay for a `payment` from the data service. Resolves with the handler response, or null if closed. */
async function openCheckout(payment) {
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: payment.publicKey,
      order_id: payment.providerOrderId,
      amount: payment.amountInMinorUnits,
      currency: payment.currency,
      name: "Anobyt",
      description: payment.description,
      prefill: { name: payment.customerName, email: payment.customerEmail },
      theme: { color: "#26327e" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.on("payment.failed", (r) => reject(new Error(r.error?.description || "The payment failed. No money was taken, or your bank returns it.")));
    rzp.open();
  });
}

/** Waits for the server to confirm the subscription after a network error while verifying. */
async function pollSubscription(onStatus, tries = 10) {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const s = await get("/subscriptions/me").catch(() => null);
    if (s?.active) return s;
    onStatus?.("We are still checking your payment…");
  }
  return null;
}

/**
 * Pays for a `payment` and verifies it.
 * @returns {Promise<"paid"|"cancelled"|"pending">}
 */
export async function payAndVerify(payment, onStatus) {
  if (payment.provider === "mock") throw new Error("Payments are not set up yet. Coming soon.");
  const r = await openCheckout(payment);
  if (!r) return "cancelled";
  onStatus?.("Checking your payment…");
  try {
    const order = await post("/payments/verify", { orderId: payment.orderId, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });
    if (order?.status === "PAID") return "paid";
  } catch (e) {
    if (e.status && e.status !== 0) throw e;
  }
  // Not confirmed yet (network error or another status): the server also hears from Razorpay.
  onStatus?.("Your payment is being checked. This can take a minute.");
  return (await pollSubscription(onStatus)) ? "paid" : "pending";
}

/**
 * The whole purchase: checkout, pay, verify.
 * @param {{ plan: string, categoryCode?: string, couponCode?: string, kind?: "NEW"|"RENEW"|"UPGRADE" }} opts
 * @returns {Promise<"paid"|"active"|"cancelled"|"pending">}
 */
export async function buyPlan({ plan, categoryCode, couponCode, kind = "NEW" }, onStatus) {
  const body = kind === "NEW" ? { plan, categoryCode: categoryCode || undefined, couponCode: couponCode || undefined } : { plan };
  const path = kind === "UPGRADE" ? "/subscriptions/upgrade" : kind === "RENEW" ? "/subscriptions/renew" : "/subscriptions";
  const res = await post(path, body);
  if (!res?.payment) return "active"; // nothing to pay: the plan is active already
  return payAndVerify(res.payment, onStatus);
}

/** Retries an unpaid checkout. */
export async function retryPayment(subscriptionId, onStatus) {
  const payment = await post("/payments/orders", { subscriptionId });
  return payAndVerify(payment, onStatus);
}
