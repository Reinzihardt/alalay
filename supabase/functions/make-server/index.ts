import { Hono } from 'npm:hono'
import { cors } from 'npm:hono/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'

const STORE_ID = '00000000-0000-0000-0000-000000000001'
const SETUP_COLS = 'id, owner_name, store_name, branch_name, categories, pinned_item_ids, custom_items, metadata, updated_at'
const PERIODS = ['Today', 'Last 7 days']
const METHODS = ['Cash', 'E-wallet']
const FIELDS = ['store_name', 'owner_name', 'total_sales', 'payment_split', 'transaction_count', 'top_items']
const TOKEN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I
const DAY = 864e5
const PHT = 8 * 36e5 // Asia/Manila, no DST

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}
const fail = (status: number, message: string): never => {
  throw new HttpError(status, message)
}
const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}
const isObj = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const metaOf = (v: unknown) => (v === undefined ? undefined : isObj(v) ? v : fail(400, 'metadata must be an object'))
const round = (n: number) => Math.round(n * 100) / 100

const dayStart = () => Math.floor((Date.now() + PHT) / DAY) * DAY - PHT
const sinceIso = (period: string) => new Date(period === 'Today' ? dayStart() : dayStart() - 6 * DAY).toISOString()

async function body(c: { req: { json: () => Promise<unknown> } }, optional = false): Promise<Row> {
  try {
    const b = await c.req.json()
    if (isObj(b)) return b
  } catch { /* fall through */ }
  return optional ? {} : fail(400, 'Expected a JSON object body')
}

function summarize(rows: Row[]) {
  const t = { total: 0, cash: 0, ewallet: 0, transactions: rows.length }
  for (const r of rows) {
    const a = Number(r.amount)
    t.total += a
    if (r.payment_method === 'Cash') t.cash += a
    else t.ewallet += a
  }
  return { total: round(t.total), cash: round(t.cash), ewallet: round(t.ewallet), transactions: t.transactions }
}

function topItems(rows: Row[]) {
  const qty = new Map<string, number>()
  for (const r of rows) qty.set(r.item_name, (qty.get(r.item_name) ?? 0) + Number(r.quantity))
  return [...qty].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([item_name, quantity]) => ({ item_name, quantity }))
}

async function salesSince(iso: string) {
  return must(await db.from('sales').select('*').eq('store_id', STORE_ID).gte('created_at', iso)) as Row[]
}

async function dashboard() {
  const week = await salesSince(sinceIso('Last 7 days'))
  const start = dayStart()
  const today = week.filter((r) => Date.parse(r.created_at) >= start)
  return { today: summarize(today), week: summarize(week) }
}

async function getStore(cols: string) {
  return must(await db.from('stores').select(cols).eq('id', STORE_ID).single()) as Row
}

function token() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return [...bytes].map((b) => TOKEN_CHARS[b % TOKEN_CHARS.length]).join('')
}

const api = new Hono()

api.get('/health', (c) => c.json({ ok: true, data: { status: 'ok', time: new Date().toISOString() } }))

api.post('/auth/demo', async (c) => {
  const { role, pin } = await body(c)
  if (role !== 'owner' && role !== 'staff') fail(400, "role must be 'owner' or 'staff'")
  const store = await getStore('id, store_name, owner_name, branch_name, pin')
  if (pin !== store.pin) fail(401, 'Incorrect PIN')
  return c.json({
    ok: true,
    data: { role, store_id: store.id, store_name: store.store_name, owner_name: store.owner_name, branch_name: store.branch_name },
  })
})

api.get('/catalog', async (c) => {
  const rows = must(await db.from('catalog_items').select('*').order('category').order('name'))
  return c.json({ ok: true, data: rows })
})

api.get('/store-setup', async (c) => c.json({ ok: true, data: await getStore(SETUP_COLS) }))

api.put('/store-setup', async (c) => {
  const b = await body(c)
  const owner_name = str(b.owner_name)
  const store_name = str(b.store_name)
  if (!owner_name || !store_name) fail(400, 'owner_name and store_name are required')
  for (const k of ['categories', 'pinned_item_ids', 'custom_items']) {
    if (!Array.isArray(b[k])) fail(400, `${k} is required and must be an array (full setup payload only)`)
  }
  const patch: Row = {
    owner_name,
    store_name,
    categories: b.categories,
    pinned_item_ids: b.pinned_item_ids,
    custom_items: b.custom_items,
    updated_at: new Date().toISOString(),
  }
  const branch = str(b.branch_name)
  if (branch) patch.branch_name = branch
  const meta = metaOf(b.metadata)
  if (meta) patch.metadata = meta
  const row = must(await db.from('stores').update(patch).eq('id', STORE_ID).select(SETUP_COLS).single())
  return c.json({ ok: true, data: row })
})

api.get('/sales', async (c) => {
  const limit = Math.min(Math.max(Math.trunc(Number(c.req.query('limit'))) || 100, 1), 500)
  const period = c.req.query('period')
  let q = db.from('sales').select('*').eq('store_id', STORE_ID)
  if (period === 'today') q = q.gte('created_at', sinceIso('Today'))
  else if (period === 'week') q = q.gte('created_at', sinceIso('Last 7 days'))
  const rows = must(await q.order('created_at', { ascending: false }).limit(limit))
  return c.json({ ok: true, data: rows })
})

api.post('/sales', async (c) => {
  const b = await body(c)
  const item_name = str(b.item_name)
  const category = str(b.category)
  const amount = Number(b.amount)
  const quantity = Number(b.quantity)
  if (!item_name || !category) fail(400, 'item_name and category are required')
  if (!(amount > 0)) fail(400, 'amount must be greater than 0')
  if (!Number.isInteger(quantity) || quantity <= 0) fail(400, 'quantity must be a positive integer')
  if (!METHODS.includes(b.payment_method)) fail(400, "payment_method must be 'Cash' or 'E-wallet'")
  const row = must(
    await db.from('sales')
      .insert({
        store_id: STORE_ID,
        item_name,
        category,
        amount: round(amount),
        quantity,
        payment_method: b.payment_method,
        metadata: metaOf(b.metadata) ?? {},
      })
      .select('*')
      .single(),
  )
  return c.json({ ok: true, data: row }, 201)
})

api.get('/dashboard', async (c) => c.json({ ok: true, data: await dashboard() }))

api.post('/qr-passes', async (c) => {
  const b = await body(c)
  if (!PERIODS.includes(b.period_label)) fail(400, "period_label must be 'Today' or 'Last 7 days'")
  if (b.shared_fields !== undefined && !isObj(b.shared_fields)) fail(400, 'shared_fields must be an object')
  const shared = Object.fromEntries(FIELDS.map((k) => [k, b.shared_fields?.[k] === true]))

  const store = await getStore('store_name, owner_name, branch_name')
  const rows = await salesSince(sinceIso(b.period_label))
  const t = summarize(rows)
  const snapshot: Row = { period_label: b.period_label }
  if (shared.store_name) snapshot.store_name = store.store_name
  if (shared.owner_name) snapshot.owner_name = store.owner_name
  if (shared.total_sales) snapshot.total_sales = t.total
  if (shared.payment_split) Object.assign(snapshot, { cash_total: t.cash, ewallet_total: t.ewallet })
  if (shared.transaction_count) snapshot.transaction_count = t.transactions
  if (shared.top_items) snapshot.top_items = topItems(rows)

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await db.from('qr_passes')
      .insert({
        token: token(),
        store_id: STORE_ID,
        period_label: b.period_label,
        shared_fields: shared,
        summary_snapshot: snapshot,
        branch_name: str(b.branch_name) ?? store.branch_name,
        purpose: str(b.purpose) ?? null,
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        metadata: metaOf(b.metadata) ?? {},
      })
      .select('*')
      .single()
    if (!error) return c.json({ ok: true, data }, 201)
    if (error.code !== '23505') throw new Error(error.message) // retry only on token collision
  }
  return fail(500, 'Could not allocate a unique token')
})

api.get('/qr-passes/:token', async (c) => {
  const t = c.req.param('token').toUpperCase()
  must(
    await db.from('qr_passes').update({ status: 'expired' })
      .eq('token', t).eq('status', 'pending').lte('expires_at', new Date().toISOString()),
  )
  const row = must(await db.from('qr_passes').select('*').eq('token', t).maybeSingle())
  if (!row) fail(404, 'QR pass not found')
  return c.json({ ok: true, data: row })
})

api.post('/qr-passes/:token/confirm', async (c) => {
  const b = await body(c, true)
  const r = must(
    await db.rpc('confirm_qr_pass', {
      p_token: c.req.param('token'),
      p_branch_name: str(b.branch_name) ?? null,
      p_purpose: str(b.purpose) ?? null,
      p_metadata: metaOf(b.metadata) ?? {},
    }),
  ) as Row
  if (r.code === 404) fail(404, 'QR pass not found')
  if (r.code === 409) fail(409, 'QR pass already confirmed')
  if (r.code === 410) fail(410, 'QR pass expired')
  return c.json({ ok: true, data: { ...r.pass, submission: r.submission } })
})

async function latestSubmission() {
  return must(
    await db.from('submissions').select('*').eq('store_id', STORE_ID)
      .order('confirmed_at', { ascending: false }).limit(1).maybeSingle(),
  )
}

api.get('/submissions/latest', async (c) => c.json({ ok: true, data: await latestSubmission() }))

api.get('/profile', async (c) => {
  const [store, latest, dash, count] = await Promise.all([
    getStore(SETUP_COLS),
    latestSubmission(),
    dashboard(),
    db.from('submissions').select('id', { count: 'exact', head: true }).eq('store_id', STORE_ID),
  ])
  if (count.error) throw new Error(count.error.message)
  return c.json({
    ok: true,
    data: {
      store,
      latest_submission: latest,
      stats: { today_total: dash.today.total, week_total: dash.week.total, submissions: count.count ?? 0 },
    },
  })
})

api.post('/demo/reset', async (c) => {
  const { error } = await db.rpc('reset_demo_store')
  if (error) throw new Error(`${error.message} (apply supabase/seed.sql first)`)
  return c.json({ ok: true, data: await dashboard() })
})

const app = new Hono()
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))
app.route('/make-server/api', api)
app.route('/api', api)
app.notFound((c) => c.json({ ok: false, error: 'Not found' }, 404))
app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ ok: false, error: err.message }, err.status as 400)
  console.error(err)
  return c.json({ ok: false, error: err.message || 'Internal error' }, 500)
})

Deno.serve(app.fetch)
