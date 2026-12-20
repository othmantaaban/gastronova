# GastroNova API

Backend for **GastroNova**, an e-commerce platform for commercial bakery/pastry machines (waffle & mould presses, cake smoothing turntables, coating pans, tempering machines) and interchangeable baking moulds.

**Stack:** TypeScript (strict) · Medusa v2 (commerce core) · Express (custom API layer, mounted at `/api`) · PostgreSQL · Zod validation · JWT (access + rotating refresh tokens) · RBAC (`admin` / `staff` / `client`) · Helmet · CORS · rate limiting.

## Architecture

```
HTTP ─▶ Medusa server (Express)
          └─ /api  ─▶ src/api/router.ts            (Helmet · CORS · rate limit · JSON)
                        └─ routes ─▶ validate (Zod) ─▶ authenticate (JWT) ─▶ authorize (RBAC)
                                       └─▶ controllers ─▶ services ─▶ Medusa modules / workflows / SQL
```

| Folder | Responsibility |
|---|---|
| `src/api` | Express router + per-module route files; `middlewares.ts` is the single bridge that mounts the router in Medusa |
| `src/controllers` | HTTP in/out only (parse validated input, shape response) |
| `src/services` | Business logic (auth, accounts, products, clients, orders, dashboard) |
| `src/middlewares` | `authenticate`, `authorize` (RBAC), `validate` (Zod), security, central error handler |
| `src/validators` | Zod schemas per module |
| `src/types`, `src/utils`, `src/config` | Shared types, helpers (errors, http, db, crypto), env/commerce config |
| `src/medusa/modules/gastronova` | Custom Medusa module: client profiles, order records + status history, mould compatibility, refresh sessions, reset tokens (+ migrations) |
| `src/medusa/workflows` | Medusa workflows with compensation: `register-client`, `create-order` (price → order → stock deduction → record), `transition-order-status` (validated state machine; cancel restores stock) |
| `src/scripts/seed.ts` | Idempotent seed (regions, categories, machines, moulds, compatibility, users, clients, 13 orders) |

Medusa's admin dashboard is disabled; staff/admin use this API.

## Setup

Requirements: Node ≥ 20, PostgreSQL ≥ 14.

```bash
cp .env.example .env            # edit DATABASE_URL and the JWT secrets
createdb gastronova             # or: psql -c 'CREATE DATABASE gastronova;'
npm install
npm run db:migrate              # Medusa core + GastroNova module migrations
npm run seed                    # sample data (safe to re-run)
npm run dev                     # http://localhost:9000  (health: GET /api/health)
```

Production: `npm run build && npm run start` (set `NODE_ENV=production`; secrets must be ≥ 32 chars and differ — startup fails otherwise). Use Redis-backed event bus/locking modules in production (Medusa warns about the local ones).

After changing models in `src/medusa/modules/gastronova/models`: `npm run db:generate && npm run db:migrate`.

## Run with Docker (no Node/Postgres install needed)

```bash
docker compose up --build            # postgres + api; migrates and seeds automatically
docker compose --profile tools up    # same + pgAdmin on http://localhost:5050
docker compose down                  # stop (data kept)   |   docker compose down -v   # stop and wipe data
```

API: `http://localhost:9000/api/health`. Postgres is published on host port **5433** (avoids clashing with a local Postgres).
Override anything (ports, secrets, `SEED_ON_START=false`, ...) with a `.env` file next to `docker-compose.yml`.
**Change the four secrets** (`JWT_SECRET`, `COOKIE_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) before any real deployment.

### Seed accounts (password `Passw0rd!Gastro`)

| Role | Email |
|---|---|
| admin | `admin@gastronova.test` |
| staff | `staff@gastronova.test` |
| client | `camille@boulangerie-laurent.test` (also `youssef@patisserie-atlas.test`, `lucia@dulces-martin.test`, `dana@whitfield-sweets.test`) |

## API documentation & testing

- **[docs/API.md](docs/API.md)** — every endpoint, access rule, request body and a real captured response
- **[docs/gastronova.postman_collection.json](docs/gastronova.postman_collection.json)** — import into Postman/Insomnia; run the three *Login* requests first
- **[docs/curl-examples.sh](docs/curl-examples.sh)** — runnable curl for each endpoint
- `npm run test:smoke` — exercises every endpoint (incl. 401/403/404/409/422 paths) against a running server; `npm run docs:build` regenerates the docs from real responses

## Design notes

- **Auth:** credentials live in Medusa's auth module (`emailpass`, scrypt). Login issues a 15-min access JWT and a 7-day refresh JWT; refresh tokens are stored server-side, **rotated on every use**, and reuse of a rotated token revokes the whole family. Logout, password change/reset and client deactivation revoke sessions. Forgot-password never reveals whether an email exists; in non-production the reset token is returned as `dev_token` (no email provider is wired — subscribe to `gastronova.password_reset.requested` to send mail).
- **Clients ↔ customers:** a client is a Medusa `customer` + a `client_profile` (B2B data, tags, notes, status). Registration is one compensated workflow.
- **Catalogue:** machines and moulds are Medusa products; moulds are products in the `moulds` category tree. Specs live in `metadata.specs` + native dimensions/weight/material. Compatibility is a many-to-many (`mould_compatibility`).
- **Orders:** prices always come from Medusa's pricing module (never the client); stock is checked/deducted atomically with rollback; every transition is validated (`pending → confirmed → processing → shipped → delivered`, `cancelled`, `refunded`), written to an append-only history and emits `gastronova.order.status_changed`. Cancelling returns stock. Shipping requires a tracking number.
- **Dashboard:** SQL aggregates over the order snapshots, per currency (no FX mixing).

## Known limitations / next steps

- No payment provider or transactional email is wired (Medusa `pp_system_default`; order creation = invoice-style B2B flow). Add Stripe/bank-transfer + a notification provider as needed.
- Shipping is a configurable flat rate with a free-shipping threshold (`SHIPPING_FLAT_RATE`, `FREE_SHIPPING_THRESHOLD`); replace with carrier rates if required. Tax is not calculated (prices are tax-inclusive).
- Image endpoints store **metadata/URLs**; file upload (S3/local file module) is not included.
- Access tokens are stateless (≤ 15 min after logout/deactivation); lower `ACCESS_TOKEN_TTL` if that window is too long.
