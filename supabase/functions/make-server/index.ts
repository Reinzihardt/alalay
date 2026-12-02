import { Hono } from 'npm:hono'
import { cors } from 'npm:hono/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'

const STORE_ID = '00000000-0000-0000-0000-000000000001'
const SETUP_COLS = 'id, owner_name, store_name, branch_name, categories, pinned_item_ids, custom_items, metadata, updated_at'
const PERIODS = ['Today', 'Last 7 days']
const METHODS = ['Cash', 'E-wallet']
const FIELDS = ['store_name', 'owner_name', 'total_sales', 'payment_split', 'transaction_count', 'top_items'] as const
const OPTIONAL_CONSENT_FIELDS = ['share_analytics', 'share_rewards_info'] as const
const TOKEN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I
const DAY = 864e5
const PHT = 8 * 36e5 // Asia/Manila, no DST

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>

interface QrConsent {
  store_name: boolean
  owner_name: boolean
  total_sales: boolean
  payment_split: boolean
  transaction_count: boolean
  top_items: boolean
  share_analytics: boolean
  share_rewards_info: boolean
}

interface DailyPoint {
  date: string
  total: number
  cash: number
  ewallet: number
  count: number
}

interface TopMover {
  name: string
  total: number
  count: number
  sharePct: number
}

interface DashboardAnalytics {
  daily30d: DailyPoint[]
  growth7dPct: number
  growth30dPct: number
  avgDailySales: number
  avgBasketSize: number
  paymentSplit30d: {
    cashPct: number
    ewalletPct: number
    cashTotal: number
    ewalletTotal: number
  }
  topMovers30d: TopMover[]
}

interface RewardPerk {
  id: string
  title: string
  unlocked: boolean
  requirement: string
}

interface DashboardRewards {
  points: number
  tier: 'Baguhan' | 'Suki Silver' | 'Alalay Gold'
  nextTierPoints: number | null
  verifiedVisitsCount: number
  streakDays: number
  loanReadinessScore: number
  loanReadinessLabel: string
  perks: RewardPerk[]
}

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
const round1 = (n: number) => Math.round(n * 10) / 10
const phtDateKey = (ms: number) => new Date(ms + PHT).toISOString().slice(0, 10)
const pctChange = (curr: number, prev: number) => (prev > 0 ? round1(((curr - prev) / prev) * 100) : curr > 0 ? 100 : 0)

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
  return must(
    await db.from('sales').select('*').eq('store_id', STORE_ID).gte('created_at', iso).order('created_at', { ascending: false }),
  ) as Row[]
}

function computeAnalytics(sales60d: Row[], todayStartMs: number): DashboardAnalytics {
  const start30Ms = todayStartMs - 29 * DAY
  const start60Ms = todayStartMs - 59 * DAY

  const buckets = new Map<string, DailyPoint>()
  for (let offset = 29; offset >= 0; offset--) {
    const date = phtDateKey(todayStartMs - offset * DAY)
    buckets.set(date, { date, total: 0, cash: 0, ewallet: 0, count: 0 })
  }

  let total30d = 0
  let cash30d = 0
  let ewallet30d = 0
  let txCount30d = 0
  let prev30Total = 0
  const itemTotals = new Map<string, { total: number; count: number }>()

  for (const r of sales60d) {
    const ts = Date.parse(r.created_at)
    const amount = Number(r.amount)
    if (ts >= start30Ms) {
      const key = phtDateKey(ts)
      const bucket = buckets.get(key)
      if (bucket) {
        bucket.total += amount
        if (r.payment_method === 'Cash') bucket.cash += amount
        else bucket.ewallet += amount
        bucket.count += 1
      }
      total30d += amount
      if (r.payment_method === 'Cash') cash30d += amount
      else ewallet30d += amount
      txCount30d += 1

      const qty = Number(r.quantity) || 1
      const prev = itemTotals.get(r.item_name) ?? { total: 0, count: 0 }
      prev.total += amount
      prev.count += qty
      itemTotals.set(r.item_name, prev)
    } else if (ts >= start60Ms) {
      prev30Total += amount
    }
  }

  const daily30d = [...buckets.values()].map((d) => ({
    date: d.date,
    total: round(d.total),
    cash: round(d.cash),
    ewallet: round(d.ewallet),
    count: d.count,
  }))

  const curr7 = daily30d.slice(23).reduce((acc, d) => acc + d.total, 0)
  const prev7 = daily30d.slice(16, 23).reduce((acc, d) => acc + d.total, 0)
  const growth7dPct = pctChange(curr7, prev7)

  let growth30dPct = 0
  if (prev30Total > 0) {
    growth30dPct = pctChange(total30d, prev30Total)
  } else {
    const firstHalf = daily30d.slice(0, 15).reduce((acc, d) => acc + d.total, 0)
    const secondHalf = daily30d.slice(15).reduce((acc, d) => acc + d.total, 0)
    growth30dPct = pctChange(secondHalf, firstHalf)
  }

  const activeDays = daily30d.filter((d) => d.count > 0).length
  const avgDailySales = activeDays > 0 ? round(total30d / activeDays) : 0
  const avgBasketSize = txCount30d > 0 ? round(total30d / txCount30d) : 0

  const cashTotal = round(cash30d)
  const ewalletTotal = round(ewallet30d)
  const cashPct = total30d > 0 ? round1((cash30d / total30d) * 100) : 0
  const ewalletPct = total30d > 0 ? round1(100 - cashPct) : 0

  const topMovers30d = [...itemTotals.entries()]
    .sort((a, b) => b[1].total - a[1].total || b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([name, v]) => ({
      name,
      total: round(v.total),
      count: v.count,
      sharePct: total30d > 0 ? round1((v.total / total30d) * 100) : 0,
    }))

  return {
    daily30d,
    growth7dPct,
    growth30dPct,
    avgDailySales,
    avgBasketSize,
    paymentSplit30d: { cashPct, ewalletPct, cashTotal, ewalletTotal },
    topMovers30d,
  }
}

function computeStreakDays(sales: Row[], todayStartMs: number): number {
  const dates = new Set(sales.map((r) => phtDateKey(Date.parse(r.created_at))))
  let offset = dates.has(phtDateKey(todayStartMs)) ? 0 : 1
  let streak = 0
  while (dates.has(phtDateKey(todayStartMs - offset * DAY))) {
    streak += 1
    offset += 1
  }
  return streak
}

function computeRewards(opts: {
  totalSalesCount: number
  verifiedVisitsCount: number
  streakDays: number
  analytics: DashboardAnalytics
}): DashboardRewards {
  const { totalSalesCount, verifiedVisitsCount, streakDays, analytics } = opts
  const points = totalSalesCount * 5 + verifiedVisitsCount * 50 + streakDays * 10

  let tier: DashboardRewards['tier'] = 'Baguhan'
  let nextTierPoints: number | null = 200
  if (points >= 500) {
    tier = 'Alalay Gold'
    nextTierPoints = null
  } else if (points >= 200) {
    tier = 'Suki Silver'
    nextTierPoints = 500
  }

  const activeDays30d = analytics.daily30d.filter((d) => d.count > 0).length
  const total30d = round(analytics.paymentSplit30d.cashTotal + analytics.paymentSplit30d.ewalletTotal)
  const consistentSales = activeDays30d >= 14 && total30d >= 15000

  const consistencyPts = Math.round((Math.min(activeDays30d, 30) / 30) * 35)
  const visitPts = Math.min(verifiedVisitsCount, 3) * 10
  const volumePts = Math.round((Math.min(total30d, 30000) / 30000) * 20)
  const digitalPts = Math.round((Math.min(analytics.paymentSplit30d.ewalletPct, 25) / 25) * 15)
  const loanReadinessScore = Math.min(100, consistencyPts + visitPts + volumePts + digitalPts)

  let loanReadinessLabel = 'Getting Started'
  if (loanReadinessScore >= 85 && verifiedVisitsCount >= 3) loanReadinessLabel = 'Loan Ready'
  else if (loanReadinessScore >= 70) loanReadinessLabel = 'Strong Candidate'
  else if (loanReadinessScore >= 45) loanReadinessLabel = 'Building History'

  const perks: RewardPerk[] = [
    {
      id: 'priority_counter_pass',
      title: 'Priority Branch Counter Pass',
      unlocked: points >= 200,
      requirement: 'Reach Suki Silver (200+ pts)',
    },
    {
      id: 'remittance_fee_discount',
      title: 'Remittance/Bills Fee Discount',
      unlocked: points >= 500 && verifiedVisitsCount >= 1,
      requirement: 'Reach Alalay Gold (500+ pts) & 1+ verified visit',
    },
    {
      id: 'micro_loan_readiness_badge',
      title: 'Micro-Loan Readiness Badge',
      unlocked: verifiedVisitsCount >= 3 && consistentSales,
      requirement: 'Complete 3+ verified CL branch visits & consistent sales',
    },
  ]

  return {
    points,
    tier,
    nextTierPoints,
    verifiedVisitsCount,
    streakDays,
    loanReadinessScore,
    loanReadinessLabel,
    perks,
  }
}

async function dashboard() {
  const start = dayStart()
  const weekStart = start - 6 * DAY
  const sixtyDaysAgoIso = new Date(start - 59 * DAY).toISOString()

  const [sales60d, salesCountRes, visitsCountRes] = await Promise.all([
    salesSince(sixtyDaysAgoIso),
    db.from('sales').select('id', { count: 'exact', head: true }).eq('store_id', STORE_ID),
    db.from('submissions').select('id', { count: 'exact', head: true }).eq('store_id', STORE_ID),
  ])
  if (salesCountRes.error) throw new Error(salesCountRes.error.message)
  if (visitsCountRes.error) throw new Error(visitsCountRes.error.message)

  const today = sales60d.filter((r) => Date.parse(r.created_at) >= start)
  const week = sales60d.filter((r) => Date.parse(r.created_at) >= weekStart)
  const analytics = computeAnalytics(sales60d, start)
  const streakDays = computeStreakDays(sales60d, start)
  const rewards = computeRewards({
    totalSalesCount: salesCountRes.count ?? sales60d.length,
    verifiedVisitsCount: visitsCountRes.count ?? 0,
    streakDays,
    analytics,
  })

  return { today: summarize(today), week: summarize(week), analytics, rewards }
}

async function getStore(cols: string) {
  return must(await db.from('stores').select(cols).eq('id', STORE_ID).single()) as Row
}

function token() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return [...bytes].map((b) => TOKEN_CHARS[b % TOKEN_CHARS.length]).join('')
}

function pickBool(sources: Array<Row | undefined>, key: string): boolean {
  for (const src of sources) {
    if (src && key in src) return src[key] === true
  }
  return false
}

function normalizeConsent(sharedFields: unknown, extraConsent?: unknown, topLevel?: Row): QrConsent {
  const sf = isObj(sharedFields) ? sharedFields : undefined
  const ec = isObj(extraConsent) ? extraConsent : undefined
  const tl = isObj(topLevel) ? topLevel : undefined

  const core = Object.fromEntries(FIELDS.map((k) => [k, pickBool([sf, ec], k)]))
  const optional = Object.fromEntries(OPTIONAL_CONSENT_FIELDS.map((k) => [k, pickBool([sf, ec, tl], k)]))
  return { ...core, ...optional } as QrConsent
}

function formatQrPassResponse(row: Row, fallbackDash?: { analytics: DashboardAnalytics; rewards: DashboardRewards }): Row {
  const consent = normalizeConsent(row.shared_fields)
  const rawSnapshot = isObj(row.summary_snapshot) ? row.summary_snapshot : {}
  const snapAnalytics = isObj(rawSnapshot.analytics) ? rawSnapshot.analytics : undefined
  const snapRewards = isObj(rawSnapshot.rewards) ? rawSnapshot.rewards : undefined

  const sanitizedSnapshot: Row = { ...rawSnapshot }
  delete sanitizedSnapshot.analytics
  delete sanitizedSnapshot.rewards

  const out: Row = {
    ...row,
    shared_fields: consent,
    consent,
    summary_snapshot: sanitizedSnapshot,
  }
  delete out.analytics
  delete out.rewards

  if (consent.share_analytics === true) {
    const analyticsData = snapAnalytics ?? fallbackDash?.analytics
    if (analyticsData) {
      sanitizedSnapshot.analytics = analyticsData
      out.analytics = analyticsData
    }
  }

  if (consent.share_rewards_info === true) {
    const rewardsData = snapRewards ?? fallbackDash?.rewards
    if (rewardsData) {
      sanitizedSnapshot.rewards = rewardsData
      out.rewards = rewardsData
    }
  }

  return out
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
  if (b.consent !== undefined && !isObj(b.consent)) fail(400, 'consent must be an object')
  const consent = normalizeConsent(b.shared_fields, b.consent, b)

  const store = await getStore('store_name, owner_name, branch_name')
  const rows = await salesSince(sinceIso(b.period_label))
  const t = summarize(rows)
  const snapshot: Row = { period_label: b.period_label }
  if (consent.store_name) snapshot.store_name = store.store_name
  if (consent.owner_name) snapshot.owner_name = store.owner_name
  if (consent.total_sales) snapshot.total_sales = t.total
  if (consent.payment_split) Object.assign(snapshot, { cash_total: t.cash, ewallet_total: t.ewallet })
  if (consent.transaction_count) snapshot.transaction_count = t.transactions
  if (consent.top_items) snapshot.top_items = topItems(rows)

  if (consent.share_analytics || consent.share_rewards_info) {
    const dash = await dashboard()
    if (consent.share_analytics === true) snapshot.analytics = dash.analytics
    if (consent.share_rewards_info === true) snapshot.rewards = dash.rewards
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await db.from('qr_passes')
      .insert({
        token: token(),
        store_id: STORE_ID,
        period_label: b.period_label,
        shared_fields: consent,
        summary_snapshot: snapshot,
        branch_name: str(b.branch_name) ?? store.branch_name,
        purpose: str(b.purpose) ?? null,
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        metadata: metaOf(b.metadata) ?? {},
      })
      .select('*')
      .single()
    if (!error) return c.json({ ok: true, data: formatQrPassResponse(data) }, 201)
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
  const consent = normalizeConsent(row.shared_fields)
  const needsAnalytics = consent.share_analytics === true && !isObj(row.summary_snapshot?.analytics)
  const needsRewards = consent.share_rewards_info === true && !isObj(row.summary_snapshot?.rewards)
  const fallbackDash = needsAnalytics || needsRewards ? await dashboard() : undefined
  return c.json({ ok: true, data: formatQrPassResponse(row, fallbackDash) })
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
  return c.json({ ok: true, data: { ...formatQrPassResponse(r.pass), submission: r.submission } })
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
