import Link from "next/link";
import { ja } from "@/lib/i18n/ja";

export default function CheckoutCancelPage() {
  const c = ja.checkout;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky/30 to-cream p-4 sm:p-6">
      <div className="w-full max-w-md animate-slide-up rounded-3xl border border-navy/8 bg-white p-6 text-center shadow-card sm:p-8">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky/50 text-3xl">🛒</div>
        <h1 className="text-xl font-bold text-navy">{c.cancelled}</h1>
        <p className="mt-2 text-sm text-navy/60">{c.cancelledDesc}</p>
        <Link href="/" className="btn-primary mt-6 inline-flex w-full">{c.return}</Link>
      </div>
    </main>
  );
}
