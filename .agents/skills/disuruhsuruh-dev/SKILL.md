---
name: disuruhsuruh-dev
description: Project engineering standard for disuruhsuruh v2 (React Vite frontend, Express PostgreSQL backend, 14-table 3NF schema, AE price/chatbot proxy, and Cloudflare security guardrails). Use whenever scaffolding, refactoring, adding API routes, writing DB migrations, or editing Customer, Admin, or Mitra UI in this repository.
---

# disuruhsuruh Engineering Standard (v2)

Authoritative guide for building and refactoring the disuruhsuruh Samarinda platform (Asah Capstone Full-Stack real case).

## Context Pointers

- Database schema (14 tables, enums, ERD, indexes): read `docs/database-v2.md` before writing migrations, repositories, or validators.
- Visual tokens and brand identity: read `design.md` before creating or restyling UI components.
- UI/UX audits, mobile layouts, accessibility, and design changes: use [disuruhsuruh-ui-ux](../disuruhsuruh-ui-ux/SKILL.md) alongside these engineering standards.
- Cloud deployment setup (Neon, Render, Vercel): read `docs/deployment-guide.md` when updating env vars or deploy configs.

## 1. Repository & Folder Layout

Maintain a decoupled monorepo with clear boundaries:

- `client/src/`:
  - `app/`: `App.jsx`, route definitions, and role guards (`Admin`, `Mitra`).
  - `components/ui/`: Radix UI primitives (`Dialog`, `ConfirmDialog`, `Tabs`, `Select`, `Button`).
  - `components/layout/`: shared shell (`Navbar`, `Footer`, `StickyBottomBar`).
  - `contexts/`: `AuthContext.jsx`, `OrderContext.jsx` (shared cross-tree state only; keep local state local).
  - `features/`: domain modules (`landing/`, `order/`, `tracking/`, `admin/`, `mitra/`, `chatbot/`).
  - `hooks/`: reusable non-visual logic (`useAuth.js`, `usePolling.js`, `useAudioAlert.js`).
  - `services/`: HTTP & external clients (`api.js`, `osrm.js`, `geocoding.js`).
  - `utils/`: pure helpers (`formatRupiah`, `geo`, `waLink`) and `samarinda-districts.geojson`.
- `server/src/`:
  - `config/`: validated env loader (`env.js`) and PostgreSQL pool (`database.js`).
  - `db/`: versioned SQL migrations (`migrations/001_...sql`) and dummy-only `seed.js`.
  - `exceptions/`: `ClientError`, `InvariantError`, `AuthenticationError`, `AuthorizationError`, `NotFoundError`.
  - `middlewares/`: `authenticate`, `authorizeRole`, `validate` (Joi), `rateLimit`, `errorHandler`.
  - `validators/`: Joi schemas per domain (`auth`, `user`, `order`, `pricing`, `chat`, `refund`).
  - `routes/`: thin route maps under `/api/v1/*`.
  - `controllers/`: thin HTTP handlers (read request -> call service -> return JSON).
  - `services/`: business rules, pricing fallback, AE prediction/chatbot proxies, Midtrans QRIS.
  - `repositories/`: parameterized SQL queries only (no HTTP objects).
  - `utils/`: `fieldEncryption` (AES-256-GCM), `masking`, `geo` (Point-in-Polygon), `csv`.

## 2. Code Hygiene & Anti-AI-Slop

- Keep every source file focused and under 250 lines; split large forms, maps, or controllers into cohesive modules.
- Write comments only to explain non-obvious technical intent (*why*), and remove decorative JSX section banners or narrating comments (*what*).
- Ship only functional controls and routes; omit dead buttons, stub handlers, or "coming soon" views.
- Extract repeated React effects (polling intervals, Web Audio alerts, auth headers) into `hooks/` or `services/`.
- Keep all seed and test fixtures strictly synthetic (never store real customer phone numbers or private PII in the repo).

## 3. PostgreSQL & Database Engineering (3NF)

- Follow the 14-table Class Table Inheritance schema in `docs/database-v2.md`.
- Store Customer initial inputs (`phase = 'initial'`) and Mitra field updates (`phase = 'actual'`) as separate rows enforced by `UNIQUE (order_id, phase)` on subtype tables (`order_deliveries`, `order_shoppings`, `order_house_cleanings`, `order_tank_cleanings`).
- Manage schema evolution strictly via numbered SQL migration files; avoid destructive edits to live tables.
- Use parameterized queries (`$1`, `$2`) everywhere; never interpolate user input into SQL strings.
- Wrap multi-table mutations (order creation, finalization + QRIS creation, COD completion, refund completion) in explicit transactions (`BEGIN ... COMMIT / ROLLBACK`).
- Enforce atomic state transitions directly in SQL (`UPDATE orders SET ... WHERE id = $1 AND status = $2`).
- Enforce Mitra data isolation directly in SQL (`WHERE id = $1 AND mitra_id = $2`).

## 4. Backend Standards (Asah + Security)

- **Error hierarchy**: throw `InvariantError` (400), `AuthenticationError` (401), `AuthorizationError` (403), or `NotFoundError` (404), all extending `ClientError`, and map them in one centralized `errorHandler`.
- **Validation**: validate every `req.body`, `req.params` (including UUID format), and `req.query` with Joi before reaching controllers.
- **Authentication (`users` + `authentications`)**:
  - Hash passwords with `bcrypt` (cost >= 10). Never expose public registration for `ADMIN` or `MITRA`.
  - Issue short-lived Access Tokens (`15m`) and Refresh Tokens (`7d`) signed with separate secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`), pinned `algorithms: ['HS256']`, and bound `iss` + `role`.
  - Store refresh tokens hashed in `authentications`; rotate on refresh; delete all tokens for a user on logout, password reset, or account deactivation (`is_active = false`), and verify `is_active` on refresh.
- **Role boundaries**: `/api/v1/admin/*` requires `role === 'ADMIN'`; `/api/v1/mitra/*` requires `role === 'MITRA'` plus order ownership check.
- **Cloudflare security baseline**:
  - Use `helmet` and exact CORS origin allowlist in production (never `*` with `credentials: true`).
  - Apply tiered rate limits on login, order creation, tracking mutations, and AI/chatbot endpoints.
  - Compute and verify prices server-side only; never trust raw price totals sent from Customer or Mitra clients.
  - Bind critical confirmation endpoints to `order_id`, `expected_status`, and `expected_price` to prevent stale approvals or double-clicks.
  - Treat all AE model/chatbot responses as untrusted input: validate numeric bounds (`Number.isFinite`, `>= 0`), enforce a 3-second timeout with graceful fallback (`is_fallback = true`), and log every call to `ai_inference_logs` or `chat_messages`.
  - Encrypt refund account number and holder name with AES-256-GCM; keep CSV exports and logs free of password hashes, token hashes, API keys, and plaintext bank accounts.
  - Verify Midtrans webhooks with `crypto.timingSafeEqual` on SHA-512 signatures and disable payment mock when `NODE_ENV=production`.
  - Generate `nano_id` with at least 12 alphanumeric characters and mask PII on public `/track/:nanoId` responses.

## 5. Frontend Standards (React + Radix UI + UX Rules)

- Build modals, confirmation dialogs, tabs, and dropdowns on real Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-select`) wrapped in `components/ui/`.
- Preserve the warm light visual identity (`#FAF7F2` background, `bg-white`, `stone-*`, `brand/orange` accents) across Customer, Admin, and Mitra views.
- Guard every critical action (Assign Mitra, Reject Order, Start Job, Match Initial Order, Submit Price Adjustment, Approve/Override Final Price, Confirm COD Cash Received, Reset/Disable Account, Complete Refund) with a `ConfirmDialog` (Ya/Tidak) displaying the exact target and amount.
- Show an upfront price-change disclaimer before order submission and a before-vs-after price/variable comparison card with adjustment reason on `/track/:nanoId`.
- Restrict `COD <-> QRIS` payment switching to the Customer tracking page while `status === 'AWAITING_PAYMENT'` and `payment_status === 'UNPAID'`.
- Render AE chatbot messages as plain escaped text (zero `dangerouslySetInnerHTML` or `innerHTML`); validate external links (`https://` only) and add `rel="noopener noreferrer"` to `target="_blank"`.
- Clear all stored tokens and auth state on logout.
- Validate pickup/dropoff pins against the local Kota Samarinda 10-district GeoJSON polygon (Point-in-Polygon) and auto-populate the district selector.

## 6. Verification & Git Discipline

- Work exclusively on feature branches (for example `iki`); never commit unverified work directly to `main`.
- Keep `.env` files ignored (`**/.env*`, `!**/.env.example`) and check `git diff --cached --name-only` before committing.
- A task is complete only after `npm --prefix server test` passes and `npm --prefix client run build` exits 0 with observed output.
