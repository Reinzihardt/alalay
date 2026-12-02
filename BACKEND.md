# Alalay — Backend, Database & Dual-Mode Sync Specification

## 1. Active OpenCode Plugins & Skills

- `opencode-supabase` (`/supabase` MCP + `supabase-postgres-best-practices`)
- `@tarquinen/opencode-dcp@latest` (context pruning during multi-file backend edits)
- `@dietrichgebert/ponytail` (run `/ponytail full`; keep code lean, zero unnecessary abstractions)
- Runtime: Supabase Postgres (RLS enabled) + single Hono Edge Function (`supabase/functions/make-server/index.ts`, deployed `--no-verify-jwt`).

## 2. Postgres Schema (`supabase/migrations/001_alalay_init.sql`)

1. `stores`: `id` (uuid pk), `owner_name` (text), `store_name` (text), `branch_name` (text default `'Cebu City Branch'`), `pin` (text default `'1234'`), `categories` (jsonb), `pinned_item_ids` (jsonb), `custom_items` (jsonb), `updated_at` (timestamptz).
2. `catalog_items`: `id` (text pk), `name` (text), `category` (text), `default_price` (numeric(10,2)).
3. `sales`: `id` (uuid pk), `store_id` (uuid fk -> stores), `item_name` (text), `category` (text), `amount` (numeric(10,2) > 0), `quantity` (int > 0), `payment_method` (`'Cash' | 'E-wallet'`), `created_at` (timestamptz). Index on `(store_id, created_at DESC)`.
4. `qr_passes`: `token` (text pk — 6-char uppercase alphanumeric, no `0/O/1/I`), `store_id` (uuid fk -> stores), `period_label` (`'Today' | 'Last 7 days'`), `shared_fields` (jsonb consent toggles), `summary_snapshot` (jsonb), `status` (`'pending' | 'confirmed' | 'expired'`), `branch_name` (text), `purpose` (text), `expires_at` (timestamptz — 5 mins from creation), `confirmed_at` (timestamptz), `created_at` (timestamptz).
5. `submissions`: `id` (uuid pk), `store_id` (uuid fk -> stores), `token` (text), `branch_name` (text), `purpose` (text), `summary_snapshot` (jsonb), `confirmed_at` (timestamptz). Index on `(store_id, confirmed_at DESC)`.

- Enable RLS on all 5 tables with full `service_role` access and clean demo read policies.

## 3. Idempotent Seed (`supabase/seed.sql` & `POST /api/demo/reset`)

- Demo Store UUID `00000000-0000-0000-0000-000000000001`: `Maria Santos`, `Maria's Sari-Sari Store`, PIN `'1234'`, 6 active categories, 6 pinned fast movers.
- 27 realistic Filipino sari-sari catalog items across 9 categories (`Beverages`, `Instant & canned`, `Staples`, `Snacks`, `Candies`, `Personal care`, `Household`, `Load & services`, `Others`).
- 12 sales dated today totaling `₱1,485.00` (`₱1,010.00` Cash / `₱475.00` E-wallet).

## 4. Hono Edge Function Endpoints (`/api/*`)

Return CORS headers (`Access-Control-Allow-Origin: *`, `GET, POST, PUT, OPTIONS`) and `{ ok: true, data }` / `{ ok: false, error }`:

- `GET /api/health`
- `POST /api/auth/demo` — Validates `{ role: 'owner' | 'staff', pin: '1234' }`.
- `GET /api/catalog` — Returns 27 catalog items.
- `GET /api/store-setup` & `PUT /api/store-setup` — Full setup object replacement (rejects partial payloads so nothing wipes `categories` or `custom_items`).
- `GET /api/sales` & `POST /api/sales` — List and create sales.
- `GET /api/dashboard` — Today/week totals, Cash vs. E-wallet split, transaction count.
- `POST /api/qr-passes` — Computes snapshot honoring `shared_fields` consent toggles, creates 6-char token expiring in 5 minutes.
- `GET /api/qr-passes/:token` — Case-insensitive lookup; auto-marks `expired` if past `expires_at`. Polled every 3s by Store Owner.
- `POST /api/qr-passes/:token/confirm` — Atomic confirmation (409 if already confirmed, 410 if expired), writes `submissions` receipt, returns confirmed receipt.
- `GET /api/submissions/latest` & `GET /api/profile` — Profile hub data.
- `POST /api/demo/reset` — Atomically clears demo store's sales/passes/submissions and re-seeds `₱1,485.00`.

## 5. Dual-Mode Sync Guarantee (`src/apiClient.js`)

Frontend calls `VITE_API_BASE_URL` when configured, and falls back automatically to `localStorage` + `BroadcastChannel('alalay-sync')` so two browser tabs on one laptop still sync QR confirmations live with zero internet.
