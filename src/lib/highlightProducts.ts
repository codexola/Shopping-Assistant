import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/types";

interface HighlightPart {
  text: string;
  product?: Product;
}

export function highlightProducts(
  content: string,
  products: Product[]
): HighlightPart[] {
  if (!products.length || !content) return [{ text: content }];

  const sorted = [...products].sort((a, b) => b.name.length - a.name.length);
  const parts: HighlightPart[] = [];
  let remaining = content;

  while (remaining.length > 0) {
    let earliestIdx = -1;
    let matchedProduct: Product | undefined;

    for (const product of sorted) {
      const patterns = [
        product.name,
        `${product.name} (${formatPrice(product.price, product.currency)})`,
        `${product.name} ($${product.price})`,
      ];

      for (const pattern of patterns) {
        const idx = remaining.indexOf(pattern);
        if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
          earliestIdx = idx;
          matchedProduct = product;
        }
      }
    }

    if (earliestIdx === -1 || !matchedProduct) {
      parts.push({ text: remaining });
      break;
    }

    if (earliestIdx > 0) {
      parts.push({ text: remaining.slice(0, earliestIdx) });
    }

    const matchLen = (() => {
      const priced = `${matchedProduct.name} (`;
      if (remaining.slice(earliestIdx).startsWith(priced)) {
        const close = remaining.slice(earliestIdx).indexOf(")");
        return close !== -1 ? close + 1 : matchedProduct.name.length;
      }
      return matchedProduct.name.length;
    })();

    parts.push({
      text: remaining.slice(earliestIdx, earliestIdx + matchLen),
      product: matchedProduct,
    });

    remaining = remaining.slice(earliestIdx + matchLen);
  }

  return parts;
}
