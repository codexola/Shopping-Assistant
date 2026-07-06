# FitFind — AI Shopping Assistant (Full Stack)

RAG-powered e-commerce chat for Japan & Vietnam marketplaces with **Claude AI**, **Pinecone**, **PostgreSQL**, **PayPal**, and **USDT (BEP20)** checkout.

## Architecture

| Component | Host |
|-----------|------|
| Frontend (Next.js) | **Vercel** |
| Backend API (Express) | **VPS** `103.179.45.111` |
| PostgreSQL | **VPS** (same machine) |
| PayPal + USDT | PayPal API + BSC |

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for full Vercel + VPS setup.

## Quick Deploy

**Vercel** — set `BACKEND_URL=http://103.179.45.111` (do not set `NEXT_PUBLIC_API_URL`)

**VPS** — `bash deploy/vps-setup.sh` then `bash deploy/vps-deploy.sh`

## Quick Start (Local)

```bash
# Backend
cd backend && cp .env.example .env && npm install
npm run db:migrate && npm run db:seed && npm run dev

# Frontend (new terminal)
cp .env.example .env.local && npm install && npm run dev
```

## Features

- Intercom-style chat UI with streaming responses
- RAG pipeline: query rewrite → Pinecone hybrid search → LLM rerank → Claude
- PostgreSQL product catalog, cart, orders, analytics
- PayPal checkout with automatic payment capture
- Product highlighting in chat messages
- Conversation memory (last 5 messages)
- Session-based cart (no auth required for demo)

## Project Structure

```
├── src/                  # Next.js frontend (Vercel)
├── backend/              # Express API (VPS)
│   ├── src/rag/          # Pinecone, hybrid search, Claude
│   ├── src/routes/       # API endpoints
│   ├── src/db/           # PostgreSQL schema + migrations
│   └── src/services/     # PayPal, cart, orders
├── data/products.json    # Seed catalog (25 products)
├── deploy/               # VPS setup scripts
└── DEPLOYMENT.md         # Full deployment guide
```

## Environment Variables

**Frontend** (`.env.local`):
- `NEXT_PUBLIC_API_URL` — VPS backend URL

**Backend** (`backend/.env`):
- `DATABASE_URL`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`
- `PINECONE_API_KEY`, `PINECONE_INDEX`
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_MERCHANT_EMAIL`
- `CORS_ORIGINS`, `FRONTEND_URL`

## API Endpoints (VPS)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| POST | `/api/chat` | RAG chat (SSE stream) |
| GET | `/api/products` | Product catalog |
| GET/POST | `/api/cart` | Cart management |
| POST | `/api/checkout/create` | Create PayPal order |
| POST | `/api/checkout/capture` | Capture payment |
| POST | `/api/analytics` | Log events |
