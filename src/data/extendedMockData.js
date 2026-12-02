// Fallback data for the extended analytics + Suki rewards features.
// Used only until the backend returns `analytics` / `rewards` fields. Values are
// deterministic per calendar day so the Store Owner and CL Staff tabs always agree.

export const MANILA_TZ = "Asia/Manila";

// "YYYY-MM-DD" for a timestamp, in Manila time.
export function manilaKey(value = Date.now()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en", { timeZone: MANILA_TZ, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date(value))
      .map(({ type, value: part }) => [type, part]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Day keys from oldest to newest, ending today (Manila).
export function lastDayKeys(count, now = Date.now()) {
  const [y, m, d] = manilaKey(now).split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(y, m - 1, d - (count - 1 - index)));
    return date.toISOString().slice(0, 10);
  });
}

// Small seeded PRNG so a given date always produces the same mock day.
function seeded(key) {
  let h = 2166136261;
  for (const ch of `alalay-${key}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const round2 = (n) => Math.round(n * 100) / 100;

// Today's live seed totals (supabase/seed.sql): 12 sales, ₱1,485.00 = ₱1,010 Cash + ₱475 E-wallet.
export const TODAY_SEED = { total: 1485, cash: 1010, ewallet: 475, count: 12 };

export function mockDay(date) {
  const rand = seeded(date);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const dayOfMonth = Number(date.slice(8, 10));
  let total = 1150 + rand() * 1000;
  if (weekday === 0 || weekday === 6) total *= 1.1; // weekend foot traffic
  if (dayOfMonth === 15 || dayOfMonth >= 30) total *= 1.12; // payday
  total = Math.min(2350, Math.max(1150, Math.round(total / 5) * 5));
  const cashShare = 0.6 + rand() * 0.14;
  const cash = Math.round((total * cashShare) / 5) * 5;
  const count = Math.max(9, Math.round(total / (108 + rand() * 30)));
  return { date, total, cash, ewallet: total - cash, count };
}

// 60 days of history (last 30 shown, prior 30 used for period-over-period growth).
export function mockHistory(days = 60, now = Date.now()) {
  const keys = lastDayKeys(days, now);
  const today = keys[keys.length - 1];
  return keys.map((date) => (date === today ? { date, ...TODAY_SEED } : mockDay(date)));
}

// Share of 30-day revenue and typical unit price for the store's fast movers.
export const MOCK_MOVERS = [
  { name: "Coke Mismo", sharePct: 18, unitPrice: 20 },
  { name: "Lucky Me Pancit Canton", sharePct: 15, unitPrice: 18 },
  { name: "Load", sharePct: 14, unitPrice: 50 },
  { name: "Rice (1 kg)", sharePct: 12, unitPrice: 55 },
  { name: "Bear Brand", sharePct: 11, unitPrice: 14 },
  { name: "Eggs", sharePct: 8, unitPrice: 10 },
];

// Suki rewards starting state before any branch visit is confirmed in this demo.
export const REWARDS_DEFAULTS = {
  basePoints: 360, // points earned before this demo session (sales logging bonuses)
  historicVisits: 2, // verified branch visits before this demo session
  pointsPerVisit: 50,
};

export const TIERS = [
  { id: "baguhan", name: "Baguhan", min: 0 },
  { id: "silver", name: "Suki Silver", min: 500 },
  { id: "gold", name: "Alalay Gold", min: 1500 },
];

export const PERK_RULES = [
  {
    id: "priority_counter",
    title: "Priority Branch Counter",
    detail: "Skip the regular queue at participating Cebuana Lhuillier branches.",
    requirement: "Reach Suki Silver (500 pts)",
    isUnlocked: ({ tierIndex }) => tierIndex >= 1,
  },
  {
    id: "remittance_discount",
    title: "Remittance Fee Discount",
    detail: "Lower fees when you send or receive remittances.",
    requirement: "Reach Alalay Gold (1,500 pts)",
    isUnlocked: ({ tierIndex }) => tierIndex >= 2,
  },
  {
    id: "microloan_badge",
    title: "Micro-Loan Readiness Badge",
    detail: "Shows branch staff you keep steady records, ready for a micro-loan conversation.",
    requirement: "3 verified branch visits and a 14-day logging streak",
    isUnlocked: ({ verifiedVisitsCount, streakDays }) => verifiedVisitsCount >= 3 && streakDays >= 14,
  },
];

export { round2 };
