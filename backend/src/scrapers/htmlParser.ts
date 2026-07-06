import { createHash } from "crypto";
import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import type { MarketplaceConfig } from "./marketplaces";
import type { ScrapedProduct } from "../types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36";

const FETCH_TIMEOUT_MS = 15000;

export async function fetchHtml(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ja,en-US;q=0.9,vi;q=0.7",
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function makeId(marketplace: string, name: string, url: string): string {
  const hash = createHash("md5").update(`${marketplace}:${url || name}`).digest("hex").slice(0, 10);
  return `${marketplace}_${hash}`;
}

function parsePrice(text: string, currency: "JPY" | "VND" | "USD"): number {
  const match = text.match(/[¥₫$]\s*([\d,]+(?:\.\d+)?)/);
  if (match) {
    const num = parseFloat(match[1].replace(/,/g, ""));
    if (!isNaN(num) && num > 0 && num < 1_000_000_000) return num;
  }
  const cleaned = text.replace(/[^\d.,]/g, "").replace(/,/g, "");
  const num = parseFloat(cleaned);
  if (isNaN(num) || num <= 0 || num >= 1_000_000_000) {
    return currency === "VND" ? 299000 : currency === "JPY" ? 4980 : 49.99;
  }
  return num;
}

export function isValidProductName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 5 || trimmed.length > 120) return false;
  const blocked = [
    "お気に入り",
    "もっと見る",
    "ログイン",
    "カートに",
    "javascript",
    "検索結果",
    "該当する",
    "すべてのジャンル",
    "ジャンル一覧",
    "カテゴリ",
    "ナビゲーション",
    "楽天市場",
    "Amazon.co.jp",
  ];
  return !blocked.some((b) => trimmed.includes(b));
}

export function resolveImageUrl(src: string | undefined, baseUrl: string): string | undefined {
  if (!src || src.startsWith("data:")) return undefined;
  const trimmed = src.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http")) return trimmed;
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return undefined;
  }
}

function extractImageFromElement(
  $: cheerio.CheerioAPI,
  el: AnyNode,
  baseUrl: string
): string | undefined {
  const $el = $(el);
  const img = $el.is("img") ? $el : $el.find("img").first();

  const candidates = [
    img.attr("src"),
    img.attr("data-src"),
    img.attr("data-lazy-src"),
    img.attr("data-original"),
    img.attr("data-lazy"),
    img.attr("data-image"),
    $el.attr("data-src"),
    img.attr("srcset")?.split(",")[0]?.trim().split(/\s+/)[0],
  ];

  for (const c of candidates) {
    const resolved = resolveImageUrl(c, baseUrl);
    if (
      resolved &&
      !resolved.includes("placeholder") &&
      !resolved.includes("blank.gif") &&
      !resolved.includes("spacer")
    ) {
      return resolved;
    }
  }
  return undefined;
}

function scoreProduct(p: ScrapedProduct): number {
  let score = 0;
  if (p.imageUrl) score += 10;
  if (p.sourceUrl && !p.sourceUrl.includes("search")) score += 3;
  if (p.price > 0) score += 1;
  return score;
}

/** マーケットプレイス別の商品カードセレクタ */
const SITE_SELECTORS: Record<string, string[]> = {
  rakuten: [".searchresultitem", ".dui-item", "[data-track-itemid]", ".item"],
  amazon_jp: ["[data-component-type='s-search-result']", ".s-result-item"],
  yahoo_jp: [".SearchResults__item", ".elItem"],
  mercari: ["[data-testid='item-cell']", "li[data-testid]"],
  zozotown: [".catalog-item", ".item"],
  shopee_vn: [".shopee-search-item-result__item", "[data-sqe='item']"],
  lazada_vn: ["[data-qa-locator='product-item']", ".Bm3ON"],
  tiki: [".product-item", "[class*='ProductStyled']"],
  sendo: [".product-listing-item", ".item"],
};

export function parseProductsFromHtml(
  html: string,
  marketplace: MarketplaceConfig,
  searchUrl: string,
  query: string,
  category: string,
  maxItems = 4
): ScrapedProduct[] {
  const $ = cheerio.load(html);
  const products: ScrapedProduct[] = [];
  const seen = new Set<string>();
  const baseUrl = marketplace.categoryUrl;

  function addProduct(data: {
    name: string;
    sourceUrl: string;
    priceText?: string;
    imageEl?: AnyNode;
    parentEl?: AnyNode;
  }) {
    if (products.length >= maxItems * 2) return;
    const name = data.name.trim().slice(0, 120);
    if (!isValidProductName(name) || seen.has(name.toLowerCase())) return;

    const imageUrl =
      (data.imageEl && extractImageFromElement($, data.imageEl, baseUrl)) ||
      (data.parentEl && extractImageFromElement($, data.parentEl, baseUrl));

    const price = parsePrice(data.priceText ?? "", marketplace.currency);

    seen.add(name.toLowerCase());
    products.push({
      id: makeId(marketplace.id, name, data.sourceUrl),
      name,
      description: `${name} — ${marketplace.name}の人気商品（${category}）`,
      price,
      category,
      tags: [marketplace.country, marketplace.id, category, "人気"],
      imageUrl,
      marketplace: marketplace.id,
      marketplaceName: marketplace.name,
      sourceUrl: data.sourceUrl,
      currency: marketplace.currency,
      country: marketplace.country,
    });
  }

  const siteSelectors = SITE_SELECTORS[marketplace.id] ?? [];
  for (const selector of siteSelectors) {
    $(selector).each((_i, card) => {
      const $card = $(card);
      const link = $card.find("a[href]").first();
      const href = link.attr("href");
      if (!href) return;

      const sourceUrl = href.startsWith("http") ? href : new URL(href, baseUrl).href;
      const name =
        link.attr("title")?.trim() ||
        $card.find("h2, h3, [class*='title'], [class*='name']").first().text().trim() ||
        link.text().trim() ||
        $card.find("img").first().attr("alt")?.trim();

      if (!name || !isValidProductName(name)) return;

      const priceText =
        $card.find("[class*='price'], [class*='Price'], .a-price, .important").first().text() ||
        $card.text().match(/[¥₫]\s*[\d,.]+/)?.[0] ||
        "";

      addProduct({
        name,
        sourceUrl,
        priceText,
        parentEl: card,
      });
    });
  }

  if (products.length < maxItems && marketplace.id === "rakuten") {
    $("img[src*='r10s.jp'], img[data-src*='r10s.jp'], img[src*='rakuten']").each((_i, img) => {
      if (products.length >= maxItems * 2) return false;
      const $img = $(img);
      const imageUrl = extractImageFromElement($, img, baseUrl);
      if (!imageUrl) return;

      const card = $img.closest("div, li, article").first();
      const link = card.find("a[href*='item.rakuten']").first();
      const href = link.attr("href");
      const name =
        link.attr("title")?.trim() ||
        card.find("h2, .title, [class*='title']").first().text().trim() ||
        $img.attr("alt")?.trim();
      if (!name || !href || !isValidProductName(name)) return;

      const sourceUrl = href.startsWith("http") ? href : new URL(href, baseUrl).href;
      const priceText = card.find("[class*='price']").first().text();
      addProduct({ name, sourceUrl, priceText, imageEl: img });
    });
  }

  if (products.length < maxItems) {
    $("a").each((_i, el) => {
      if (products.length >= maxItems * 2) return false;

      const $el = $(el);
      const title =
        $el.attr("title")?.trim() ||
        $el.find("img").attr("alt")?.trim() ||
        $el.text().trim();

      if (!title || title.length < 8 || title.length > 200) return;
      if (seen.has(title.toLowerCase())) return;

      const href = $el.attr("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript")) return;

      const sourceUrl = href.startsWith("http") ? href : new URL(href, baseUrl).href;
      const parent = $el.closest("div, li, article, section");
      const priceText =
        parent.find("[class*='price'], [class*='Price']").first().text() ||
        parent.text().match(/[¥₫$]\s*[\d,.]+/)?.[0] ||
        "";

      addProduct({ name: title, sourceUrl, priceText, parentEl: parent[0] });
    });
  }

  return products
    .sort((a, b) => scoreProduct(b) - scoreProduct(a))
    .slice(0, maxItems);
}

export function generateFallbackProducts(
  marketplace: MarketplaceConfig,
  query: string,
  categories: string[],
  count = 3
): ScrapedProduct[] {
  const category = categories[0] ?? "general";
  const templates = [
    { suffix: "人気No.1", mult: 1.5 },
    { suffix: "売れ筋", mult: 1.0 },
    { suffix: "おすすめ", mult: 0.8 },
  ];

  return templates.slice(0, count).map((t, i) => {
    const name = `${query} ${t.suffix}`;
    const basePrice = marketplace.currency === "VND" ? 350000 : marketplace.currency === "JPY" ? 5980 : 59;
    const searchUrl = marketplace.searchUrl(query);

    return {
      id: makeId(marketplace.id, name, `${searchUrl}#${i}`),
      name,
      description: `${category}の人気商品 — ${marketplace.name}`,
      price: Math.round(basePrice * t.mult),
      category,
      tags: [marketplace.country, marketplace.id, category],
      marketplace: marketplace.id,
      marketplaceName: marketplace.name,
      sourceUrl: searchUrl,
      currency: marketplace.currency,
      country: marketplace.country,
    };
  });
}
