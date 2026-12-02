import { useId, useLayoutEffect, useRef, useState } from "react";
import { pesos } from "../lib/format.js";
import { percent } from "../lib/insights.js";
import { Icon } from "./Icons.jsx";

const shortDate = (date) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
const longDate = (date) =>
  new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
const compactPeso = (n) => (n >= 1000 ? `₱${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : `₱${Math.round(n)}`);

function niceMax(value) {
  if (value <= 0) return 100;
  const step = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / (step / 2)) * (step / 2);
}

function useWidth(fallback = 600) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.max(240, el.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// Line + area revenue trend. Pointer hover and arrow keys both reveal a value tooltip.
export function TrendChart({ data, label, height = 196 }) {
  const [wrapRef, width] = useWidth();
  const [active, setActive] = useState(null);
  const tableId = useId();
  const gradientId = useId().replace(/:/g, "");
  const pad = { l: 46, r: 14, t: 16, b: 28 };
  const n = data.length;
  const max = niceMax(Math.max(...data.map((d) => d.total), 0));
  const x = (i) => pad.l + (n === 1 ? (width - pad.l - pad.r) / 2 : (i * (width - pad.l - pad.r)) / (n - 1));
  const y = (v) => pad.t + (1 - v / max) * (height - pad.t - pad.b);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.total).toFixed(1)}`).join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const ticks = [0, max / 2, max];
  const labelIdx = n <= 7 ? data.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
  const point = active == null ? null : data[active];
  const first = data[0]?.total ?? 0;
  const last = data[n - 1]?.total ?? 0;

  function pick(clientX) {
    const rect = wrapRef.current.getBoundingClientRect();
    const rel = clientX - rect.left - pad.l;
    const step = n === 1 ? 1 : (width - pad.l - pad.r) / (n - 1);
    setActive(Math.max(0, Math.min(n - 1, Math.round(rel / step))));
  }
  function onKeyDown(event) {
    const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive((current) => Math.max(0, Math.min(n - 1, (current ?? n - 1) + moves[event.key])));
  }

  return (
    <div className="ins-trend">
      <div
        ref={wrapRef}
        className="ins-trend__plot"
        role="group"
        tabIndex={0}
        aria-label={`${label}. ${n} days from ${shortDate(data[0].date)} to ${shortDate(data[n - 1].date)}, ${pesos(first)} to ${pesos(last)}. Use left and right arrow keys to read each day.`}
        aria-describedby={tableId}
        onPointerMove={(event) => pick(event.clientX)}
        onPointerDown={(event) => pick(event.clientX)}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((current) => current ?? n - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#0B2A4A" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0B2A4A" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="ins-trend__grid" />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="ins-trend__tick">
                {compactPeso(t)}
              </text>
            </g>
          ))}
          {labelIdx.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={height - 8}
              textAnchor={n > 7 && i === 0 ? "start" : n > 7 && i === n - 1 ? "end" : "middle"}
              className="ins-trend__tick"
            >
              {i === n - 1 ? "Today" : shortDate(data[i].date)}
            </text>
          ))}
          <path d={area} fill={`url(#${gradientId})`} />
          <path d={line} className="ins-trend__line" />
          {n <= 7 &&
            data.map((d, i) => <circle key={d.date} cx={x(i)} cy={y(d.total)} r="3.5" className="ins-trend__dot" />)}
          <circle cx={x(n - 1)} cy={y(last)} r="5" className="ins-trend__today" />
          {point && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={pad.t} y2={y(0)} className="ins-trend__cursor" />
              <circle cx={x(active)} cy={y(point.total)} r="6" className="ins-trend__active" />
            </g>
          )}
        </svg>
        {point && (
          <div
            className="ins-tooltip"
            style={{ left: Math.min(Math.max(x(active), 96), width - 96) }}
            aria-hidden="true"
          >
            <span>{active === n - 1 ? "Today" : longDate(point.date)}</span>
            <strong className="num">{pesos(point.total)}</strong>
            <small className="num">
              {point.count} sales · Cash {pesos(point.cash)} · E-wallet {pesos(point.ewallet)}
            </small>
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {point
            ? `${longDate(point.date)}: ${pesos(point.total)}, ${point.count} sales, cash ${pesos(point.cash)}, e-wallet ${pesos(point.ewallet)}`
            : ""}
        </p>
      </div>
      <details className="ins-table" id={tableId}>
        <summary>View daily figures</summary>
        <div className="ins-table__scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Sales</th>
                <th scope="col">Cash</th>
                <th scope="col">E-wallet</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d, i) => (
                <tr key={d.date}>
                  <th scope="row">{i === 0 ? "Today" : longDate(d.date)}</th>
                  <td className="num">{d.count}</td>
                  <td className="num">{pesos(d.cash)}</td>
                  <td className="num">{pesos(d.ewallet)}</td>
                  <td className="num">{pesos(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

// Period-over-period change chip. Text carries the direction; color only reinforces it.
export function DeltaBadge({ value, comparedTo }) {
  if (value == null) {
    return <span className="ins-delta ins-delta--flat">No earlier data</span>;
  }
  const dir = value > 0.05 ? "up" : value < -0.05 ? "down" : "flat";
  return (
    <span className={`ins-delta ins-delta--${dir}`} title={`vs ${comparedTo}`}>
      {dir !== "flat" && <Icon name={dir === "up" ? "trendUp" : "trendDown"} size={13} />}
      <span className="num">
        {value > 0 ? "+" : ""}
        {percent(value)}
      </span>
      <span className="sr-only"> vs {comparedTo}</span>
    </span>
  );
}

export function SplitBar({ cash, ewallet }) {
  const total = cash + ewallet;
  const cashPct = total ? (cash / total) * 100 : 0;
  const walletPct = total ? 100 - cashPct : 0;
  return (
    <div className="ins-split">
      <div className="ins-split__bar" role="img" aria-label={`Cash ${percent(cashPct)}, E-wallet ${percent(walletPct)}`}>
        {total ? (
          <>
            <span className="ins-split__cash" style={{ width: `${cashPct}%` }} />
            <span className="ins-split__wallet" style={{ width: `${walletPct}%` }} />
          </>
        ) : (
          <span className="ins-split__empty" />
        )}
      </div>
      <dl className="ins-split__legend">
        <div>
          <dt>
            <span className="ins-swatch ins-swatch--cash" aria-hidden="true" />
            <Icon name="cash" size={15} /> Cash
          </dt>
          <dd>
            <strong className="num">{percent(cashPct)}</strong>
            <span className="num">{pesos(cash)}</span>
          </dd>
        </div>
        <div>
          <dt>
            <span className="ins-swatch ins-swatch--wallet" aria-hidden="true" />
            <Icon name="wallet" size={15} /> E-wallet
          </dt>
          <dd>
            <strong className="num">{percent(walletPct)}</strong>
            <span className="num">{pesos(ewallet)}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function MoverBars({ movers }) {
  const top = Math.max(...movers.map((m) => m.sharePct), 1);
  return (
    <ol className="ins-movers">
      {movers.map((m, index) => (
        <li key={m.name}>
          <div className="ins-movers__row">
            <span className="ins-movers__rank num" aria-hidden="true">
              {index + 1}
            </span>
            <span className="ins-movers__name">{m.name}</span>
            <strong className="num">{percent(m.sharePct)}</strong>
          </div>
          <div className="ins-movers__track" aria-hidden="true">
            <span style={{ width: `${(m.sharePct / top) * 100}%` }} />
          </div>
          <small className="num">
            {pesos(m.total)} · {m.count.toLocaleString("en-PH")} sold
          </small>
        </li>
      ))}
    </ol>
  );
}
