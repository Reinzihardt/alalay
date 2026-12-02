import { useState } from "react";
import { pesos } from "../lib/format.js";
import { TIMEFRAMES, periodStats } from "../lib/insights.js";
import { DeltaBadge, MoverBars, SplitBar, TrendChart } from "./charts.jsx";

const PERIOD_LABEL = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days" };

// Store Owner analytics: timeframe switcher, KPI strip, trend, payment mix, fast-movers.
export function StoreAnalyticsView({ analytics }) {
  const [timeframe, setTimeframe] = useState("7d");
  if (!analytics) return null;
  const stats = periodStats(analytics, timeframe);
  const { current, deltas, comparedTo } = stats;
  const trendDays = analytics.daily30d.slice(timeframe === "30d" ? -30 : -7);
  const kpis = [
    ["Total sales", pesos(current.total), deltas.total],
    [timeframe === "today" ? "Daily sales" : "Avg daily sales", pesos(current.avgDaily), deltas.avgDaily],
    ["Transactions", current.count.toLocaleString("en-PH"), deltas.count],
    ["Avg basket size", pesos(current.basket), deltas.basket],
  ];

  return (
    <section className="ins-section" aria-labelledby="store-insights-title">
      <div className="ins-section__head">
        <div>
          <h2 id="store-insights-title">Store insights</h2>
          <p>{PERIOD_LABEL[timeframe]} · compared with {comparedTo}</p>
        </div>
        <div className="ins-timeframe" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={timeframe === key ? "is-selected" : ""}
              aria-pressed={timeframe === key}
              onClick={() => setTimeframe(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <dl className="ins-kpis">
        {kpis.map(([label, value, delta]) => (
          <div className="ins-kpi" key={label}>
            <dt>{label}</dt>
            <dd>
              <strong className="num">{value}</strong>
              <DeltaBadge value={delta} comparedTo={comparedTo} />
            </dd>
          </div>
        ))}
      </dl>

      <article className="ins-card">
        <header className="ins-card__head">
          <h3>Revenue trend</h3>
          <span>{timeframe === "30d" ? "Last 30 days" : "Last 7 days"}</span>
        </header>
        <TrendChart data={trendDays} label={`Daily revenue, ${timeframe === "30d" ? "last 30" : "last 7"} days`} />
      </article>

      <div className="ins-grid">
        <article className="ins-card">
          <header className="ins-card__head">
            <h3>Cash vs. E-wallet</h3>
            <span>{PERIOD_LABEL[timeframe]}</span>
          </header>
          <SplitBar cash={current.cash} ewallet={current.ewallet} />
        </article>
        <article className="ins-card">
          <header className="ins-card__head">
            <h3>Top fast-movers</h3>
            <span>Share of revenue · 30 days</span>
          </header>
          <MoverBars movers={analytics.topMovers30d} />
        </article>
      </div>
      {analytics.source === "demo" && (
        <p className="ins-footnote">
          Earlier days use sample history for this demo. Today always shows your live sales.
        </p>
      )}
    </section>
  );
}
