"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ja } from "@/lib/i18n/ja";

function SuccessContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    async function capture() {
      const method = searchParams.get("method");
      const cryptoOrderId = searchParams.get("orderId");
      const cryptoTx = searchParams.get("tx");

      if (method === "crypto" && cryptoOrderId) {
        setOrderId(cryptoOrderId);
        setTxHash(cryptoTx);
        setStatus("success");
        sessionStorage.removeItem("crypto_order_id");
        return;
      }

      const token = searchParams.get("token");
      const storedOrderId = sessionStorage.getItem("paypal_order_id");
      const paypalOrderId = token ?? storedOrderId;

      if (!paypalOrderId) {
        setStatus("error");
        return;
      }

      try {
        const data = await apiFetch<{
          status: string;
          orderId: string;
        }>("/api/checkout/capture", {
          method: "POST",
          body: JSON.stringify({ paypalOrderId }),
        });

        if (data.status === "completed") {
          setOrderId(data.orderId);
          setStatus("success");
          sessionStorage.removeItem("paypal_order_id");
        } else {
          setStatus("error");
        }
      } catch {
        setStatus("error");
      }
    }

    capture();
  }, [searchParams]);

  const c = ja.checkout;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky/30 to-cream p-4 sm:p-6">
      <div className="w-full max-w-md animate-slide-up rounded-3xl border border-navy/8 bg-white p-6 text-center shadow-card sm:p-8">
        {status === "loading" && (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky/50 text-3xl animate-pulse">⏳</div>
            <h1 className="text-xl font-bold text-navy">{c.loading}</h1>
            <p className="mt-2 text-sm text-navy/60">{c.loadingDesc}</p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-mint/20 text-3xl">✅</div>
            <h1 className="text-xl font-bold text-navy">{c.success}</h1>
            <p className="mt-2 text-sm text-navy/60">{c.successDesc}</p>
            {orderId && (
              <p className="mt-4 rounded-xl bg-sky/40 px-4 py-3 text-sm text-navy">
                {c.orderId}: <span className="font-mono text-xs">{orderId}</span>
              </p>
            )}
            {txHash && (
              <p className="mt-2 rounded-xl bg-cream px-4 py-3 text-sm text-navy">
                {c.txHash}: <span className="break-all font-mono text-[10px]">{txHash}</span>
              </p>
            )}
            <Link href="/" className="btn-primary mt-6 w-full">{c.continue}</Link>
          </>
        )}

        {status === "error" && (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-3xl">❌</div>
            <h1 className="text-xl font-bold text-navy">{c.error}</h1>
            <p className="mt-2 text-sm text-navy/60">{c.errorDesc}</p>
            <Link href="/" className="btn-primary mt-6 w-full">{c.back}</Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-cream" />}>
      <SuccessContent />
    </Suspense>
  );
}
