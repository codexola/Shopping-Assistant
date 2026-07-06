"use client";

import { useEffect, useState } from "react";
import { proxiedImageUrl } from "@/lib/images";

interface StaticImageProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * CSS background-image — no <img> tag, so browser extensions
 * cannot inject data-xblocker / visibility:hidden (hydration-safe).
 */
export function StaticImage({ src, alt, className }: StaticImageProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={className}
      style={{
        backgroundImage: `url('${src}')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

interface ClientImageProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * External product images — rendered only after client mount
 * to avoid SSR/client mismatches from extensions or lazy-load attrs.
 */
export function ClientImage({ src, alt, className }: ClientImageProps) {
  const [mounted, setMounted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const resolvedSrc = proxiedImageUrl(src) ?? src;

  if (!mounted) {
    return <div className={className} aria-hidden />;
  }

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`${className ?? ""} flex items-center justify-center bg-gradient-to-br from-sky/30 to-navy/20`}
        aria-label={alt}
      >
        <span className="text-2xl">🛍️</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      suppressHydrationWarning
      onError={() => setFailed(true)}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}
