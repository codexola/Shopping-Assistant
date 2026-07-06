import { Router, Request, Response } from "express";

const router = Router();

const ALLOWED_HOSTS = [
  "m.media-amazon.com",
  "images-na.ssl-images-amazon.com",
  "tshop.r10s.jp",
  "thumbnail.image.rakuten.co.jp",
  "item-shopping.c.yimg.jp",
  "shopping.c.yimg.jp",
  "image.rakuten.co.jp",
  "static.mercdn.net",
  "img.ltwebstatic.com",
  "down-vn.img.susercontent.com",
  "laz-img-cdn.alicdn.com",
  "salt.tikicdn.com",
];

router.get("/", async (req: Request, res: Response) => {
  const rawUrl = req.query.url as string | undefined;
  if (!rawUrl) {
    res.status(400).json({ error: "url parameter required" });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: "Invalid URL" });
    return;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    res.status(400).json({ error: "Invalid protocol" });
    return;
  }

  const allowed = ALLOWED_HOSTS.some(
    (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
  );
  if (!allowed) {
    res.status(403).json({ error: "Host not allowed" });
    return;
  }

  try {
    const upstream = await fetch(parsed.href, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
        Referer: `${parsed.origin}/`,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    });

    if (!upstream.ok) {
      res.status(502).json({ error: `Upstream returned ${upstream.status}` });
      return;
    }

    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
    const buffer = Buffer.from(await upstream.arrayBuffer());

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(buffer);
  } catch (err) {
    res.status(502).json({ error: (err as Error).message });
  }
});

export default router;
