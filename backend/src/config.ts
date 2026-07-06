import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? "4000", 10),
  nodeEnv: process.env.NODE_ENV ?? "development",
  vpsPublicUrl: process.env.VPS_PUBLIC_URL ?? "http://103.179.45.111",
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()),
  databaseUrl: process.env.DATABASE_URL ?? "postgresql://fitfind:fitfind@localhost:5432/fitfind",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-20250514",
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
  pineconeApiKey: process.env.PINECONE_API_KEY ?? "",
  pineconeIndex: process.env.PINECONE_INDEX ?? "fitfind-products",
  pineconeNamespace: process.env.PINECONE_NAMESPACE ?? "products",
  paypalClientId: process.env.PAYPAL_CLIENT_ID ?? "",
  paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET ?? "",
  paypalMode: (process.env.PAYPAL_MODE ?? "sandbox") as "sandbox" | "live",
  paypalMerchantEmail: process.env.PAYPAL_MERCHANT_EMAIL ?? "vantran19822025@gmail.com",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  adminApiKey: process.env.ADMIN_API_KEY ?? "",
  /** Allow any *.vercel.app origin in production (preview + production deploys) */
  allowVercelOrigins: process.env.ALLOW_VERCEL_ORIGINS !== "false",
  cryptoWalletAddress:
    process.env.CRYPTO_WALLET_ADDRESS ?? "0x33EB4bd4Fbb064B7B2d46E070cF34c56F5836F58",
  cryptoCurrency: process.env.CRYPTO_CURRENCY ?? "USDT",
  cryptoNetwork: process.env.CRYPTO_NETWORK ?? "BEP20",
  jpyPerUsdt: parseFloat(process.env.JPY_PER_USDT ?? "150"),
};
