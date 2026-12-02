import { Icon } from "./Icons.jsx";
import { pesos } from "../lib/format.js";

export function Button({ children, variant = "primary", className = "", ...props }) {
  return (
    <button className={`button button--${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input {...props} />
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function Topbar({ role, onHome }) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="brand-mark brand-mark--button"
        onClick={onHome}
        aria-label="Go to Alalay landing page"
      >
        <img className="brand-mark__logo" src={`${import.meta.env.BASE_URL}alalay-icon-512.png`} alt="" width="32" height="32" />
        <span>alalay</span>
      </button>
      <div className="topbar__right">
        <span className={`role-pill ${role === "staff" ? "role-pill--staff" : ""}`}>
          {role === "staff" ? "CL STAFF" : "STORE OWNER"}
        </span>
        <button type="button" className="quiet-button" onClick={onHome}>
          <Icon name="back" size={14} /> Back to Home
        </button>
      </div>
    </header>
  );
}

// Renders a QR pass summary_snapshot: only fields the owner consented to are present.
export function SnapshotLines({ snapshot }) {
  const s = snapshot ?? {};
  const lines = [];
  if (s.store_name) lines.push(["Store name", s.store_name]);
  if (s.owner_name) lines.push(["Owner name", s.owner_name]);
  if (s.total_sales !== undefined) lines.push([`Total sales · ${s.period_label}`, pesos(s.total_sales)]);
  if (s.cash_total !== undefined) {
    lines.push(["Cash", pesos(s.cash_total)], ["E-wallet", pesos(s.ewallet_total)]);
  }
  if (s.transaction_count !== undefined) lines.push(["Transactions", String(s.transaction_count)]);
  if (s.top_items) {
    lines.push([
      "Top items",
      s.top_items.length ? s.top_items.map((i) => `${i.item_name} ×${i.quantity}`).join(", ") : "No sales yet",
    ]);
  }
  if (!lines.length) return <p className="empty-state">The owner shared no details.</p>;
  return lines.map(([label, value]) => (
    <div className="preview-line" key={label}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  ));
}
