"use client";

import { useState, useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { CartDrawer, type PaymentMethod } from "@/components/CartDrawer";
import { CartProvider, useCart } from "@/contexts/CartContext";
import { apiFetch } from "@/lib/api";

function HomeContent() {
  const { items, total, removeItem } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("crypto");
  const [paypalAvailable, setPaypalAvailable] = useState(false);

  const cartCount = items.reduce((s, i) => s + i.quantity, 0);

  useEffect(() => {
    apiFetch<{ paypalConfigured: boolean; paypalConnected?: boolean }>("/api/checkout/config")
      .then((data) => {
        const available = data.paypalConfigured && (data.paypalConnected ?? true);
        setPaypalAvailable(available);
        if (!available) setPaymentMethod("crypto");
      })
      .catch(() => setPaymentMethod("crypto"));
  }, []);

  async function handleCheckout(method: PaymentMethod) {
    setCheckoutLoading(true);
    try {
      if (method === "crypto") {
        const data = await apiFetch<{
          orderId: string;
          paymentUrl: string;
        }>("/api/checkout/crypto/create", { method: "POST", body: JSON.stringify({}) });

        sessionStorage.setItem("crypto_order_id", data.orderId);
        window.location.href = `/checkout/crypto?orderId=${data.orderId}`;
        return;
      }

      const data = await apiFetch<{
        approvalUrl: string;
        paypalOrderId: string;
      }>("/api/checkout/create", { method: "POST", body: JSON.stringify({}) });

      sessionStorage.setItem("paypal_order_id", data.paypalOrderId);
      window.location.href = data.approvalUrl;
    } catch (err) {
      alert((err as Error).message);
      setCheckoutLoading(false);
    }
  }

  return (
    <>
      <AppShell cartCount={cartCount} onCartOpen={() => setCartOpen(true)} />
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={items}
        total={total}
        onRemove={removeItem}
        onCheckout={handleCheckout}
        checkoutLoading={checkoutLoading}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        paypalAvailable={paypalAvailable}
      />
    </>
  );
}

export default function HomePage() {
  return (
    <CartProvider>
      <HomeContent />
    </CartProvider>
  );
}
