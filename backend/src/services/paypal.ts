import { config } from "../config";
import type { CartItem } from "../types";

const PAYPAL_BASE =
  config.paypalMode === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

function resolveCurrency(items: CartItem[]): string {
  const currency = items.find((i) => i.currency)?.currency;
  if (currency === "JPY") return "JPY";
  if (currency === "VND") return "VND";
  return "JPY";
}

function formatAmount(value: number, currency: string): string {
  if (currency === "JPY" || currency === "VND") {
    return Math.round(value).toString();
  }
  return value.toFixed(2);
}

async function getAccessToken(): Promise<string> {
  const credentials = Buffer.from(
    `${config.paypalClientId}:${config.paypalClientSecret}`
  ).toString("base64");

  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PayPal auth failed: ${err}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export async function createPayPalOrder(
  items: CartItem[],
  total: number
): Promise<{ orderId: string; approvalUrl: string }> {
  const token = await getAccessToken();
  const currency = resolveCurrency(items);
  const totalStr = formatAmount(total, currency);

  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `fitfind-${Date.now()}`,
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: "fitfind-cart",
          description: "FitFind Store Purchase",
          payee: {
            email_address: config.paypalMerchantEmail,
          },
          amount: {
            currency_code: currency,
            value: totalStr,
            breakdown: {
              item_total: {
                currency_code: currency,
                value: totalStr,
              },
            },
          },
          items: items.map((item) => ({
            name: item.name.slice(0, 127),
            unit_amount: {
              currency_code: currency,
              value: formatAmount(item.price, currency),
            },
            quantity: String(item.quantity),
            category: "PHYSICAL_GOODS",
          })),
        },
      ],
      application_context: {
        brand_name: "FitFind",
        landing_page: "NO_PREFERENCE",
        user_action: "PAY_NOW",
        return_url: `${config.frontendUrl}/checkout/success`,
        cancel_url: `${config.frontendUrl}/checkout/cancel`,
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PayPal create order failed: ${err}`);
  }

  const data = (await res.json()) as {
    id: string;
    links: { rel: string; href: string }[];
  };

  const approvalLink = data.links.find((l) => l.rel === "approve");
  if (!approvalLink) throw new Error("No PayPal approval URL returned");

  return { orderId: data.id, approvalUrl: approvalLink.href };
}

export async function capturePayPalOrder(
  paypalOrderId: string
): Promise<{ status: string; captureId?: string }> {
  const token = await getAccessToken();

  const res = await fetch(
    `${PAYPAL_BASE}/v2/checkout/orders/${paypalOrderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PayPal capture failed: ${err}`);
  }

  const data = (await res.json()) as {
    status: string;
    purchase_units: {
      payments: { captures: { id: string }[] };
    }[];
  };

  const captureId =
    data.purchase_units?.[0]?.payments?.captures?.[0]?.id;

  return { status: data.status, captureId };
}

export function isPayPalConfigured(): boolean {
  return Boolean(config.paypalClientId && config.paypalClientSecret);
}

export async function verifyPayPalConnection(): Promise<boolean> {
  if (!isPayPalConfigured()) return false;
  try {
    await getAccessToken();
    return true;
  } catch {
    return false;
  }
}
