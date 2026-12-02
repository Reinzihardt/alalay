// Analytics + Suki rewards resolution. Live backend fields win; anything missing falls back
// to src/data/extendedMockData.js, with real logged sales always overriding mock days.
import {
  MOCK_MOVERS,
  PERK_RULES,
  REWARDS_DEFAULTS,
  TIERS,
  manilaKey,
  mockHistory,
  round2,
} from "../data/extendedMockData.js";

export const TIMEFRAMES = [
  ["today", "Today", 1],
  ["7d", "7D", 7],
  ["30d", "30D", 30],
];

export const OPTIONAL_CONSENT = [
  ["share_analytics", "Share 30-Day Sales Analytics & Trends", "Daily totals, growth, payment mix and top items for the last 30 days."],
  ["share_rewards_info", "Share Suki Tier, Streak & Micro-Loan Readiness", "Your tier, points, logging streak, verified visits and readiness score."],
];

const pct = (part, whole) => (whole > 0 ? round2((part / whole) * 100) : 0);
const growth = (current, previous) => (previous > 0 ? round2(((current - previous) / previous) * 100) : null);
const sum = (rows, key) => rows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);

// Group UI-shaped sales ({ amountCentavos, paymentType, occurredAt }) into Manila days.
function liveDays(sales = []) {
  const byDay = new Map();
  for (const sale of sales) {
    const date = manilaKey(sale.occurredAt);
    const day = byDay.get(date) ?? { date, total: 0, cash: 0, ewallet: 0, count: 0 };
    const amount = (sale.amountCentavos ?? 0) / 100;
    day.total += amount;
    day[sale.paymentType === "e_wallet" ? "ewallet" : "cash"] += amount;
    day.count += 1;
    byDay.set(date, day);
  }
  return byDay;
}

function deriveFromDays(days, movers) {
  const daily30d = days.slice(-30);
  const prior30d = days.slice(-60, -30);
  const total30 = sum(daily30d, "total");
  const cashTotal = round2(sum(daily30d, "cash"));
  const ewalletTotal = round2(sum(daily30d, "ewallet"));
  const count30 = sum(daily30d, "count");
  return {
    daily30d,
    prior30d,
    growth7dPct: growth(sum(days.slice(-7), "total"), sum(days.slice(-14, -7), "total")),
    growth30dPct: prior30d.length === 30 ? growth(total30, sum(prior30d, "total")) : null,
    avgDailySales: round2(total30 / Math.max(1, daily30d.length)),
    avgBasketSize: count30 ? round2(total30 / count30) : 0,
    paymentSplit30d: {
      cashPct: pct(cashTotal, total30),
      ewalletPct: pct(ewalletTotal, total30),
      cashTotal,
      ewalletTotal,
    },
    topMovers30d:
      movers ??
      MOCK_MOVERS.map(({ name, sharePct, unitPrice }) => {
        const total = round2((total30 * sharePct) / 100);
        return { name, total, count: Math.round(total / unitPrice), sharePct };
      }),
  };
}

// backend: optional `analytics` object from the API. sales: live UI sales for today's pin.
export function resolveAnalytics({ backend, sales } = {}) {
  if (backend?.daily30d?.length) {
    // Trust backend aggregates; only fill fields it did not send.
    const derived = deriveFromDays([...(backend.prior30d ?? []), ...backend.daily30d], backend.topMovers30d);
    return { ...derived, ...backend, prior30d: backend.prior30d ?? [], source: "live" };
  }
  const history = mockHistory(60);
  if (sales) {
    const live = liveDays(sales);
    const today = history[history.length - 1].date;
    for (let i = 0; i < history.length; i += 1) {
      const real = live.get(history[i].date);
      if (real) history[i] = { ...real, total: round2(real.total), cash: round2(real.cash), ewallet: round2(real.ewallet) };
      else if (history[i].date === today) history[i] = { date: today, total: 0, cash: 0, ewallet: 0, count: 0 };
    }
  }
  return { ...deriveFromDays(history), source: "demo" };
}

// Totals for the chosen timeframe plus the same-length window before it.
export function periodStats(analytics, timeframe) {
  const n = TIMEFRAMES.find(([key]) => key === timeframe)?.[2] ?? 30;
  const all = [...(analytics.prior30d ?? []), ...analytics.daily30d];
  const current = all.slice(-n);
  const previous = all.length >= n * 2 ? all.slice(-n * 2, -n) : null;
  const stats = (rows) => {
    const total = sum(rows, "total");
    const count = sum(rows, "count");
    return {
      total: round2(total),
      cash: round2(sum(rows, "cash")),
      ewallet: round2(sum(rows, "ewallet")),
      count,
      avgDaily: round2(total / Math.max(1, rows.length)),
      basket: count ? round2(total / count) : 0,
    };
  };
  const cur = stats(current);
  const prev = previous ? stats(previous) : null;
  const delta = (key) => (prev ? growth(cur[key], prev[key]) : null);
  return {
    days: n,
    current: cur,
    deltas: {
      total: delta("total") ?? (n === 30 ? analytics.growth30dPct : n === 7 ? analytics.growth7dPct : null),
      avgDaily: delta("avgDaily"),
      count: delta("count"),
      basket: delta("basket"),
    },
    comparedTo: n === 1 ? "yesterday" : `previous ${n} days`,
  };
}

function streakOf(daily) {
  let streak = 0;
  for (let i = daily.length - 1; i >= 0 && daily[i].count > 0; i -= 1) streak += 1;
  // Today may have no sales yet; don't break the streak before the day is over.
  if (streak === 0 && daily.length > 1 && daily[daily.length - 1].count === 0) {
    for (let i = daily.length - 2; i >= 0 && daily[i].count > 0; i -= 1) streak += 1;
  }
  return streak;
}

export function readinessOf({ streakDays, verifiedVisitsCount, ewalletPct = 0, growth30dPct = 0 }) {
  const score = Math.round(
    (Math.min(streakDays, 30) / 30) * 35 +
      (Math.min(verifiedVisitsCount, 6) / 6) * 30 +
      (Math.min(ewalletPct, 40) / 40) * 15 +
      (growth30dPct == null ? 10 : growth30dPct >= 0 ? 20 : growth30dPct > -10 ? 10 : 0),
  );
  const label = score >= 75 ? "Ready for review" : score >= 55 ? "Building readiness" : "Getting started";
  return { score: Math.min(100, score), label };
}

// backend: optional `rewards` object. submissionsCount: confirmed branch visits in this demo.
export function resolveRewards({ backend, submissionsCount = 0, analytics, lastVerifiedAt } = {}) {
  const verifiedVisitsCount =
    backend?.verifiedVisitsCount ?? REWARDS_DEFAULTS.historicVisits + submissionsCount;
  const points =
    backend?.points ?? REWARDS_DEFAULTS.basePoints + REWARDS_DEFAULTS.pointsPerVisit * verifiedVisitsCount;
  const tierIndex = TIERS.reduce((best, tier, index) => (points >= tier.min ? index : best), 0);
  const next = TIERS[tierIndex + 1] ?? null;
  const streakDays = backend?.streakDays ?? (analytics ? streakOf(analytics.daily30d) : 0);
  const readiness = readinessOf({
    streakDays,
    verifiedVisitsCount,
    ewalletPct: analytics?.paymentSplit30d?.ewalletPct,
    growth30dPct: analytics?.growth30dPct,
  });
  const ctx = { tierIndex, verifiedVisitsCount, streakDays };
  const perks =
    backend?.perks ??
    PERK_RULES.map(({ id, title, requirement, isUnlocked }) => ({ id, title, requirement, unlocked: isUnlocked(ctx) }));
  return {
    points,
    tier: backend?.tier ?? TIERS[tierIndex].name,
    tierIndex: Math.max(0, TIERS.findIndex((t) => t.name === (backend?.tier ?? TIERS[tierIndex].name))),
    tierFloor: TIERS[tierIndex].min,
    nextTier: next?.name ?? null,
    nextTierPoints: backend?.nextTierPoints ?? next?.min ?? null,
    verifiedVisitsCount,
    streakDays,
    loanReadinessScore: backend?.loanReadinessScore ?? readiness.score,
    loanReadinessLabel: backend?.loanReadinessLabel ?? readiness.label,
    perks: perks.map((perk) => ({ ...perk, detail: PERK_RULES.find((rule) => rule.id === perk.id)?.detail })),
    lastVerifiedAt: backend?.lastVerifiedAt ?? lastVerifiedAt ?? null,
    pointsPerVisit: REWARDS_DEFAULTS.pointsPerVisit,
    source: backend ? "live" : "demo",
  };
}

// Strip UI-only keys before embedding into a QR pass.
const omit = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([key]) => !keys.includes(key)));
export const analyticsPayload = (analytics) => omit(analytics, ["source"]);
export const rewardsPayload = (rewards) => omit(rewards, ["source", "tierIndex", "tierFloor", "pointsPerVisit"]);
export const percent = (n) => `${Number(n ?? 0).toFixed(1).replace(/\.0$/, "")}%`;

// Optional consent can arrive in shared_fields (backend) or metadata (local demo client).
export const passConsent = (pass, key) =>
  Boolean(pass?.shared_fields?.[key] ?? pass?.metadata?.optional_consent?.[key] ?? false);
