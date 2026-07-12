# FitFind — Production Deployment (Vercel + VPS)

| Component | Host | URL |
|-----------|------|-----|
| **Frontend** (Next.js) | Vercel + custom domain | `https://shopping-assistant-ten.vercel.app` / `https://shopping-assistant-ten.shop` |
| **Backend API** (Express) | VPS `103.179.45.111` | `http://103.179.45.111:4001` |
| **PostgreSQL** | VPS (same machine) | `localhost:5432` |
| **Pinecone** | Pinecone Cloud | Managed |
| **PayPal + USDT** | PayPal API + BSC | Merchant: `vantran19822025@gmail.com` |

---

## Architecture

```
┌─────────────────────────┐         ┌────────────────────────────────┐
│  Vercel (HTTPS)         │  HTTP   │  VPS 103.179.45.111             │
│  Next.js UI             │ ──────► │  FitFind API (:4001)            │
│  /api/* rewrites ───────┼────────►│    ├── PostgreSQL              │
│  (server-side proxy)    │         │    ├── Pinecone                │
└─────────────────────────┘         │    ├── Claude / OpenAI         │
                                    │    └── PayPal + Crypto         │
                                    └────────────────────────────────┘
```

**Why rewrites?** Vercel serves HTTPS. Direct browser calls to `http://103.179.45.111` cause mixed-content errors. Server-side rewrites avoid this — the browser only talks to Vercel.

---

## Part 1: VPS Setup (Backend + Database)

### 1.1 SSH and initial setup

```bash
ssh root@103.179.45.111
git clone <your-repo-url> /opt/fitfind
cd /opt/fitfind
bash deploy/vps-setup.sh
```

Save the PostgreSQL password printed by the setup script.

### 1.2 Configure backend environment

```bash
cd /opt/fitfind/backend
cp .env.example .env
nano .env
```

**Required `backend/.env` values:**

```env
PORT=4001
NODE_ENV=production
VPS_PUBLIC_URL=http://103.179.45.111:4001

CORS_ORIGINS=https://shopping-assistant-ten.vercel.app,https://shopping-assistant-ten.shop
ALLOW_VERCEL_ORIGINS=true

DATABASE_URL=postgresql://fitfind:1234@localhost:5432/fitfind
ADMIN_API_KEY=your_long_random_secret

ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
PINECONE_API_KEY=pcsk_...
PINECONE_INDEX=fitfind-products

PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_MODE=sandbox
PAYPAL_MERCHANT_EMAIL=vantran19822025@gmail.com

CRYPTO_WALLET_ADDRESS=0x33EB4bd4Fbb064B7B2d46E070cF34c56F5836F58
CRYPTO_CURRENCY=USDT
CRYPTO_NETWORK=BEP20
JPY_PER_USDT=150

FRONTEND_URL=https://shopping-assistant-ten.shop
```

### 1.3 Deploy backend

```bash
cd /opt/fitfind
bash deploy/vps-deploy.sh
```

This runs: `npm install` → `build` → `db:migrate` → `db:seed` → PM2 start.

### 1.4 Verify VPS

```bash
curl http://103.179.45.111:4001/health
```

Expected:

```json
{
  "status": "ok",
  "postgres": true,
  "featured": true,
  "paypal": true
}
```

### 1.5 Update backend (after code changes)

```bash
cd /opt/fitfind
git pull
bash deploy/vps-deploy.sh
```

---

## Part 2: Vercel Setup (Frontend)

### 2.1 Deploy

1. Push code to GitHub
2. [vercel.com](https://vercel.com) → **New Project** → import repo
3. Framework: **Next.js** (auto-detected)
4. Root directory: `/` (project root)

### 2.2 Environment variable (REQUIRED)

| Key | Value | Notes |
|-----|-------|-------|
| `BACKEND_URL` | `http://103.179.45.111:4001` | Vercel rewrites proxy to VPS |

**Do NOT set `NEXT_PUBLIC_API_URL`** — it causes mixed-content errors.

Apply to: **Production**, **Preview**, **Development**.

### 2.3 Deploy and get URL

After deploy, copy your URL (e.g. `https://fitfind-abc123.vercel.app`).

### 2.4 Update VPS with Vercel URL

```bash
# On VPS
nano /opt/fitfind/backend/.env
```

Set:

```env
CORS_ORIGINS=https://fitfind-abc123.vercel.app
FRONTEND_URL=https://fitfind-abc123.vercel.app
```

```bash
pm2 restart fitfind-api
```

---

## Part 3: Payments

### PayPal

1. PayPal credentials in `backend/.env`
2. `FRONTEND_URL` must match Vercel URL exactly
3. Return flow: Vercel `/checkout/success` → `POST /api/checkout/capture`

### USDT (BEP20)

1. Wallet `0x33EB4bd4Fbb064B7B2d46E070cF34c56F5836F58` configured in `.env`
2. Checkout at `/checkout/crypto` on Vercel
3. On-chain verification via BSC RPC on VPS

---

## Part 4: API Routes (via Vercel proxy)

| Browser path | Proxied to VPS |
|--------------|----------------|
| `/api/chat` | Chat + RAG streaming |
| `/api/cart` | Cart CRUD |
| `/api/checkout/*` | PayPal + Crypto |
| `/api/products` | Product catalog |
| `/api/analytics` | Event logging |
| `/api/featured` | Featured products cache |
| `/api/image-proxy` | Product image CDN proxy |
| `/health` | API health check |

---

## Part 5: Troubleshooting

| Issue | Fix |
|-------|-----|
| Demo mode banner / 502 on `.shop` | Backend down — SSH to VPS and run `pm2 status`; if empty run `cd backend && pm2 start ecosystem.config.js && pm2 save` |
| Demo mode banner | Set `BACKEND_URL=http://103.179.45.111:4001` on Vercel and redeploy (or `http://103.179.45.111` port 80) |
| CORS error | Add Vercel URL to `CORS_ORIGINS`; `ALLOW_VERCEL_ORIGINS=true` covers previews |
| Chat error | Check `ANTHROPIC_API_KEY`; `curl http://103.179.45.111:4001/health` |
| PayPal redirect wrong | `FRONTEND_URL` must match exact Vercel URL |
| PostgreSQL fail | Check `DATABASE_URL`; `systemctl status postgresql` |
| No product images | Run `npm run scrape:trending` on VPS |
| Admin seed 401 | Pass header `X-Admin-Key: <ADMIN_API_KEY>` |

---

## Part 6: Security Checklist

- [ ] Change PostgreSQL password from default
- [ ] Set `ADMIN_API_KEY` (protects `/api/admin/seed`)
- [ ] Use `PAYPAL_MODE=live` for real payments
- [ ] Add HTTPS to VPS (Certbot + Let's Encrypt) when ready
- [ ] Open port 4001 on VPS firewall for Vercel edge rewrites
- [ ] Never commit `.env` files to git

---

## Local Development

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
npm run dev

# Or both:
npm run dev:all
```

Local `.env`: `BACKEND_URL=http://localhost:4010` (local `npm run dev`; PM2 production uses :4001)
