import express from "express";
import cors from "cors";
import { config } from "./config";
import { isAllowedOrigin } from "./middleware/cors";
import { sessionMiddleware } from "./middleware/session";
import healthRouter from "./routes/health";
import productsRouter from "./routes/products";
import chatRouter from "./routes/chat";
import cartRouter from "./routes/cart";
import checkoutRouter from "./routes/checkout";
import analyticsRouter from "./routes/analytics";
import adminRouter from "./routes/admin";
import scrapeRouter from "./routes/scrape";
import featuredRouter from "./routes/featured";
import imageProxyRouter from "./routes/imageProxy";
import { startTrendingScheduler } from "./scrapers/trendingScraper";

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        console.warn(`[cors] Blocked origin: ${origin}`);
        callback(new Error(`CORS blocked: ${origin}`));
      }
    },
    credentials: true,
    exposedHeaders: ["X-Session-Id"],
  })
);

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    name: "FitFind API",
    version: "1.0.0",
    vps: config.vpsPublicUrl,
    endpoints: [
      "GET  /health",
      "GET  /api/products",
      "POST /api/chat",
      "GET  /api/featured",
      "GET  /api/image-proxy",
      "POST /api/featured/refresh",
      "GET  /api/scrape/marketplaces",
      "GET  /api/cart",
      "POST /api/checkout/create",
      "POST /api/checkout/capture",
    ],
  });
});

app.use("/health", healthRouter);
app.use("/api/featured", featuredRouter);
app.use("/api/image-proxy", imageProxyRouter);
app.use("/api/admin", adminRouter);

app.use(sessionMiddleware);

app.use("/api/products", productsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/cart", cartRouter);
app.use("/api/checkout", checkoutRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/scrape", scrapeRouter);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
);

app.listen(config.port, "0.0.0.0", () => {
  console.log(`FitFind API running on http://0.0.0.0:${config.port}`);
  console.log(`VPS public URL: ${config.vpsPublicUrl}`);
  console.log(`PayPal merchant: ${config.paypalMerchantEmail}`);
  console.log(`CORS origins: ${config.corsOrigins.join(", ")}`);
  startTrendingScheduler();
});

process.on("unhandledRejection", (reason) => {
  console.error("[api] Unhandled rejection:", reason);
});
