import { apiRequest } from "@/services/api";
import * as WebBrowser from "expo-web-browser";
import type { CareCurrency } from "@/services/donationService";

export type DonationPaymentStatus = "pending" | "paid" | "failed" | "cancelled";

export interface DonationCheckoutInput {
  campaignId: string;
  amount: number;
  currency: CareCurrency;
  donorName: string;
  message: string;
}

interface DonationCheckoutResponse {
  paymentId: string;
  checkoutUrl: string;
}

interface DonationPaymentStatusResponse {
  status: DonationPaymentStatus;
}

export async function createDonationCheckout(input: DonationCheckoutInput) {
  const response = await apiRequest<DonationCheckoutResponse>("/payments/razorpay/checkout", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const checkout = response.data;

  if (!checkout?.paymentId || !checkout.checkoutUrl?.startsWith("https://")) {
    throw new Error("The payment service returned an invalid checkout session.");
  }

  return checkout;
}

export async function openDonationCheckout(checkoutUrl: string): Promise<void> {
  await WebBrowser.openBrowserAsync(checkoutUrl);
}

export async function getDonationPaymentStatus(paymentId: string): Promise<DonationPaymentStatus> {
  const response = await apiRequest<DonationPaymentStatusResponse>(
    `/payments/razorpay/${encodeURIComponent(paymentId)}/status`
  );
  const status = response.data?.status;

  if (status !== "pending" && status !== "paid" && status !== "failed" && status !== "cancelled") {
    throw new Error("The payment service returned an invalid payment status.");
  }

  return status;
}
