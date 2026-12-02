// Dual-mode client. Uses VITE_API_BASE_URL when set and reachable; otherwise falls back to
// localStorage + BroadcastChannel('alalay-sync') so two tabs on one laptop stay in sync offline.
// Remote base example: https://<ref>.supabase.co/functions/v1/make-server

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
const KEY = 'alalay-state'
const STORE_ID = '00000000-0000-0000-0000-000000000001'
const PERIODS = ['Today', 'Last 7 days']
const METHODS = ['Cash', 'E-wallet']
const FIELDS = ['store_name', 'owner_name', 'total_sales', 'payment_split', 'transaction_count', 'top_items']
const TOKEN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I
const DAY = 864e5
const PHT = 8 * 36e5 // Asia/Manila, no DST
const HOUR = 36e5

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('alalay-sync')

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const fail = (status, message) => {
  throw new ApiError(status, message)
}
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const round = (n) => Math.round(n * 100) / 100
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
const dayStart = () => Math.floor((Date.now() + PHT) / DAY) * DAY - PHT
const sinceMs = (period) => (period === 'Today' ? dayStart() : dayStart() - 6 * DAY)
const metaOf = (v) => (v === undefined ? undefined : isObj(v) ? v : fail(400, 'metadata must be an object'))

// ---------- Demo seed (mirrors supabase/seed.sql) ----------

const CATALOG = [
  ['coke-mismo', 'Coke Mismo', 'Beverages', 20],
  ['c2-green-tea', 'C2 Green Tea', 'Beverages', 25],
  ['bottled-water', 'Bottled Water', 'Beverages', 15],
  ['pancit-canton', 'Lucky Me Pancit Canton', 'Instant & canned', 18],
  ['beef-noodles', 'Lucky Me Beef Noodles', 'Instant & canned', 15],
  ['corned-beef', 'Argentina Corned Beef', 'Instant & canned', 38],
  ['rice-1kg', 'Rice (1 kg)', 'Staples', 55],
  ['cooking-oil', 'Cooking Oil (1/4 L)', 'Staples', 35],
  ['egg', 'Egg', 'Staples', 10],
  ['piattos', 'Piattos', 'Snacks', 20],
  ['chippy', 'Chippy', 'Snacks', 15],
  ['skyflakes', 'Skyflakes', 'Snacks', 10],
  ['maxx-candy', 'Maxx Candy', 'Candies', 1],
  ['choc-nut', 'Choc-Nut', 'Candies', 3],
  ['pastillas', 'Pastillas', 'Candies', 5],
  ['safeguard-soap', 'Safeguard Soap', 'Personal care', 38],
  ['shampoo-sachet', 'Shampoo Sachet', 'Personal care', 9],
  ['toothpaste', 'Toothpaste (small)', 'Personal care', 30],
  ['surf-sachet', 'Surf Powder Sachet', 'Household', 12],
  ['joy-sachet', 'Joy Dishwashing Sachet', 'Household', 10],
  ['matches', 'Matches', 'Household', 5],
  ['load-10', 'Load ₱10', 'Load & services', 10],
  ['load-20', 'Load ₱20', 'Load & services', 20],
  ['load-50', 'Load ₱50', 'Load & services', 50],
  ['ice-bag', 'Ice Bag', 'Others', 5],
  ['plastic-bag', 'Plastic Bag', 'Others', 2],
  ['ballpen', 'Ballpen', 'Others', 10],
]

// [item, category, amount, quantity, payment, hour, minute] -> Cash 1,010.00 + E-wallet 475.00
const SALES = [
  ['Coke Mismo', 'Beverages', 40, 2, 'Cash', 8, 5],
  ['Lucky Me Pancit Canton', 'Instant & canned', 90, 5, 'Cash', 8, 30],
  ['Piattos', 'Snacks', 60, 3, 'Cash', 9, 10],
  ['Safeguard Soap', 'Personal care', 76, 2, 'Cash', 9, 45],
  ['Egg', 'Staples', 100, 10, 'Cash', 10, 15],
  ['Rice (1 kg)', 'Staples', 220, 4, 'Cash', 10, 50],
  ['Load ₱50', 'Load & services', 200, 4, 'E-wallet', 11, 20],
  ['Surf Powder Sachet', 'Household', 84, 7, 'Cash', 12, 0],
  ['Load ₱20', 'Load & services', 100, 5, 'E-wallet', 12, 40],
  ['C2 Green Tea', 'Beverages', 150, 6, 'Cash', 13, 15],
  ['Cooking Oil (1/4 L)', 'Staples', 175, 5, 'E-wallet', 14, 0],
  ['Argentina Corned Beef', 'Instant & canned', 190, 5, 'Cash', 14, 30],
]

function seed() {
  const t0 = dayStart()
  return {
    store: {
      id: STORE_ID,
      owner_name: 'Maria Santos',
      store_name: "Maria's Sari-Sari Store",
      branch_name: 'Cebu City Branch',
      pin: '1234',
      categories: ['Beverages', 'Instant & canned', 'Staples', 'Snacks', 'Personal care', 'Load & services'],
      pinned_item_ids: ['coke-mismo', 'pancit-canton', 'rice-1kg', 'egg', 'piattos', 'load-20'],
      custom_items: [],
      metadata: {},
      updated_at: new Date().toISOString(),
    },
    catalog: CATALOG.map(([id, name, category, default_price]) => ({ id, name, category, default_price })),
    sales: SALES.map(([item_name, category, amount, quantity, payment_method, h, m]) => ({
      id: uid(),
      store_id: STORE_ID,
      item_name,
      category,
      amount,
      quantity,
      payment_method,
      metadata: {},
      created_at: new Date(t0 + h * HOUR + m * 6e4).toISOString(),
    })),
    passes: [],
    submissions: [],
  }
}

// ---------- Local state + cross-tab sync ----------

function save(state, notify = true) {
  localStorage.setItem(KEY, JSON.stringify(state))
  if (notify) channel?.postMessage({ type: 'state' })
  return state
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s?.store) return s
  } catch { /* reseed below */ }
  return save(seed(), false)
}

const setupOf = (s) => {
  const { id, owner_name, store_name, branch_name, categories, pinned_item_ids, custom_items, metadata, updated_at } = s.store
  return { id, owner_name, store_name, branch_name, categories, pinned_item_ids, custom_items, metadata, updated_at }
}

function summarize(rows) {
  const t = { total: 0, cash: 0, ewallet: 0 }
  for (const r of rows) {
    t.total += r.amount
    if (r.payment_method === 'Cash') t.cash += r.amount
    else t.ewallet += r.amount
  }
  return { total: round(t.total), cash: round(t.cash), ewallet: round(t.ewallet), transactions: rows.length }
}

function topItems(rows) {
  const qty = new Map()
  for (const r of rows) qty.set(r.item_name, (qty.get(r.item_name) ?? 0) + r.quantity)
  return [...qty].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([item_name, quantity]) => ({ item_name, quantity }))
}

const salesSince = (s, ms) => s.sales.filter((r) => Date.parse(r.created_at) >= ms)
const newestFirst = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)

function dashboardOf(s) {
  return {
    today: summarize(salesSince(s, sinceMs('Today'))),
    week: summarize(salesSince(s, sinceMs('Last 7 days'))),
  }
}

function newToken(s) {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    const t = [...bytes].map((b) => TOKEN_CHARS[b % TOKEN_CHARS.length]).join('')
    if (!s.passes.some((p) => p.token === t)) return t
  }
}

function expireIfDue(s, pass) {
  if (pass.status === 'pending' && Date.parse(pass.expires_at) <= Date.now()) {
    pass.status = 'expired'
    return true
  }
  return false
}

// ---------- Local implementations (same contracts and status codes as the Edge Function) ----------

const local = {
  health: () => ({ status: 'ok', mode: 'local', time: new Date().toISOString() }),

  authDemo({ role, pin } = {}) {
    if (role !== 'owner' && role !== 'staff') fail(400, "role must be 'owner' or 'staff'")
    const { store } = load()
    if (pin !== store.pin) fail(401, 'Incorrect PIN')
    const { id, store_name, owner_name, branch_name } = store
    return { role, store_id: id, store_name, owner_name, branch_name }
  },

  getCatalog: () => [...load().catalog].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),

  getStoreSetup: () => setupOf(load()),

  saveStoreSetup(b) {
    if (!isObj(b)) fail(400, 'Expected a JSON object body')
    const owner_name = str(b.owner_name)
    const store_name = str(b.store_name)
    if (!owner_name || !store_name) fail(400, 'owner_name and store_name are required')
    for (const k of ['categories', 'pinned_item_ids', 'custom_items']) {
      if (!Array.isArray(b[k])) fail(400, `${k} is required and must be an array (full setup payload only)`)
    }
    const meta = metaOf(b.metadata)
    const s = load()
    Object.assign(s.store, {
      owner_name,
      store_name,
      categories: b.categories,
      pinned_item_ids: b.pinned_item_ids,
      custom_items: b.custom_items,
      updated_at: new Date().toISOString(),
    })
    if (str(b.branch_name)) s.store.branch_name = str(b.branch_name)
    if (meta) s.store.metadata = meta
    save(s)
    return setupOf(s)
  },

  getSales({ limit, period } = {}) {
    const s = load()
    const n = Math.min(Math.max(Math.trunc(Number(limit)) || 100, 1), 500)
    const rows = period === 'today' ? salesSince(s, sinceMs('Today')) : period === 'week' ? salesSince(s, sinceMs('Last 7 days')) : s.sales
    return [...rows].sort(newestFirst).slice(0, n)
  },

  createSale(b) {
    if (!isObj(b)) fail(400, 'Expected a JSON object body')
    const item_name = str(b.item_name)
    const category = str(b.category)
    const amount = Number(b.amount)
    const quantity = Number(b.quantity)
    if (!item_name || !category) fail(400, 'item_name and category are required')
    if (!(amount > 0)) fail(400, 'amount must be greater than 0')
    if (!Number.isInteger(quantity) || quantity <= 0) fail(400, 'quantity must be a positive integer')
    if (!METHODS.includes(b.payment_method)) fail(400, "payment_method must be 'Cash' or 'E-wallet'")
    const s = load()
    const row = {
      id: uid(),
      store_id: STORE_ID,
      item_name,
      category,
      amount: round(amount),
      quantity,
      payment_method: b.payment_method,
      metadata: metaOf(b.metadata) ?? {},
      created_at: new Date().toISOString(),
    }
    s.sales.push(row)
    save(s)
    return row
  },

  getDashboard: () => dashboardOf(load()),

  createQrPass(b) {
    if (!isObj(b)) fail(400, 'Expected a JSON object body')
    if (!PERIODS.includes(b.period_label)) fail(400, "period_label must be 'Today' or 'Last 7 days'")
    if (b.shared_fields !== undefined && !isObj(b.shared_fields)) fail(400, 'shared_fields must be an object')
    const shared = Object.fromEntries(FIELDS.map((k) => [k, b.shared_fields?.[k] === true]))
    const s = load()
    const rows = salesSince(s, sinceMs(b.period_label))
    const t = summarize(rows)
    const snapshot = { period_label: b.period_label }
    if (shared.store_name) snapshot.store_name = s.store.store_name
    if (shared.owner_name) snapshot.owner_name = s.store.owner_name
    if (shared.total_sales) snapshot.total_sales = t.total
    if (shared.payment_split) Object.assign(snapshot, { cash_total: t.cash, ewallet_total: t.ewallet })
    if (shared.transaction_count) snapshot.transaction_count = t.transactions
    if (shared.top_items) snapshot.top_items = topItems(rows)
    const now = Date.now()
    const pass = {
      token: newToken(s),
      store_id: STORE_ID,
      period_label: b.period_label,
      shared_fields: shared,
      summary_snapshot: snapshot,
      status: 'pending',
      branch_name: str(b.branch_name) ?? s.store.branch_name,
      purpose: str(b.purpose) ?? null,
      expires_at: new Date(now + 5 * 60_000).toISOString(),
      confirmed_at: null,
      metadata: metaOf(b.metadata) ?? {},
      created_at: new Date(now).toISOString(),
    }
    s.passes.push(pass)
    save(s)
    return pass
  },

  getQrPass(token) {
    const s = load()
    const pass = s.passes.find((p) => p.token === String(token).toUpperCase())
    if (!pass) fail(404, 'QR pass not found')
    if (expireIfDue(s, pass)) save(s)
    return pass
  },

  confirmQrPass(token, b = {}) {
    if (!isObj(b)) fail(400, 'Expected a JSON object body')
    const s = load()
    const pass = s.passes.find((p) => p.token === String(token).toUpperCase())
    if (!pass) fail(404, 'QR pass not found')
    if (pass.status === 'confirmed') fail(409, 'QR pass already confirmed')
    if (expireIfDue(s, pass) || pass.status === 'expired') {
      save(s)
      fail(410, 'QR pass expired')
    }
    const metadata = metaOf(b.metadata) ?? {}
    pass.status = 'confirmed'
    pass.confirmed_at = new Date().toISOString()
    pass.branch_name = str(b.branch_name) ?? pass.branch_name
    pass.purpose = str(b.purpose) ?? pass.purpose
    pass.metadata = { ...pass.metadata, ...metadata }
    const submission = {
      id: uid(),
      store_id: STORE_ID,
      token: pass.token,
      branch_name: pass.branch_name,
      purpose: pass.purpose,
      summary_snapshot: pass.summary_snapshot,
      metadata,
      confirmed_at: pass.confirmed_at,
    }
    s.submissions.push(submission)
    save(s)
    return { ...pass, submission }
  },

  getLatestSubmission: () => [...load().submissions].sort((a, b) => Date.parse(b.confirmed_at) - Date.parse(a.confirmed_at))[0] ?? null,

  getProfile() {
    const s = load()
    const dash = dashboardOf(s)
    return {
      store: setupOf(s),
      latest_submission: local.getLatestSubmission(),
      stats: { today_total: dash.today.total, week_total: dash.week.total, submissions: s.submissions.length },
    }
  },

  resetDemo() {
    const s = save(seed())
    return dashboardOf(s)
  },
}

// ---------- Transport: remote first when configured, local fallback on network/5xx failure ----------

const OFFLINE = Symbol('offline')

async function remote(method, path, body) {
  let res
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return OFFLINE
  }
  let json
  try {
    json = await res.json()
  } catch {
    return OFFLINE
  }
  if (res.status >= 500 || typeof json?.ok !== 'boolean') return OFFLINE
  if (!json.ok) throw new ApiError(res.status, json.error)
  return json.data
}

async function call(method, path, body, fallback) {
  if (BASE) {
    const r = await remote(method, path, body)
    if (r !== OFFLINE) return r
  }
  return fallback()
}

const enc = encodeURIComponent

export const api = {
  health: () => call('GET', '/health', undefined, () => local.health()),
  authDemo: (role, pin) => call('POST', '/auth/demo', { role, pin }, () => local.authDemo({ role, pin })),
  getCatalog: () => call('GET', '/catalog', undefined, () => local.getCatalog()),
  getStoreSetup: () => call('GET', '/store-setup', undefined, () => local.getStoreSetup()),
  saveStoreSetup: (setup) => call('PUT', '/store-setup', setup, () => local.saveStoreSetup(setup)),
  getSales: (opts = {}) => {
    const qs = new URLSearchParams(Object.entries(opts).filter(([, v]) => v != null)).toString()
    return call('GET', `/sales${qs ? `?${qs}` : ''}`, undefined, () => local.getSales(opts))
  },
  createSale: (sale) => call('POST', '/sales', sale, () => local.createSale(sale)),
  getDashboard: () => call('GET', '/dashboard', undefined, () => local.getDashboard()),
  createQrPass: (input) => call('POST', '/qr-passes', input, () => local.createQrPass(input)),
  getQrPass: (token) => call('GET', `/qr-passes/${enc(token)}`, undefined, () => local.getQrPass(token)),
  confirmQrPass: (token, input = {}) =>
    call('POST', `/qr-passes/${enc(token)}/confirm`, input, () => local.confirmQrPass(token, input)),
  getLatestSubmission: () => call('GET', '/submissions/latest', undefined, () => local.getLatestSubmission()),
  getProfile: () => call('GET', '/profile', undefined, () => local.getProfile()),
  resetDemo: () => call('POST', '/demo/reset', {}, () => local.resetDemo()),

  // Fires when another tab changes local state. Returns an unsubscribe function.
  onSync(cb) {
    if (!channel) return () => {}
    const handler = (e) => cb(e.data)
    channel.addEventListener('message', handler)
    return () => channel.removeEventListener('message', handler)
  },
}

export default api
