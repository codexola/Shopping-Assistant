"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { formatPrice } from "@/lib/types";
import { ja } from "@/lib/i18n/ja";

interface CryptoOrder {
  orderId: string;
  totalJpy: number;
  usdtAmount: number;
  walletAddress: string;
  currency: string;
  network: string;
  status: string;
}

function CryptoCheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get("orderId") ?? sessionStorage.getItem("crypto_order_id");

  const [order, setOrder] = useState<CryptoOrder | null>(null);
  const [txHash, setTxHash] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"wallet" | null>(null);

  const c = ja.checkout.crypto;

  useEffect(() => {
    if (!orderId) {
      setError("注文が見つかりません");
      setLoading(false);
      return;
    }

    apiFetch<CryptoOrder>(`/api/checkout/crypto/${orderId}`)
      .then(setOrder)
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [orderId]);

  async function copyWallet() {
    if (!order) return;
    await navigator.clipboard.writeText(order.walletAddress);
    setCopied("wallet");
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleConfirm() {
    if (!orderId || !txHash.trim()) return;
    setConfirming(true);
    setError(null);

    try {
      const data = await apiFetch<{ status: string; orderId: string; txHash: string }>(
        "/api/checkout/crypto/confirm",
        {
          method: "POST",
          body: JSON.stringify({ orderId, txHash: txHash.trim() }),
        }
      );

      if (data.status === "completed") {
        sessionStorage.removeItem("crypto_order_id");
        router.push(`/checkout/success?orderId=${data.orderId}&method=crypto&tx=${data.txHash}`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setConfirming(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky/30 to-cream">
        <div className="text-navy/60">{ja.checkout.loading}</div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky/30 to-cream p-4">
        <div className="rounded-3xl bg-white p-8 text-center shadow-card">
          <p className="text-red-600">{error ?? "注文が見つかりません"}</p>
          <Link href="/" className="btn-primary mt-4 inline-block">{ja.checkout.back}</Link>
        </div>
      </main>
    );
  }

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(order.walletAddress)}`;

  return (
    <main className="min-h-dvh bg-gradient-to-b from-sky/30 to-cream px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-lg animate-slide-up">
        <div className="rounded-3xl border border-navy/8 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-2xl text-white">
              💎
            </div>
            <h1 className="text-xl font-bold text-navy">{c.title}</h1>
            <p className="mt-1 text-sm text-navy/60">{c.subtitle}</p>
          </div>

          <div className="mb-6 rounded-2xl bg-navy p-5 text-white">
            <p className="text-xs text-white/60">{c.amount}</p>
            <p className="mt-1 text-3xl font-bold text-sakura">
              {order.usdtAmount.toFixed(2)} <span className="text-lg">USDT</span>
            </p>
            <p className="mt-2 text-sm text-white/70">
              {c.orderTotal}: {formatPrice(order.totalJpy)}
            </p>
          </div>

          <div className="mb-4 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Wallet QR Code"
              className="rounded-xl border border-navy/10 p-2"
              width={180}
              height={180}
            />
          </div>

          <div className="space-y-3">
            <div className="rounded-xl bg-cream/80 p-4">
              <p className="text-xs font-semibold text-navy/50">{c.wallet}</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 break-all text-xs text-navy">{order.walletAddress}</code>
                <button
                  onClick={copyWallet}
                  className="shrink-0 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {copied === "wallet" ? c.copied : c.copy}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-cream/80 p-3">
                <p className="text-[10px] font-semibold text-navy/50">{c.network}</p>
                <p className="mt-0.5 text-sm font-bold text-navy">{order.network}</p>
              </div>
              <div className="rounded-xl bg-cream/80 p-3">
                <p className="text-[10px] font-semibold text-navy/50">{c.currency}</p>
                <p className="mt-0.5 text-sm font-bold text-navy">{order.currency}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            ⚠️ {c.warning}
          </div>

          <div className="mt-6">
            <label className="block text-sm font-semibold text-navy">{c.txLabel}</label>
            <p className="mt-0.5 text-xs text-navy/50">{c.txHint}</p>
            <input
              type="text"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder={c.txPlaceholder}
              className="mt-2 w-full rounded-xl border border-navy/15 bg-white px-4 py-3 font-mono text-sm text-navy outline-none focus:border-navy/40"
            />
          </div>

          {error && (
            <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}

          <button
            onClick={handleConfirm}
            disabled={confirming || !txHash.trim()}
            className="btn-primary mt-4 w-full"
          >
            {confirming ? c.confirming : c.confirm}
          </button>

          <Link href="/" className="mt-3 block text-center text-sm text-navy/50 hover:text-navy">
            {ja.checkout.back}
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function CryptoCheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-cream" />}>
      <CryptoCheckoutContent />
    </Suspense>
  );
}
