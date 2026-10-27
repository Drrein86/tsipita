import { PayPlusProvider } from "@/lib/payments/payplus";
import { TestPaymentProvider, testPaymentsAllowed } from "@/lib/payments/test-provider";
import type { PaymentProvider } from "@/lib/payments/types";
import type { SiteSettings } from "@/lib/types";

const payplus = new PayPlusProvider();
const test = new TestPaymentProvider();

/** The provider online payments go through, or null when none is set up. */
export function getPaymentProvider(): PaymentProvider | null {
  if (testPaymentsAllowed()) return test;
  const name = process.env.PAYMENT_PROVIDER ?? "payplus";
  if (name === "payplus" && payplus.isConfigured()) return payplus;
  return null;
}

export function getProviderByName(name: string): PaymentProvider | null {
  if (name === "test") return testPaymentsAllowed() ? test : null;
  if (name === "payplus") return payplus.isConfigured() ? payplus : null;
  return null;
}

/** Online payment is offered only when the owner enabled it *and* a provider is configured. */
export function onlinePaymentAvailable(settings: Pick<SiteSettings, "onlinePaymentEnabled">): boolean {
  return settings.onlinePaymentEnabled && getPaymentProvider() !== null;
}

export function paymentProviderStatus() {
  const provider = getPaymentProvider();
  return provider
    ? { configured: true as const, name: provider.name, label: provider.label, mode: provider.mode() }
    : { configured: false as const };
}
