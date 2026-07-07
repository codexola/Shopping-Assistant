"use client";

import { useState } from "react";
import { ChatWindow } from "./ChatWindow";
import { HeroPanel } from "./HeroPanel";
import { ja } from "@/lib/i18n/ja";
import { APP_ICON } from "@/lib/branding";

type MobileTab = "chat" | "products";

interface AppShellProps {
  cartCount: number;
  onCartOpen: () => void;
}

export function AppShell({ cartCount, onCartOpen }: AppShellProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");

  return (
    <div className="app-shell flex flex-col lg:flex-row">
      {/* 左パネル：デスクトップ常時 / モバイルは商品タブ */}
      <section
        className={`relative min-h-0 overflow-hidden bg-gradient-to-br from-navy-dark via-navy to-navy-light lg:flex lg:w-[min(44%,520px)] lg:shrink-0 lg:max-h-screen ${
          mobileTab === "products" ? "flex flex-1 flex-col" : "hidden"
        }`}
      >
        <HeroPanel />
      </section>

      {/* チャットパネル */}
      <section
        className={`min-h-0 flex-1 flex-col bg-gradient-to-b from-sky/30 to-cream lg:flex lg:max-h-screen ${
          mobileTab === "chat" ? "flex" : "hidden"
        }`}
      >
        <header className="glass-panel z-20 flex h-16 shrink-0 items-center justify-between border-b border-navy/8 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl shadow-soft ring-2 ring-white/20">
              <img
                src={APP_ICON}
                alt={ja.appName}
                width={44}
                height={44}
                className="h-full w-full object-cover"
              />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-mint" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-navy sm:text-lg">
                {ja.assistantTitle}
              </h2>
              <p className="truncate text-xs text-navy/50">{ja.assistantStatus}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCartOpen}
            className="btn-secondary relative shrink-0 gap-2 !px-3 sm:!px-4"
            aria-label={ja.cart}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span className="hidden sm:inline">{ja.cart}</span>
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sakura px-1 text-[10px] font-bold text-navy">
                {cartCount}
              </span>
            )}
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col">
          <ChatWindow />
        </div>
      </section>

      {/* モバイル下部タブ */}
      <nav
        className="glass-panel safe-bottom fixed bottom-0 left-0 right-0 z-40 flex border-t border-navy/10 lg:hidden"
        role="tablist"
      >
        <button
          role="tab"
          aria-selected={mobileTab === "chat"}
          onClick={() => setMobileTab("chat")}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition ${
            mobileTab === "chat" ? "text-navy" : "text-navy/35"
          }`}
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={mobileTab === "chat" ? 2.5 : 1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          {ja.tabChat}
        </button>
        <button
          role="tab"
          aria-selected={mobileTab === "products"}
          onClick={() => setMobileTab("products")}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition ${
            mobileTab === "products" ? "text-navy" : "text-navy/35"
          }`}
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={mobileTab === "products" ? 2.5 : 1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          {ja.tabProducts}
        </button>
      </nav>
    </div>
  );
}
