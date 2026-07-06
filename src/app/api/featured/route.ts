import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { NextResponse } from "next/server";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

interface FeaturedCache {
  updatedAt: string;
  categories: { slug: string; products: { imageUrl?: string }[] }[];
  lastScheduledRun?: string | null;
}

function loadLocalFeatured(): FeaturedCache | null {
  const paths = [
    join(process.cwd(), "public", "data", "featured-cache.json"),
    join(process.cwd(), "backend", "data", "featured-cache.json"),
  ];

  for (const filePath of paths) {
    try {
      if (!existsSync(filePath)) continue;
      const data = JSON.parse(readFileSync(filePath, "utf-8")) as FeaturedCache;
      if (data.categories?.length > 0) {
        return { ...data, lastScheduledRun: data.lastScheduledRun ?? null };
      }
    } catch {
      // try next path
    }
  }
  return null;
}

function countImages(data: FeaturedCache | null): number {
  if (!data) return 0;
  return data.categories.reduce(
    (n, c) => n + c.products.filter((p) => p.imageUrl).length,
    0
  );
}

export async function GET() {
  const local = loadLocalFeatured();
  let remote: FeaturedCache | null = null;

  try {
    const res = await fetch(`${BACKEND_URL}/api/featured`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      remote = (await res.json()) as FeaturedCache;
    }
  } catch {
    // backend unavailable
  }

  if (remote && remote.categories?.length > 0) {
    if (local && countImages(local) > countImages(remote)) {
      return NextResponse.json({ ...local, lastScheduledRun: remote.lastScheduledRun ?? null });
    }
    return NextResponse.json(remote);
  }

  if (local) return NextResponse.json(local);

  return NextResponse.json({
    updatedAt: new Date().toISOString(),
    categories: [],
    lastScheduledRun: null,
  });
}
