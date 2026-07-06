"use client";

import { useEffect } from "react";
import type { CartItem } from "@/lib/types";
import { formatPrice } from "@/lib/types";
import { ja } from "@/lib/i18n/ja";

export type PaymentMethod = "crypto" | "paypal";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  total: number;
  onRemove: (productId: string) => void;
  onCheckout: (method: PaymentMethod) => void;
  checkoutLoading?: boolean;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  paypalAvailable?: boolean;
}

export function CartDrawer({
  open,
  onClose,
  items,
  total,
  onRemove,
  onCheckout,
  checkoutLoading,
  paymentMethod,
  onPaymentMethodChange,
  paypalAvailable = false,
}: CartDrawerProps) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const usdtEstimate = (total / 150).toFixed(2);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        aria-hidden
      />
      <aside
        className="fixed z-50 flex flex-col bg-white shadow-2xl animate-slide-up
          inset-x-0 bottom-0 max-h-[85dvh] rounded-t-3xl
          sm:inset-x-auto sm:right-0 sm:top-0 sm:max-h-none sm:h-full sm:w-full sm:max-w-md sm:rounded-none sm:rounded-l-3xl sm:animate-fade-in"
      >
        <div className="flex items-center justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-navy/15" />
        </div>

        <div className="flex items-center justify-between border-b border-navy/8 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-navy">{ja.cartTitle}</h2>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-navy/50 transition hover:bg-navy/5"
            aria-label={ja.close}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="chat-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {items.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky/50 text-3xl">
                🛒
              </div>
              <p className="font-medium text-navy/60">{ja.cartEmpty}</p>
              <p className="mt-1 text-sm text-navy/40">{ja.cartEmptyHint}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-navy/8 bg-cream/50 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy line-clamp-2">{item.name}</p>
                    <p className="mt-1 text-sm text-navy/50">
                      {formatPrice(item.price, item.currency)} × {item.quantity}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="font-bold text-navy">
                      {formatPrice(item.price * item.quantity, item.currency)}
                    </span>
                    <button
                      onClick={() => onRemove(item.productId)}
                      className="text-xs font-medium text-red-500 hover:underline"
                    >
                      {ja.cartRemove}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="safe-bottom border-t border-navy/8 px-5 py-4 sm:px-6">
          <div className="mb-4 flex items-center justify-between text-lg font-bold text-navy">
            <span>{ja.cartTotal}</span>
            <span className="text-navy-light">{formatPrice(total)}</span>
          </div>

          {items.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-semibold text-navy/60">{ja.payMethod}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPaymentMethodChange("crypto")}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left text-xs transition ${
                    paymentMethod === "crypto"
                      ? "border-navy bg-navy/5 font-bold text-navy"
                      : "border-navy/10 text-navy/60 hover:border-navy/20"
                  }`}
                >
                  <span className="block text-sm">💎 USDT</span>
                  <span className="text-[10px] opacity-70">BEP20 · ≈{usdtEstimate} USDT</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPaymentMethodChange("paypal")}
                  disabled={!paypalAvailable}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left text-xs transition ${
                    paymentMethod === "paypal"
                      ? "border-navy bg-navy/5 font-bold text-navy"
                      : "border-navy/10 text-navy/60 hover:border-navy/20"
                  } ${!paypalAvailable ? "cursor-not-allowed opacity-40" : ""}`}
                >
                  <span className="block text-sm">PayPal</span>
                  <span className="text-[10px] opacity-70">
                    {paypalAvailable ? "カード・残高" : "未設定"}
                  </span>
                </button>
              </div>
            </div>
          )}

          <button
            onClick={() => onCheckout(paymentMethod)}
            disabled={items.length === 0 || checkoutLoading}
            className="btn-primary w-full"
          >
            {checkoutLoading
              ? ja.payRedirect
              : paymentMethod === "crypto"
                ? ja.payCrypto
                : ja.payPaypal}
          </button>
          <p className="mt-2 text-center text-[11px] text-navy/40">
            {paymentMethod === "crypto" ? ja.payCryptoNote : ja.payNote}
          </p>
        </div>
      </aside>
    </>
  );
}
