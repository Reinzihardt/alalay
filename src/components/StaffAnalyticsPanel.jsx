import { useId, useMemo, useRef, useState } from "react";
import { dateTime, pesos } from "../lib/format.js";
import { passConsent, percent, periodStats, resolveAnalytics, resolveRewards } from "../lib/insights.js";
import { DeltaBadge, MoverBars, SplitBar, TrendChart } from "./charts.jsx";
import { Icon } from "./Icons.jsx";
import { PerkCard, TierBadge } from "./RewardsView.jsx";
import { SnapshotLines } from "./ui.jsx";

const TABS = [
  ["summary", "Visit Summary"],
  ["analytics", "Store Analytics"],
  ["rewards", "Readiness & Rewards"],
];

function PrivateCard({ title, toggleLabel }) {
  return (
    <div className="ins-private">
      <span className="ins-private__icon" aria-hidden="true">
        <Icon name="lock" size={22} />
      </span>
      <strong>{title}</strong>
      <p>
        The store owner chose not to share this section on this QR pass. If it&apos;s needed for the visit, ask them
        to create a new pass with &ldquo;{toggleLabel}&rdquo; turned on.
      </p>
    </div>
  );
}

function AnalyticsPanel({ analytics }) {
  const month = periodStats(analytics, "30d");
  const week = periodStats(analytics, "7d");
  const split = analytics.paymentSplit30d;
  return (
    <div className="ins-staff-stack">
      <dl className="ins-kpis">
        <div className="ins-kpi">
          <dt>30-day sales</dt>
          <dd>
            <strong className="num">{pesos(month.current.total)}</strong>
            <DeltaBadge value={analytics.growth30dPct ?? month.deltas.total} comparedTo="previous 30 days" />
          </dd>
        </div>
        <div className="ins-kpi">
          <dt>Last 7 days</dt>
          <dd>
            <strong className="num">{pesos(week.current.total)}</strong>
            <DeltaBadge value={analytics.growth7dPct ?? week.deltas.total} comparedTo="previous 7 days" />
          </dd>
        </div>
        <div className="ins-kpi">
          <dt>Avg daily sales</dt>
          <dd>
            <strong className="num">{pesos(analytics.avgDailySales)}</strong>
          </dd>
        </div>
        <div className="ins-kpi">
          <dt>Avg basket size</dt>
          <dd>
            <strong className="num">{pesos(analytics.avgBasketSize)}</strong>
          </dd>
        </div>
      </dl>
      <article className="ins-card">
        <header className="ins-card__head">
          <h3>Revenue trend</h3>
          <span>Last 30 days</span>
        </header>
        <TrendChart data={analytics.daily30d} label="Store daily revenue, last 30 days" />
      </article>
      <div className="ins-grid">
        <article className="ins-card">
          <header className="ins-card__head">
            <h3>Cash vs. E-wallet</h3>
            <span>30 days</span>
          </header>
          <SplitBar cash={split.cashTotal} ewallet={split.ewalletTotal} />
        </article>
        <article className="ins-card">
          <header className="ins-card__head">
            <h3>Top movers</h3>
            <span>Share of revenue</span>
          </header>
          <MoverBars movers={analytics.topMovers30d} />
        </article>
      </div>
    </div>
  );
}

function RewardsPanel({ rewards, analytics }) {
  const signals = [
    [rewards.streakDays >= 14, `Logs sales consistently`, `${rewards.streakDays}-day logging streak`],
    [rewards.verifiedVisitsCount >= 3, "Verified branch history", `${rewards.verifiedVisitsCount} confirmed branch visits`],
    [
      (analytics?.paymentSplit30d?.ewalletPct ?? 0) >= 20,
      "Uses digital payments",
      analytics ? `${percent(analytics.paymentSplit30d.ewalletPct)} of 30-day sales via e-wallet` : "Not shared",
    ],
    [
      (analytics?.growth30dPct ?? -1) >= 0,
      "Stable or growing sales",
      analytics?.growth30dPct != null ? `${analytics.growth30dPct > 0 ? "+" : ""}${percent(analytics.growth30dPct)} vs previous 30 days` : "Not enough history",
    ],
  ];
  return (
    <div className="ins-staff-stack">
      <div className="ins-staff-tier">
        <TierBadge tier={rewards.tier} tierIndex={rewards.tierIndex} />
        <dl>
          <div>
            <dt>Alalay points</dt>
            <dd className="num">{rewards.points.toLocaleString("en-PH")}</dd>
          </div>
          <div>
            <dt>Logging streak</dt>
            <dd className="num">{rewards.streakDays} days</dd>
          </div>
          <div>
            <dt>Verified visits</dt>
            <dd className="num">{rewards.verifiedVisitsCount}</dd>
          </div>
        </dl>
        {rewards.lastVerifiedAt && <p>Last verified visit {dateTime(rewards.lastVerifiedAt)}</p>}
      </div>
      <article className="ins-card ins-readiness">
        <header className="ins-card__head">
          <h3>Cebuana Lhuillier Micro-Loan / Credit Readiness</h3>
        </header>
        <div className="ins-readiness__score">
          <strong className="num">{rewards.loanReadinessScore}</strong>
          <span>
            <small>/100</small>
            <em>{rewards.loanReadinessLabel}</em>
          </span>
        </div>
        <div
          className="ins-meter"
          role="meter"
          aria-label="Readiness score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={rewards.loanReadinessScore}
        >
          <span style={{ width: `${rewards.loanReadinessScore}%` }} />
        </div>
        <ul className="ins-signals">
          {signals.map(([ok, title, detail]) => (
            <li key={title} className={ok ? "is-ok" : ""}>
              <span aria-hidden="true">
                <Icon name={ok ? "check" : "minus"} size={14} />
              </span>
              <div>
                <strong>
                  {title}
                  <span className="sr-only">{ok ? ": met" : ": not yet"}</span>
                </strong>
                <small>{detail}</small>
              </div>
            </li>
          ))}
        </ul>
        <p className="ins-footnote">Demo signal only. Use branch credit policy for any loan decision.</p>
      </article>
      <ul className="ins-perks">
        {rewards.perks.map((perk) => (
          <PerkCard key={perk.id} perk={perk} />
        ))}
      </ul>
    </div>
  );
}

// Tabbed lookup card for CL Branch Staff. Extended tabs honor the pass's optional consent.
export function StaffAnalyticsPanel({ pass }) {
  const [tab, setTab] = useState("summary");
  const baseId = useId();
  const tabRefs = useRef({});
  const shareAnalytics = passConsent(pass, "share_analytics");
  const shareRewards = passConsent(pass, "share_rewards_info");
  const extended = pass.metadata?.extended ?? {};
  const analytics = useMemo(
    () => (shareAnalytics ? pass.summary_snapshot?.analytics ?? extended.analytics ?? resolveAnalytics() : null),
    [shareAnalytics, pass, extended.analytics],
  );
  const rewards = useMemo(() => {
    if (!shareRewards) return null;
    const shared = pass.summary_snapshot?.rewards ?? extended.rewards;
    // Readiness signals may use analytics only if the owner also shared them.
    return resolveRewards({ backend: shared, analytics: analytics ?? undefined });
  }, [shareRewards, pass, extended.rewards, analytics]);

  function onKeyDown(event) {
    const index = TABS.findIndex(([key]) => key === tab);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const target = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : step ? (index + step + TABS.length) % TABS.length : null;
    if (target == null) return;
    event.preventDefault();
    const key = TABS[target][0];
    setTab(key);
    tabRefs.current[key]?.focus();
  }

  const lockedState = { analytics: !shareAnalytics, rewards: !shareRewards };
  return (
    <div className="ins-staff">
      <div className="ins-tabs" role="tablist" aria-label="Pass details" onKeyDown={onKeyDown}>
        {TABS.map(([key, label]) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`${baseId}-panel-${key}`}
            tabIndex={tab === key ? 0 : -1}
            className={tab === key ? "is-selected" : ""}
            onClick={() => setTab(key)}
          >
            {lockedState[key] && <Icon name="lock" size={14} />}
            {label}
            {lockedState[key] && <span className="sr-only"> (not shared)</span>}
          </button>
        ))}
      </div>
      <div
        className="ins-tabpanel"
        role="tabpanel"
        id={`${baseId}-panel-${tab}`}
        aria-labelledby={`${baseId}-tab-${tab}`}
        tabIndex={0}
      >
        {tab === "summary" && (
          <div className="copy-preview">
            <div className="copy-preview__head">
              <span>SHARED BY OWNER</span>
              <span>NO INDIVIDUAL SALES</span>
            </div>
            <SnapshotLines snapshot={pass.summary_snapshot} />
            <div className="ins-consent-row">
              <span className={shareAnalytics ? "is-on" : ""}>
                <Icon name={shareAnalytics ? "check" : "lock"} size={13} /> 30-day analytics{" "}
                {shareAnalytics ? "shared" : "private"}
              </span>
              <span className={shareRewards ? "is-on" : ""}>
                <Icon name={shareRewards ? "check" : "lock"} size={13} /> Suki & readiness{" "}
                {shareRewards ? "shared" : "private"}
              </span>
            </div>
          </div>
        )}
        {tab === "analytics" &&
          (analytics ? (
            <AnalyticsPanel analytics={analytics} />
          ) : (
            <PrivateCard title="Store analytics kept private" toggleLabel="Share 30-Day Sales Analytics & Trends" />
          ))}
        {tab === "rewards" &&
          (rewards ? (
            <RewardsPanel rewards={rewards} analytics={analytics} />
          ) : (
            <PrivateCard
              title="Readiness & rewards kept private"
              toggleLabel="Share Suki Tier, Streak & Micro-Loan Readiness"
            />
          ))}
      </div>
    </div>
  );
}
