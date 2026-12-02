import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "./Icons.jsx";

const BASE_LEDGER_CENTAVOS = 148500;

const FAST_MOVERS = [
  { id: "coke", name: "Coke Mismo", price: 15, centavos: 1500 },
  { id: "luckyme", name: "Lucky Me", price: 16, centavos: 1600 },
  { id: "bearbrand", name: "Bear Brand", price: 14, centavos: 1400 },
  { id: "load", name: "Load", price: 50, centavos: 5000 },
];

const HOW_IT_WORKS_STEPS = [
  {
    icon: "plus",
    title: "Tap daily sales",
    body: "Log Cash or GCash items with one thumb—no paper notebook math at closing time.",
  },
  {
    icon: "qr",
    title: "Flash a 5-min QR",
    body: "Choose the period to share and show a short-lived QR code at any Cebuana branch.",
  },
  {
    icon: "receipt",
    title: "Get instant receipt",
    body: "Branch staff confirm in one tap, sending a verified receipt straight to your phone.",
  },
];

const OWNER_HIGHLIGHTS = [
  "2-step store setup with pinned fast movers",
  "Clear Cash vs. GCash daily sales breakdown",
  "5-minute QR pass synced live to branch receipts",
];

const STAFF_HIGHLIGHTS = [
  "Scan a customer QR pass or paste a short token",
  "Inspect period totals and payment mix at a glance",
  "Confirm receipt across both devices in one tap",
];

function formatPesoFromCentavos(centavos) {
  return `\u20B1${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function LandingPage({
  activeUser,
  busy,
  error,
  onLaunchOwner,
  onLaunchStaff,
  onOpenLogin,
  onResume,
}) {
  const [phoneTab, setPhoneTab] = useState("log");
  const [totalCentavos, setTotalCentavos] = useState(BASE_LEDGER_CENTAVOS);
  const [tapCount, setTapCount] = useState(0);
  const [lastAdded, setLastAdded] = useState(null);

  const formattedTotal = formatPesoFromCentavos(totalCentavos);

  function handleTapFastMover(item) {
    setTotalCentavos((prev) => prev + item.centavos);
    setTapCount((prev) => prev + 1);
    setLastAdded(item);
  }

  return (
    <div className="landing-root min-h-screen flex flex-col bg-white text-[#0F172A]">
      <a className="skip-link" href="#landing-main">
        Skip to main content
      </a>

      {/* Seamless Dark CL Navy Top Bar + Full-Bleed Hero */}
      <div className="bg-gradient-to-br from-[#0F3557] via-[#0B2A4A] to-[#071D35] text-white">
        <header className="border-b border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="brand-mark brand-mark--white">
                <span className="brand-mark__fold" aria-hidden="true" />
                <span>alalay</span>
              </span>
            </div>

            <button
              type="button"
              onClick={activeUser ? onResume : onOpenLogin}
              disabled={busy}
              className={
                activeUser
                  ? "shrink-0 whitespace-nowrap rounded-full bg-[#F2B729] hover:bg-[#E0A419] active:scale-[0.98] text-[#09223A] text-xs sm:text-sm font-bold px-4 sm:px-5 py-2 transition cursor-pointer disabled:opacity-60"
                  : "shrink-0 whitespace-nowrap rounded-full border border-white/25 bg-white/10 hover:bg-white/15 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 transition cursor-pointer disabled:opacity-60"
              }
            >
              {activeUser ? "Resume Demo" : "Open Demo"}
            </button>
          </div>
        </header>

        <main id="landing-main" className="flex-1">
          <section aria-labelledby="landing-hero-title" className="py-8 sm:py-10 lg:py-12">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Hero Left Column */}
              <div className="lg:col-span-6 text-left">
                <p className="text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase text-[#F2B729]">
                  CEBUANA LHUILLIER &times; SARI-SARI LEDGER
                </p>

                <h1
                  id="landing-hero-title"
                  className="mt-3 text-[2rem] sm:text-[2.75rem] lg:text-[3.1rem] font-extrabold tracking-[-0.03em] leading-[1.08] text-white"
                >
                  Your sari-sari ledger, ready for the branch.
                </h1>

                <p className="mt-4 text-base sm:text-[17px] font-medium leading-relaxed text-slate-200 max-w-xl">
                  Record daily cash and e-wallet sales in seconds, then flash one verified 5-minute
                  QR pass at Cebuana Lhuillier.
                </p>

                <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={onLaunchOwner}
                    disabled={busy}
                    className="rounded-full bg-[#F2B729] hover:bg-[#E0A419] active:scale-[0.98] text-[#09223A] font-bold text-sm px-6 py-3.5 inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-sm disabled:opacity-60"
                  >
                    <span>Try as Store Owner (Maria)</span>
                    <Icon name="arrow" size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={onLaunchStaff}
                    disabled={busy}
                    className="rounded-full border border-white/25 bg-white/10 hover:bg-white/15 active:scale-[0.98] text-white font-semibold text-sm px-6 py-3.5 inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <span>Try as Branch Staff</span>
                  </button>
                </div>

                <div className="mt-4 text-xs sm:text-[13px] font-medium text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Live two-device sync</span>
                  <span aria-hidden="true">&bull;</span>
                  <span className="landing-font-mono font-semibold text-[#F2B729]">
                    Demo PIN: 1234
                  </span>
                  <span aria-hidden="true">&bull;</span>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    disabled={busy}
                    className="underline underline-offset-4 decoration-white/40 hover:text-white hover:decoration-white transition cursor-pointer disabled:opacity-60"
                  >
                    Other demo accounts
                  </button>
                </div>

                {error && (
                  <p
                    className="mt-4 rounded-xl bg-red-950/60 border border-red-400/40 px-4 py-2.5 text-sm text-red-100"
                    role="alert"
                  >
                    {error}
                  </p>
                )}
              </div>

              {/* Hero Right Column: Interactive Mobile App Preview */}
              <div className="lg:col-span-6 relative flex justify-center lg:justify-end">
                <div
                  className="pointer-events-none absolute -inset-6 landing-hero-glow"
                  aria-hidden="true"
                />

                <div
                  className="relative z-10 w-full max-w-[320px] rounded-[2.25rem] border-[6px] border-slate-900 bg-white text-[#0F172A] shadow-2xl overflow-hidden"
                  aria-label="Interactive Alalay mobile app preview"
                >
                  {/* Simulated Phone Header */}
                  <div className="bg-[#0F3557] text-white px-4 pt-2.5 pb-3.5">
                    <div
                      className="w-12 h-1 rounded-full bg-white/25 mx-auto mb-3"
                      aria-hidden="true"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F2B729]">
                          Interactive Preview
                        </p>
                        <p className="text-xs font-bold text-white truncate">
                          Maria&apos;s Sari-Sari Store
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                        Online
                      </span>
                    </div>

                    {/* Working Preview Tabs */}
                    <div
                      className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1"
                      role="tablist"
                      aria-label="Preview mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={phoneTab === "log"}
                        onClick={() => setPhoneTab("log")}
                        className={
                          phoneTab === "log"
                            ? "rounded-full py-1.5 text-xs font-bold bg-white text-[#0F3557] shadow-sm transition cursor-pointer"
                            : "rounded-full py-1.5 text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
                        }
                      >
                        Log Sale
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={phoneTab === "qr"}
                        onClick={() => setPhoneTab("qr")}
                        className={
                          phoneTab === "qr"
                            ? "rounded-full py-1.5 text-xs font-bold bg-[#F2B729] text-[#09223A] shadow-sm transition cursor-pointer"
                            : "rounded-full py-1.5 text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
                        }
                      >
                        QR Pass
                      </button>
                    </div>
                  </div>

                  {/* Simulated Phone Body */}
                  <div className="p-4 bg-[#F6F8FB]">
                    {phoneTab === "log" ? (
                      <div>
                        <div className="rounded-2xl bg-white p-3.5 border border-slate-200/80">
                          <span className="block text-[10px] font-bold tracking-[0.12em] uppercase text-slate-500">
                            TODAY&apos;S SALES
                          </span>
                          <strong
                            key={tapCount}
                            className={`landing-font-mono block mt-0.5 text-[28px] font-bold leading-tight text-[#0F3557] ${
                              tapCount > 0 ? "landing-total-pop" : ""
                            }`}
                          >
                            {formattedTotal}
                          </strong>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                            {lastAdded ? (
                              <span className="font-semibold text-[#16A34A] truncate">
                                +&#8369;{lastAdded.price} {lastAdded.name} logged
                              </span>
                            ) : (
                              <span className="font-medium text-slate-500">
                                Tap an item below to test
                              </span>
                            )}
                            <span className="landing-font-mono font-semibold text-slate-600 shrink-0">
                              {tapCount > 0 ? `+${tapCount} tapped` : "Live demo"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {FAST_MOVERS.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleTapFastMover(item)}
                              className="rounded-xl bg-white border border-slate-200 hover:border-[#0F3557]/40 hover:bg-slate-50 active:scale-95 px-3 py-2.5 text-left transition cursor-pointer flex flex-col justify-between min-h-[54px]"
                            >
                              <span className="text-xs font-bold text-[#0F172A] leading-tight">
                                {item.name}
                              </span>
                              <span className="landing-font-mono mt-1 text-xs font-bold text-[#0F3557]">
                                +&#8369;{item.price}
                              </span>
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setPhoneTab("qr")}
                          className="mt-3.5 w-full rounded-full bg-[#0F3557] hover:bg-[#0A2640] active:scale-[0.98] text-white font-bold text-xs py-3 px-4 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <span>Generate 5-min QR</span>
                          <Icon name="arrow" size={14} />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="rounded-2xl bg-white p-4 border border-slate-200/80 text-center">
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="landing-font-mono inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              EXPIRES IN 04:59
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-[#1E6B4B]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                              Branch Ready
                            </span>
                          </div>

                          <div className="mx-auto w-fit rounded-xl bg-white p-2.5 border border-slate-100">
                            <QRCodeSVG
                              value={`alalay-demo:cus_maria:total-${totalCentavos}`}
                              size={132}
                              level="M"
                              fgColor="#0F3557"
                              bgColor="#FFFFFF"
                            />
                          </div>

                          <div className="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Today&apos;s Ledger
                            </span>
                            <strong className="landing-font-mono text-lg font-bold text-[#0F3557]">
                              {formattedTotal}
                            </strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPhoneTab("log")}
                          className="mt-3 w-full rounded-full border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-[#0F3557] font-bold text-xs py-2.5 px-4 transition cursor-pointer"
                        >
                          &larr; Add more sales
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Compact 3-Step Flow on Pure White */}
      <section aria-labelledby="how-it-works-title" className="bg-white py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2
              id="how-it-works-title"
              className="text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-[#0F3557]"
            >
              From store counter to branch counter
            </h2>
            <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-600">
              Three quick steps turn everyday counter sales into a verified Cebuana Lhuillier record.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <article key={step.title} className="rounded-2xl bg-[#F6F8FB] p-6 sm:p-7">
                <div className="w-11 h-11 rounded-full bg-[#0F3557] text-[#F2B729] inline-flex items-center justify-center mb-5">
                  <Icon name={step.icon} size={20} />
                </div>
                <h3 className="text-lg font-bold tracking-[-0.015em] text-[#0F3557]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">
                  {step.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Role Launcher Strip */}
      <section aria-labelledby="role-launcher-title" className="bg-[#F6F8FB] py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h2 id="role-launcher-title" className="sr-only">
            Choose a demo role
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Store Owner Card */}
            <article className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between p-7 sm:p-8 shadow-sm">
              <div>
                <div
                  className="h-1.5 bg-[#F2B729] -mx-7 sm:-mx-8 -mt-7 sm:-mt-8 mb-6"
                  aria-hidden="true"
                />
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#0F3557]">
                  For Store Owners
                </h3>
                <p className="mt-1.5 text-sm font-medium text-slate-600">
                  Built for fast counter taps and zero closing-time guesswork.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm font-medium text-slate-700">
                  {OWNER_HIGHLIGHTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Icon name="check" size={16} className="text-[#16A34A] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onLaunchOwner}
                disabled={busy}
                className="mt-7 w-full rounded-full bg-[#0F3557] hover:bg-[#0A2640] active:scale-[0.98] text-white font-bold text-sm py-3.5 px-6 inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                <span>Launch Maria&apos;s Store</span>
                <Icon name="arrow" size={16} />
              </button>
            </article>

            {/* Branch Staff Card */}
            <article className="rounded-2xl bg-[#0F3557] text-white flex flex-col justify-between p-7 sm:p-8 shadow-sm">
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-white">
                  For Branch Staff
                </h3>
                <p className="mt-1.5 text-sm font-medium text-slate-200">
                  Verify customer sales records cleanly without paper re-typing.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm font-medium text-slate-100">
                  {STAFF_HIGHLIGHTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Icon name="check" size={16} className="text-[#F2B729] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onLaunchStaff}
                disabled={busy}
                className="mt-7 w-full rounded-full bg-[#F2B729] hover:bg-[#E0A419] active:scale-[0.98] text-[#09223A] font-bold text-sm py-3.5 px-6 inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                <span>Launch CL Staff View</span>
                <Icon name="arrow" size={16} />
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* Clean Compact Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="brand-mark brand-mark--navy">
              <span className="brand-mark__fold" aria-hidden="true" />
              <span>alalay</span>
            </span>
            <p className="mt-1.5 text-xs font-medium text-slate-500">
              Cebuana Lhuillier Hackathon Prototype &bull; Demo ledger data for pitch evaluation.
            </p>
          </div>

          <nav
            className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#0F3557]"
            aria-label="Demo role shortcuts"
          >
            <button
              type="button"
              onClick={onLaunchOwner}
              disabled={busy}
              className="hover:text-[#0A2640] underline-offset-4 hover:underline cursor-pointer disabled:opacity-60"
            >
              Store Owner
            </button>
            <button
              type="button"
              onClick={onLaunchStaff}
              disabled={busy}
              className="hover:text-[#0A2640] underline-offset-4 hover:underline cursor-pointer disabled:opacity-60"
            >
              Branch Staff
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={busy}
              className="landing-font-mono hover:text-[#0A2640] underline-offset-4 hover:underline cursor-pointer disabled:opacity-60"
            >
              PIN 1234
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
