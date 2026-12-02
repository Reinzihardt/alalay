import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../apiClient.js";
import {
  CATEGORIES,
  DEFAULT_SETUP_CATEGORIES,
  PERIODS,
  PURPOSE_LABELS,
  SHARE_OPTIONS,
} from "../lib/constants.js";
import { dateTime, money, timeOnly } from "../lib/format.js";
import { summarizeDashboardBreakdown, summarizeSalesToday } from "../lib/salesSummary.js";
import { createPass, createSale, loadOwner, saveSetup, toSubmission } from "../lib/ownerData.js";
import { CategoryIcon, Icon } from "../components/Icons.jsx";
import { StoreSetupWizard } from "../components/StoreSetupWizard.jsx";
import { Button, Field, SnapshotLines, Topbar } from "../components/ui.jsx";
import { StoreAnalyticsView } from "../components/StoreAnalyticsView.jsx";
import { RewardsView } from "../components/RewardsView.jsx";
import {
  OPTIONAL_CONSENT,
  analyticsPayload,
  resolveAnalytics,
  resolveRewards,
  rewardsPayload,
} from "../lib/insights.js";

const purposeLabel = (purpose) => PURPOSE_LABELS[purpose] ?? purpose ?? "Branch visit";

function friendlyError(caught) {
  return caught?.message || "Something went wrong. Please try again.";
}

export function OwnerView({ onHome, onSwitch }) {
  const [screen, setScreen] = useState("home");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [base, setBase] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [todayMetrics, setTodayMetrics] = useState(null);
  const [breakdown, setBreakdown] = useState(null);
  const [allSales, setAllSales] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [profile, setProfile] = useState(null);
  const [latest, setLatest] = useState(null);
  const [storeSetup, setStoreSetup] = useState(null);

  const [setupNotice, setSetupNotice] = useState("");
  const [lastSavedSale, setLastSavedSale] = useState(null);
  const [homeSearch, setHomeSearch] = useState("");
  const [homePaymentFilter, setHomePaymentFilter] = useState("all");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [editingProfileDetails, setEditingProfileDetails] = useState(false);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [wizardLaunch, setWizardLaunch] = useState({
    step: 1,
    showCustomForm: false,
    customName: "",
    returnTo: "home",
  });

  const [purpose, setPurpose] = useState("loan_inquiry");
  const [period, setPeriod] = useState(PERIODS[0]);
  const [qr, setQr] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [saleItem, setSaleItem] = useState("");
  const [saleMode, setSaleMode] = useState("catalog");
  const [quantity, setQuantity] = useState(1);
  const [manualAmount, setManualAmount] = useState("");
  const [catalogFilter, setCatalogFilter] = useState("all_pinned");
  const [quickCategory, setQuickCategory] = useState(CATEGORIES[0]);
  // Extended insights (analytics + Suki rewards) and per-pass optional consent (default OFF).
  const [backendAnalytics, setBackendAnalytics] = useState(null);
  const [backendRewards, setBackendRewards] = useState(null);
  const [submissionsCount, setSubmissionsCount] = useState(null);
  const [pointsToast, setPointsToast] = useState(null);
  const [optionalConsent, setOptionalConsent] = useState({ share_analytics: false, share_rewards_info: false });
  const seenSubmissionsRef = useRef(null);
  const [paymentType, setPaymentType] = useState("cash");
  const [receipt, setReceipt] = useState(null);
  const [cameraMessage, setCameraMessage] = useState("");

  // Keep unsaved sharing toggles from being overwritten by live refreshes.
  const editingRef = useRef(false);
  useEffect(() => {
    editingRef.current = screen === "profile";
  }, [screen]);

  const apply = useCallback(
    (data) => {
      setBase(data.base);
      setDashboard(data.dashboard);
      setTodayMetrics(summarizeSalesToday(data.sales));
      setBreakdown(summarizeDashboardBreakdown(data.sales));
      setAllSales(data.sales);
      setCatalog(data.catalog);
      setProfile((current) => (editingRef.current && current ? current : data.profile));
      setLatest(data.latest);
      setStoreSetup(data.setup);
      setBackendAnalytics(data.backendAnalytics);
      setBackendRewards(data.backendRewards);
      setSubmissionsCount(data.submissionsCount);
      // A newly verified branch visit (via onSync or polling) earns points immediately.
      const seen = seenSubmissionsRef.current;
      if (seen != null && data.submissionsCount > seen) {
        setPointsToast({ points: 50 * (data.submissionsCount - seen), at: Date.now() });
      }
      seenSubmissionsRef.current = data.submissionsCount;
    },
    [editingRef],
  );

  const refresh = useCallback(async () => {
    try {
      const data = await loadOwner();
      apply(data);
      return data;
    } catch (caught) {
      setTodayMetrics({ failed: true });
      setBreakdown({ failed: true });
      setError(friendlyError(caught));
      return null;
    }
  }, [apply]);
  const refreshCustomer = refresh;

  useEffect(() => {
    let active = true;
    loadOwner()
      .then((data) => {
        if (!active) return;
        apply(data);
        setQuickCategory(data.setup.selectedCategories[0] ?? CATEGORIES[0]);
        if (!data.setup.completed) setScreen("storeSetup");
      })
      .catch((caught) => active && setError(friendlyError(caught)));
    return () => {
      active = false;
    };
  }, [apply]);

  // Live updates from other tabs (local mode) via apiClient's BroadcastChannel bridge.
  useEffect(() => api.onSync(() => refresh()), [refresh]);

  useEffect(() => {
    if (!qr) return undefined;
    const update = () =>
      setSecondsLeft(Math.max(0, Math.ceil((new Date(qr.expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [qr]);

  // Poll the pass every 3s; flip to the verified receipt once branch staff confirm it.
  const ownerName = storeSetup?.ownerName;
  const checkPass = useCallback(async () => {
    if (!qr) return;
    try {
      const pass = await api.getQrPass(qr.code);
      if (pass.status === "confirmed") {
        const sub = toSubmission(await api.getLatestSubmission(), ownerName);
        setLatest(sub);
        setReceipt(sub);
        setQr(null);
        setScreen("confirmation");
        refresh();
      }
    } catch {
      // Ignore transient errors while polling.
    }
  }, [qr, ownerName, refresh]);

  useEffect(() => {
    if (screen !== "customerQr" || !qr) return undefined;
    const interval = window.setInterval(checkPass, 3000);
    const off = api.onSync(checkPass);
    return () => {
      window.clearInterval(interval);
      off();
    };
  }, [screen, qr, checkPass]);

  const analytics = useMemo(
    () => resolveAnalytics({ backend: backendAnalytics, sales: allSales }),
    [backendAnalytics, allSales],
  );
  const rewards = useMemo(
    () =>
      submissionsCount == null
        ? null
        : resolveRewards({
            backend: backendRewards,
            submissionsCount,
            analytics,
            lastVerifiedAt: latest?.submittedAt,
          }),
    [backendRewards, submissionsCount, analytics, latest?.submittedAt],
  );
  useEffect(() => {
    if (!pointsToast) return undefined;
    const timer = window.setTimeout(() => setPointsToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [pointsToast]);
  function openStoreSetup({ step = 1, showCustomForm = false, customName = "", returnTo = "home" } = {}) {
    setError("");
    setWizardLaunch({ step, showCustomForm, customName, returnTo });
    setScreen("storeSetup");
    window.scrollTo?.({ top: 0, behavior: "instant" });
  }

  async function handleSetupComplete({ selectedCategories, items }) {
    setBusy(true);
    setError("");
    try {
      await saveSetup({ setup: storeSetup, base }, { selectedCategories, items });
      const data = await refresh();
      setCatalogFilter("all_pinned");
      setCatalogSearch("");
      setQuickCategory(selectedCategories[0] ?? CATEGORIES[0]);
      setSaleMode("catalog");
      setSaleItem("");
      setQuantity(1);
      const pinnedTotal = data?.catalog.filter((item) => item.favorite).length ?? 0;
      setSetupNotice(
        `Store ready — ${pinnedTotal} fast ${pinnedTotal === 1 ? "mover" : "movers"} pinned to Add a Sale.`,
      );
      setScreen(wizardLaunch.returnTo || "home");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePin(itemId) {
    const previousCatalog = catalog;
    const nextCatalog = catalog.map((item) =>
      item.id === itemId ? { ...item, favorite: !item.favorite } : item,
    );
    setError("");
    setCatalog(nextCatalog);
    try {
      await saveSetup({ setup: storeSetup, base }, { items: nextCatalog });
      await refresh();
    } catch {
      setCatalog(previousCatalog);
      setError("Couldn't update fast-mover pin. Please try again.");
    }
  }

  async function handleSetupSkip() {
    setBusy(true);
    setError("");
    try {
      await saveSetup(
        { setup: storeSetup, base },
        { selectedCategories: storeSetup?.selectedCategories?.length ? undefined : DEFAULT_SETUP_CATEGORIES },
      );
      await refresh();
      setScreen("home");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function addSale(event) {
    event.preventDefault();
    const selected = saleMode === "catalog" ? catalog.find((item) => item.id === saleItem) : null;
    const parsedQty = Math.max(1, Number.parseInt(quantity, 10) || 1);
    const amountCentavos = selected
      ? selected.priceCentavos * parsedQty
      : Math.round(Number(manualAmount) * 100);
    const category = selected?.category ?? quickCategory;
    setBusy(true);
    setError("");
    try {
      await createSale({ item: selected, category, quantity: selected ? parsedQty : 1, amountCentavos, paymentType });
      await refresh();
      setSetupNotice("");
      setLastSavedSale({ label: selected?.name ?? category, amountCentavos, paymentType });
      setManualAmount("");
      setSaleItem("");
      setQuantity(1);
      setScreen("home");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event) {
    event?.preventDefault?.();
    setBusy(true);
    setError("");
    try {
      await saveSetup(
        { setup: storeSetup, base },
        { ownerName: profile.name, storeName: profile.businessName, shareFields: profile.shareFields },
      );
      await refresh();
      setEditingProfileDetails(false);
      setSetupNotice("Profile & sharing preferences saved.");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function createQr(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const nextQr = await createPass({
        shareFields: profile.shareFields,
        period,
        purpose,
        optional: optionalConsent,
        extended: {
          analytics: optionalConsent.share_analytics ? analyticsPayload(analytics) : undefined,
          rewards: optionalConsent.share_rewards_info && rewards ? rewardsPayload(rewards) : undefined,
        },
      });
      setQr(nextQr);
      setCameraMessage("");
      setScreen("customerQr");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setBusy(true);
    setError("");
    try {
      await api.resetDemo();
      setQr(null);
      setOptionalConsent({ share_analytics: false, share_rewards_info: false });
      setLastSavedSale(null);
      setConfirmResetDemo(false);
      setSetupNotice("Demo data reset.");
      await refresh();
      setScreen("home");
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function copyQr() {
    const codeText = qr?.code ?? "";
    if (!codeText) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codeText);
        setCameraMessage("Pass code copied. Paste it on the staff screen.");
        return;
      }
    } catch {
      // Fall through to execCommand fallback
    }

    let textarea;
    try {
      textarea = document.createElement("textarea");
      textarea.value = codeText;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      if (copied) {
        setCameraMessage("Pass code copied. Paste it on the staff screen.");
      } else {
        setCameraMessage("Copy is blocked by this browser. The QR image can still be scanned.");
      }
    } catch {
      setCameraMessage("Copy is blocked by this browser. The QR image can still be scanned.");
    } finally {
      textarea?.remove();
    }
  }

  function toggleShare(field) {
    const shareFields = profile.shareFields.includes(field)
      ? profile.shareFields.filter((entry) => entry !== field)
      : [...profile.shareFields, field];
    setProfile({ ...profile, shareFields });
  }

  function goTo(nextScreen) {
    setError("");
    setScreen(nextScreen);
    window.scrollTo?.({ top: 0, behavior: "instant" });
  }

  const orderedCategories = useMemo(() => {
    const selected = storeSetup?.selectedCategories ?? [];
    if (!selected.length) return CATEGORIES;
    const rest = CATEGORIES.filter((cat) => !selected.includes(cat));
    return [...selected, ...rest];
  }, [storeSetup?.selectedCategories]);

  const displayedCatalogItems = useMemo(() => {
    const query = catalogSearch.trim().toLowerCase();
    const selectedCats = storeSetup?.selectedCategories ?? [];
    if (query) {
      return catalog
        .filter(
          (item) =>
            item.name.toLowerCase().includes(query) ||
            item.category.toLowerCase().includes(query),
        )
        .sort((a, b) => Number(b.favorite) - Number(a.favorite));
    }
    if (catalogFilter === "all_pinned") {
      const pinned = catalog.filter((item) => item.favorite);
      return [...pinned].sort((a, b) => {
        const aIn = selectedCats.includes(a.category) ? 0 : 1;
        const bIn = selectedCats.includes(b.category) ? 0 : 1;
        return aIn - bIn;
      });
    }
    return catalog
      .filter((item) => item.category === catalogFilter)
      .sort((a, b) => Number(b.favorite) - Number(a.favorite));
  }, [catalog, catalogFilter, catalogSearch, storeSetup?.selectedCategories]);

  const hasHomeFilter = Boolean(homeSearch.trim()) || homePaymentFilter !== "all";
  const filteredHomeSales = useMemo(() => {
    if (!hasHomeFilter) {
      return (dashboard?.recentSales ?? []).slice(0, 5);
    }
    const query = homeSearch.trim().toLowerCase();
    const source = allSales.length ? allSales : dashboard?.recentSales ?? [];
    return source
      .filter((sale) => {
        if (homePaymentFilter !== "all" && sale.paymentType !== homePaymentFilter) {
          return false;
        }
        if (!query) return true;
        return (
          (sale.itemName ?? "").toLowerCase().includes(query) ||
          (sale.category ?? "").toLowerCase().includes(query)
        );
      })
      .slice(0, 20);
  }, [allSales, dashboard?.recentSales, hasHomeFilter, homePaymentFilter, homeSearch]);

  const selectedItem =
    saleMode === "catalog" ? catalog.find((item) => item.id === saleItem) : null;
  const saleTotal = selectedItem
    ? selectedItem.priceCentavos * Math.max(1, Number.parseInt(quantity, 10) || 1)
    : saleMode === "quick"
      ? Math.round(Number(manualAmount || 0) * 100)
      : 0;
  const timeLabel =
    secondsLeft > 0
      ? `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`
      : "Expired";
  const qrProgressPercent = Math.max(0, Math.min(100, (secondsLeft / 300) * 100));

  const pageTitle = {
    home: "Today at your store",
    addSale: "Add a sale",
    profile: "Your sharing choices",
    share: "Start a branch visit",
    customerQr: "Your branch pass",
    rewards: "Alalay Suki Rewards",
    confirmation: "Your visit is confirmed",
    storeSetup: "Set up your store",
  }[screen] ?? "Alalay";

  const previewValue = (field) =>
    field === "store_name" ? profile.businessName : field === "owner_name" ? profile.name : "Included";

  const navItems = [
    ["home", "Home", "home"],
    ["addSale", "Add", "plus"],
    ["share", "Share", "share"],
    ["rewards", "Rewards", "star"],
    ["profile", "Profile", "user"],
  ];

  const pinnedItemsCount = catalog.filter((item) => item.favorite).length;
  const setupCategoriesCount = storeSetup?.selectedCategories?.length ?? DEFAULT_SETUP_CATEGORIES.length;

  return (
    <div className="alalay-app app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Topbar role="owner" onHome={onHome} />
      {pointsToast && (
        <div className="points-toast" role="status" aria-live="polite" key={pointsToast.at}>
          <span className="points-toast__icon" aria-hidden="true">
            <Icon name="star" size={18} />
          </span>
          <span className="points-toast__copy">
            <strong className="num">+{pointsToast.points} Alalay Points Earned!</strong>
            <small>
              Verified branch visit
              {rewards ? ` · ${rewards.points.toLocaleString("en-PH")} pts · ${rewards.tier}` : ""}
            </small>
          </span>
          <button
            type="button"
            className="points-toast__close"
            aria-label="Dismiss points notice"
            onClick={() => setPointsToast(null)}
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      )}

      <main id="main-content" className="main-content main-content--customer">
        {screen !== "storeSetup" && (
          <div className="page-heading">
            {screen !== "home" && (
              <button type="button" className="back-button" onClick={() => goTo("home")} aria-label="Back">
                <Icon name="back" />
              </button>
            )}
            <div>
              <h1>{pageTitle}</h1>
              <p>{profile?.businessName || "Maria's Sari-Sari Store"}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" aria-label="Dismiss error" onClick={() => setError("")}>
              <Icon name="close" size={17} />
            </button>
          </div>
        )}

        {screen === "storeSetup" && (
          <StoreSetupWizard
            key={`${wizardLaunch.step}-${wizardLaunch.showCustomForm}-${wizardLaunch.customName}`}
            storeName={profile?.businessName}
            initialCategories={storeSetup?.selectedCategories}
            initialItems={catalog}
            initialStep={wizardLaunch.step}
            initialShowCustomForm={wizardLaunch.showCustomForm}
            initialCustomName={wizardLaunch.customName}
            isRerun={Boolean(storeSetup?.completed)}
            onComplete={handleSetupComplete}
            onSkip={handleSetupSkip}
            onCancel={() => goTo(wizardLaunch.returnTo || "home")}
            busy={busy}
          />
        )}

        {screen === "home" && (
          <div className="screen-enter">
            {lastSavedSale && (
              <div className="undo-toast" role="status" aria-live="polite">
                <span className="undo-toast__icon">
                  <Icon name="check" size={16} />
                </span>
                <span className="undo-toast__copy">
                  <strong>Saved {lastSavedSale.label}</strong>
                  <small>
                    {money(lastSavedSale.amountCentavos)} ·{" "}
                    {lastSavedSale.paymentType === "e_wallet" ? "E-wallet" : "Cash"}
                  </small>
                </span>
                <button
                  type="button"
                  className="undo-toast__close"
                  aria-label="Dismiss saved notice"
                  onClick={() => setLastSavedSale(null)}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            )}

            {setupNotice && (
              <div className="status-toast" role="status" aria-live="polite">
                <span className="undo-toast__icon">
                  <Icon name="check" size={16} />
                </span>
                <span className="status-toast__text">{setupNotice}</span>
                <button
                  type="button"
                  className="undo-toast__close"
                  aria-label="Dismiss notice"
                  onClick={() => setSetupNotice("")}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            )}

            {dashboard === null ? (
              <div className="skeleton-stack" aria-label="Loading dashboard">
                <div className="skeleton-card">
                  <div className="skeleton-line skeleton-line--sm" />
                  <div className="skeleton-line skeleton-line--xl" />
                  <div className="skeleton-line skeleton-line--md" />
                </div>
                <div className="skeleton-card">
                  <div className="skeleton-line skeleton-line--md" />
                  <div className="skeleton-line skeleton-line--lg" />
                </div>
              </div>
            ) : (
              <>
                <section className="transfer-sheet" aria-label="Sales summary">
                  <div className="transfer-sheet__top">
                    <span>SALES TOTAL · TODAY</span>
                    <span
                      className={`status-chip ${
                        breakdown?.todayCount > 0 ? "status-chip--emerald" : "status-chip--neutral"
                      }`}
                    >
                      {todayMetrics?.failed
                        ? "Summary unavailable"
                        : breakdown?.todayCount > 0
                          ? `${breakdown.todayCount} ${breakdown.todayCount === 1 ? "sale" : "sales"} today`
                          : "No sales yet today"}
                    </span>
                  </div>

                  <strong className="today-total">{money(dashboard?.todayCentavos)}</strong>

                  {breakdown?.failed ? (
                    <div className="breakdown-error">
                      <span>Could not load payment split.</span>
                      <button type="button" onClick={() => refreshCustomer()}>
                        Retry
                      </button>
                    </div>
                  ) : (
                    <div className="split-summary" aria-label="Cash and E-wallet breakdown">
                      <div className="split-bar" aria-hidden="true">
                        {breakdown?.todayCentavos > 0 ? (
                          <>
                            {breakdown.cashPercent > 0 && (
                              <span
                                className="split-bar__cash"
                                style={{ width: `${breakdown.cashPercent}%` }}
                              />
                            )}
                            {breakdown.eWalletPercent > 0 && (
                              <span
                                className="split-bar__wallet"
                                style={{ width: `${breakdown.eWalletPercent}%` }}
                              />
                            )}
                          </>
                        ) : (
                          <span className="split-bar__empty" />
                        )}
                      </div>

                      <div className="summary-pills">
                        <span className="summary-pill summary-pill--cash">
                          <span className="pill-dot pill-dot--cash" aria-hidden="true" />
                          Cash · {money(breakdown?.cashCentavos ?? 0)}
                          {breakdown?.todayCentavos > 0 ? ` (${breakdown.cashPercent}%)` : ""}
                        </span>
                        <span className="summary-pill summary-pill--wallet">
                          <span className="pill-dot pill-dot--wallet" aria-hidden="true" />
                          E-wallet · {money(breakdown?.eWalletCentavos ?? 0)}
                          {breakdown?.todayCentavos > 0 ? ` (${breakdown.eWalletPercent}%)` : ""}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="transfer-sheet__bottom">
                    <div className="week-stat">
                      <span>This week</span>
                      <strong>{money(dashboard?.weekCentavos)}</strong>
                    </div>
                    {breakdown?.topCategory && (
                      <span className="top-category-badge">
                        <CategoryIcon category={breakdown.topCategory} size={14} />
                        <span>
                          Top{breakdown.topCategoryScope === "recent" ? " (7d)" : ""}:{" "}
                          {breakdown.topCategory}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="perforation" aria-hidden="true">
                    {Array.from({ length: 38 }, (_, index) => (
                      <span key={index} />
                    ))}
                  </div>
                </section>

                <Button
                  className="button--wide add-sale-cta"
                  onClick={() => {
                    setSaleMode("catalog");
                    goTo("addSale");
                  }}
                >
                  <Icon name="plus" />
                  Add a sale
                </Button>

                <StoreAnalyticsView analytics={analytics} />
                <section className="recent-section">
                  <div className="section-heading">
                    <h2>Recent sales</h2>
                    <span>
                      {hasHomeFilter
                        ? `${filteredHomeSales.length} matching`
                        : "Latest first"}
                    </span>
                  </div>

                  {(dashboard?.recentSales?.length > 0 || allSales.length > 0) && (
                    <div className="home-sales-controls">
                      <div className="search-bar">
                        <span className="search-bar__icon" aria-hidden="true">
                          <Icon name="search" size={16} />
                        </span>
                        <input
                          type="search"
                          placeholder="Search sales by item or category…"
                          aria-label="Search recent sales"
                          value={homeSearch}
                          onChange={(event) => setHomeSearch(event.target.value)}
                        />
                        {homeSearch && (
                          <button
                            type="button"
                            className="search-bar__clear"
                            aria-label="Clear sales search"
                            onClick={() => setHomeSearch("")}
                          >
                            <Icon name="close" size={15} />
                          </button>
                        )}
                      </div>

                      <div className="sales-filter-pills" role="group" aria-label="Filter sales by payment">
                        {[
                          ["all", "All", ""],
                          ["cash", "Cash", "is-cash"],
                          ["e_wallet", "E-wallet", "is-wallet"],
                        ].map(([value, label, modifier]) => (
                          <button
                            type="button"
                            key={value}
                            className={`${homePaymentFilter === value ? "is-selected" : ""} ${modifier}`}
                            onClick={() => setHomePaymentFilter(value)}
                            aria-pressed={homePaymentFilter === value}
                          >
                            {value === "cash" && <Icon name="cash" size={14} />}
                            {value === "e_wallet" && <Icon name="wallet" size={14} />}
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredHomeSales.length ? (
                    <div className="sale-list">
                      {filteredHomeSales.map((sale) => {
                        const catIndex = Math.max(0, CATEGORIES.indexOf(sale.category));
                        return (
                          <div className="sale-row" key={sale.id}>
                            <div className={`sale-row__mark sale-row__mark--${catIndex}`}>
                              <CategoryIcon category={sale.category} size={17} />
                            </div>
                            <div className="sale-row__info">
                              <strong>
                                {sale.itemName ?? sale.category}
                                {sale.quantity > 1 ? ` ×${sale.quantity}` : ""}
                              </strong>
                              <div className="sale-row__meta">
                                <span>
                                  {sale.category} · {timeOnly(sale.occurredAt)}
                                </span>
                                <span
                                  className={`payment-pill payment-pill--${
                                    sale.paymentType === "e_wallet" ? "wallet" : "cash"
                                  }`}
                                >
                                  {sale.paymentType === "e_wallet" ? "E-wallet" : "Cash"}
                                </span>
                              </div>
                            </div>
                            <div className="sale-row__right">
                              <strong className="sale-row__amount">{money(sale.amountCentavos)}</strong>
                              </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : hasHomeFilter ? (
                    <div className="empty-card">
                      <Icon name="search" size={20} />
                      <p>No sales match your current search or payment filter.</p>
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => {
                          setHomeSearch("");
                          setHomePaymentFilter("all");
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    <div className="empty-card">
                      <Icon name="receipt" size={22} />
                      <p>No sales yet. Tap “Add a sale” above to record your first sale.</p>
                    </div>
                  )}
                </section>

                {latest && (
                  <button
                    type="button"
                    className="latest-receipt"
                    onClick={() => {
                      setReceipt(latest);
                      goTo("confirmation");
                    }}
                  >
                    <span className="receipt-icon">
                      <Icon name="check" size={18} />
                    </span>
                    <span>
                      <strong>Latest branch confirmation</strong>
                      <small>
                        {purposeLabel(latest.purpose)} · {dateTime(latest.submittedAt)}
                      </small>
                    </span>
                    <Icon name="arrow" size={18} />
                  </button>
                )}

                <section className="consent-strip">
                  <span className="consent-strip__label">YOUR SHARING COPY</span>
                  <div className="consent-strip__content">
                    <strong>{profile?.shareFields?.length ?? 0} fields selected</strong>
                    <span>
                      {profile?.shareFields
                        ?.map((field) => SHARE_OPTIONS.find(([key]) => key === field)?.[1])
                        .join(" · ") || "Nothing selected yet"}
                    </span>
                  </div>
                  <span className="consent-strip__seam" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => goTo("share")}
                    aria-label="Choose what to share"
                  >
                    <Icon name="arrow" size={18} />
                  </button>
                </section>

                <div className="demo-disclaimer">DEMO MODE · SAMPLE DATA ON THIS DEVICE</div>
              </>
            )}
          </div>
        )}

        {screen === "addSale" && (
          <form className="form-stack screen-enter" onSubmit={addSale}>
            <div className="form-intro">
              <span className="form-icon">
                <Icon name="plus" />
              </span>
              <p>Tap a fast mover or enter a quick peso amount. Your dashboard updates right away.</p>
            </div>

            <fieldset className="choice-field">
              <legend>How would you like to add this sale?</legend>
              <div className="segmented-control">
                <button
                  type="button"
                  className={saleMode === "catalog" ? "is-selected" : ""}
                  onClick={() => setSaleMode("catalog")}
                  aria-pressed={saleMode === "catalog"}
                >
                  Fast movers
                </button>
                <button
                  type="button"
                  className={saleMode === "quick" ? "is-selected" : ""}
                  onClick={() => {
                    setSaleMode("quick");
                    setSaleItem("");
                  }}
                  aria-pressed={saleMode === "quick"}
                >
                  Quick amount
                </button>
              </div>
            </fieldset>

            {saleMode === "catalog" ? (
              <>
                <div className="search-bar">
                  <span className="search-bar__icon" aria-hidden="true">
                    <Icon name="search" size={16} />
                  </span>
                  <input
                    type="search"
                    placeholder="Search items or categories…"
                    aria-label="Search store catalog"
                    value={catalogSearch}
                    onChange={(event) => {
                      setCatalogSearch(event.target.value);
                      setSaleItem("");
                    }}
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      className="search-bar__clear"
                      aria-label="Clear item search"
                      onClick={() => setCatalogSearch("")}
                    >
                      <Icon name="close" size={15} />
                    </button>
                  )}
                </div>

                {!catalogSearch.trim() && (
                  <fieldset className="category-picker">
                    <div className="category-picker__head">
                      <legend>Filter by category</legend>
                      <button
                        type="button"
                        className="manage-inline-btn"
                        onClick={() => openStoreSetup({ step: 2, returnTo: "addSale" })}
                      >
                        <Icon name="sliders" size={14} />
                        <span>Manage</span>
                      </button>
                    </div>
                    <div className="category-pills" aria-label="Filter items by category">
                      <button
                        type="button"
                        className={catalogFilter === "all_pinned" ? "is-selected" : ""}
                        onClick={() => {
                          setCatalogFilter("all_pinned");
                          setSaleItem("");
                          setQuantity(1);
                        }}
                        aria-pressed={catalogFilter === "all_pinned"}
                      >
                        <Icon name="pin" size={14} />
                        <span>All pinned</span>
                      </button>
                      {orderedCategories.map((category) => (
                        <button
                          type="button"
                          key={category}
                          className={catalogFilter === category ? "is-selected" : ""}
                          onClick={() => {
                            setCatalogFilter(category);
                            setSaleItem("");
                            setQuantity(1);
                          }}
                          aria-pressed={catalogFilter === category}
                        >
                          <CategoryIcon category={category} size={15} />
                          <span>{category}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}

                {displayedCatalogItems.length ? (
                  <div className="favorite-grid" aria-label="Tappable store items">
                    {displayedCatalogItems.map((item) => (
                      <div
                        key={item.id}
                        className={`favorite-tile-card ${saleItem === item.id ? "is-selected" : ""}`}
                      >
                        <button
                          type="button"
                          className="favorite-tile__select"
                          onClick={() => {
                            setSaleItem(item.id);
                            setManualAmount("");
                            setQuantity(1);
                          }}
                          aria-pressed={saleItem === item.id}
                        >
                          <span className="favorite-tile__cat">{item.category}</span>
                          <span className="favorite-tile__name">{item.name}</span>
                          <strong>{money(item.priceCentavos)}</strong>
                          <small>per {item.unit}</small>
                        </button>
                        <button
                          type="button"
                          className={`favorite-tile__pin-btn ${item.favorite ? "is-pinned" : ""}`}
                          onClick={() => handleTogglePin(item.id)}
                          aria-pressed={item.favorite}
                          aria-label={
                            item.favorite
                              ? `Unpin ${item.name} from fast movers`
                              : `Pin ${item.name} as fast mover`
                          }
                        >
                          <Icon name={item.favorite ? "pinFilled" : "pin"} size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : catalogSearch.trim() ? (
                  <div className="empty-card">
                    <Icon name="search" size={20} />
                    <p>No items matched “{catalogSearch.trim()}” in your catalog.</p>
                    <div className="empty-card__actions">
                      <button
                        type="button"
                        className="button button--primary"
                        onClick={() =>
                          openStoreSetup({
                            step: 2,
                            showCustomForm: true,
                            customName: catalogSearch.trim(),
                            returnTo: "addSale",
                          })
                        }
                      >
                        <Icon name="plus" size={16} />
                        <span>Add “{catalogSearch.trim()}” as custom item</span>
                      </button>
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => setCatalogSearch("")}
                      >
                        Clear search
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="empty-card">
                    <Icon name="pin" size={20} />
                    <p>
                      {catalogFilter === "all_pinned"
                        ? "No fast movers pinned yet. Pin items in Manage or switch to Quick amount."
                        : `No items listed under ${catalogFilter}.`}
                    </p>
                    <div className="empty-card__actions">
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => setSaleMode("quick")}
                      >
                        Use Quick amount
                      </button>
                      <button
                        type="button"
                        className="button button--text"
                        onClick={() => openStoreSetup({ step: 2, returnTo: "addSale" })}
                      >
                        Manage fast movers
                      </button>
                    </div>
                  </div>
                )}

                {selectedItem && (
                  <div className="qty-panel" aria-label={`Quantity for ${selectedItem.name}`}>
                    <div className="qty-panel__row">
                      <div>
                        <span className="field__label">Quantity · {selectedItem.name}</span>
                        <small className="qty-panel__unit">
                          {money(selectedItem.priceCentavos)} per {selectedItem.unit}
                        </small>
                      </div>
                      <div className="qty-stepper">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => setQuantity((q) => Math.max(1, Number(q || 1) - 1))}
                          disabled={Number(quantity) <= 1}
                        >
                          <Icon name="minus" size={16} />
                        </button>
                        <span className="qty-stepper__value" aria-live="polite">
                          {Math.max(1, Number.parseInt(quantity, 10) || 1)}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => setQuantity((q) => Math.max(1, Number(q || 1) + 1))}
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="qty-chips" aria-label="Quick quantity shortcuts">
                      {[1, 2, 3, 5].map((presetQty) => (
                        <button
                          type="button"
                          key={presetQty}
                          className={Number(quantity) === presetQty ? "is-selected" : ""}
                          onClick={() => setQuantity(presetQty)}
                        >
                          ×{presetQty}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="quick-amount-header">
                  <Field
                    label="Sale amount (PHP)"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={manualAmount}
                    onChange={(event) => setManualAmount(event.target.value)}
                    required
                  />
                  {Number(manualAmount) > 0 && (
                    <button
                      type="button"
                      className="sheet-reset-btn"
                      onClick={() => setManualAmount("")}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="amount-presets" aria-label="Add to sale amount">
                  {[10, 20, 50, 100].map((amount) => (
                    <button
                      type="button"
                      key={amount}
                      onClick={() =>
                        setManualAmount((current) => (Number(current || 0) + amount).toFixed(2))
                      }
                    >
                      +₱{amount}
                    </button>
                  ))}
                </div>
                <fieldset className="category-picker">
                  <legend>Category</legend>
                  <div className="category-pills" aria-label="Sale category">
                    {orderedCategories.map((category) => (
                      <button
                        type="button"
                        key={category}
                        className={quickCategory === category ? "is-selected" : ""}
                        onClick={() => setQuickCategory(category)}
                        aria-pressed={quickCategory === category}
                      >
                        <CategoryIcon category={category} size={15} />
                        <span>{category}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            <fieldset className="choice-field">
              <legend>Payment type</legend>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`payment-choice payment-choice--cash ${
                    paymentType === "cash" ? "is-selected" : ""
                  }`}
                  onClick={() => setPaymentType("cash")}
                  aria-pressed={paymentType === "cash"}
                >
                  <Icon name="cash" size={17} />
                  <span>Cash</span>
                </button>
                <button
                  type="button"
                  className={`payment-choice payment-choice--wallet ${
                    paymentType === "e_wallet" ? "is-selected" : ""
                  }`}
                  onClick={() => setPaymentType("e_wallet")}
                  aria-pressed={paymentType === "e_wallet"}
                >
                  <Icon name="wallet" size={17} />
                  <span>E-wallet</span>
                </button>
              </div>
            </fieldset>

            <div className="amount-preview">
              <span>Sale total</span>
              <strong>{money(saleTotal)}</strong>
            </div>

            <Button type="submit" className="button--wide add-sale-submit" disabled={busy || saleTotal <= 0}>
              {busy ? "Saving…" : "Save sale"}
              <Icon name="arrow" />
            </Button>
          </form>
        )}

        {screen === "profile" && profile && (
          <div className="profile-hub screen-enter">
            {setupNotice && (
              <div className="status-toast" role="status" aria-live="polite">
                <span className="undo-toast__icon">
                  <Icon name="check" size={16} />
                </span>
                <span className="status-toast__text">{setupNotice}</span>
                <button
                  type="button"
                  className="undo-toast__close"
                  aria-label="Dismiss notice"
                  onClick={() => setSetupNotice("")}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            )}

            {/* 1. Store Identity Card */}
            <section className="hub-card" aria-label="Store identity">
              <div className="hub-card__head">
                <div className="hub-identity">
                  <span className="hub-identity__avatar">
                    <Icon name="store" size={22} />
                  </span>
                  <div className="hub-identity__meta">
                    <strong>{profile.businessName || "Your Sari-Sari Store"}</strong>
                    <span>{profile.name}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="manage-inline-btn"
                  onClick={() => setEditingProfileDetails((open) => !open)}
                  aria-expanded={editingProfileDetails}
                >
                  <Icon name={editingProfileDetails ? "close" : "edit"} size={14} />
                  <span>{editingProfileDetails ? "Close" : "Edit"}</span>
                </button>
              </div>

              <div className="hub-meta-list">
                <div className="hub-meta-row">
                  <span>Branch</span>
                  <strong>{storeSetup?.branchName || "Not set"}</strong>
                </div>
              </div>

              <div className="hub-stat-strip" aria-label="Store record stats">
                <div className="hub-stat">
                  <strong>{setupCategoriesCount}</strong>
                  <span>Active categories</span>
                </div>
                <div className="hub-stat">
                  <strong>{pinnedItemsCount}</strong>
                  <span>Pinned fast movers</span>
                </div>
                <div className="hub-stat">
                  <strong>{allSales.length}</strong>
                  <span>Sales logged</span>
                </div>
              </div>

              {editingProfileDetails && (
                <form className="form-stack" onSubmit={saveProfile}>
                  <Field
                    label="Your name"
                    value={profile.name}
                    onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                    autoComplete="name"
                    required
                  />
                  <Field
                    label="Store name"
                    value={profile.businessName}
                    onChange={(event) => setProfile({ ...profile, businessName: event.target.value })}
                    autoComplete="organization"
                    required
                  />
                  <Button type="submit" className="button--wide" disabled={busy}>
                    {busy ? "Saving…" : "Save store details"}
                    <Icon name="check" size={16} />
                  </Button>
                </form>
              )}
            </section>

            {/* 2. Store Management Card */}
            <section className="hub-card" aria-label="Store catalog management">
              <h2 className="hub-card__title">Store management</h2>
              <div className="hub-action-list">
                <button
                  type="button"
                  className="profile-action-row"
                  onClick={() => openStoreSetup({ step: 1, returnTo: "profile" })}
                >
                  <span className="profile-action-row__left">
                    <span className="profile-action-row__icon">
                      <Icon name="layers" size={17} />
                    </span>
                    <span className="profile-action-row__text">
                      <strong>Edit categories</strong>
                      <small>{setupCategoriesCount} categories active</small>
                    </span>
                  </span>
                  <Icon name="chevronRight" size={17} />
                </button>

                <button
                  type="button"
                  className="profile-action-row"
                  onClick={() => openStoreSetup({ step: 2, returnTo: "profile" })}
                >
                  <span className="profile-action-row__left">
                    <span className="profile-action-row__icon">
                      <Icon name="pin" size={17} />
                    </span>
                    <span className="profile-action-row__text">
                      <strong>Manage fast movers &amp; prices</strong>
                      <small>{pinnedItemsCount} items pinned to Add a Sale</small>
                    </span>
                  </span>
                  <Icon name="chevronRight" size={17} />
                </button>

                <button
                  type="button"
                  className="profile-action-row"
                  onClick={() =>
                    openStoreSetup({ step: 2, showCustomForm: true, returnTo: "profile" })
                  }
                >
                  <span className="profile-action-row__left">
                    <span className="profile-action-row__icon">
                      <Icon name="plus" size={17} />
                    </span>
                    <span className="profile-action-row__text">
                      <strong>Add custom item</strong>
                      <small>Create your own fast-tap tile</small>
                    </span>
                  </span>
                  <Icon name="chevronRight" size={17} />
                </button>
              </div>
            </section>

            {/* 3. Branch & Sharing Card */}
            <section className="hub-card" aria-label="Branch confirmation and sharing settings">
              <div className="hub-sharing-summary">
                <h2 className="hub-card__title">Branch &amp; sharing</h2>
                <span className="hub-sharing-pill">
                  {profile.shareFields.length} of {SHARE_OPTIONS.length} shared
                </span>
              </div>

              {latest ? (
                <button
                  type="button"
                  className="latest-receipt"
                  style={{ marginBottom: 0 }}
                  onClick={() => {
                    setReceipt(latest);
                    goTo("confirmation");
                  }}
                >
                  <span className="receipt-icon">
                    <Icon name="building" size={17} />
                  </span>
                  <span>
                    <strong>
                      {latest.branchName} · {purposeLabel(latest.purpose)}
                    </strong>
                    <small>Confirmed {dateTime(latest.submittedAt)}</small>
                  </span>
                  <Icon name="chevronRight" size={17} />
                </button>
              ) : (
                <div className="hub-branch-box">
                  <p>
                    No branch submission yet. Choose what you want to share and generate a
                    5-minute QR pass when visiting a branch.
                  </p>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => goTo("share")}
                  >
                    <Icon name="qr" size={16} />
                    Start a branch visit
                  </button>
                </div>
              )}

              <form className="form-stack" onSubmit={saveProfile}>
                <fieldset className="share-options">
                  <legend>Fields included in your QR pass</legend>
                  <p>Nothing is shared unless you turn it on here.</p>
                  {SHARE_OPTIONS.map(([field, label, detail]) => {
                    const enabled = profile.shareFields.includes(field);
                    return (
                      <label className="share-option" key={field}>
                        <span className="share-option__copy">
                          <strong>{label}</strong>
                          <small>{detail}</small>
                        </span>
                        <span className="share-option__control">
                          <span className={`share-state-label ${enabled ? "is-on" : ""}`}>
                            {enabled ? "Included" : "Private"}
                          </span>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => toggleShare(field)}
                          />
                          <span className="share-switch" aria-hidden="true" />
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <div className="button-row">
                  <Button type="submit" disabled={busy}>
                    {busy ? "Saving…" : "Save choices"}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => goTo("share")}>
                    <Icon name="share" size={16} />
                    Share QR
                  </Button>
                </div>
              </form>
            </section>

            {/* 4. Demo Controls Card */}
            <section className="hub-card" aria-label="Demo controls">
              <h2 className="hub-card__title">Demo controls</h2>
              <Button type="button" variant="secondary" className="button--wide" onClick={onSwitch}>
                <Icon name="logOut" size={16} />
                Switch to CL Staff view
              </Button>
              {!confirmResetDemo ? (
                <button
                  type="button"
                  className="button button--danger-outline button--wide"
                  onClick={() => setConfirmResetDemo(true)}
                  disabled={busy}
                >
                  <Icon name="reset" size={16} />
                  Reset demo data
                </button>
              ) : (
                <div className="delete-confirm-box" role="alert">
                  <p>Reset all demo sales, store setup, and QR passes to starting data?</p>
                  <div className="delete-confirm-actions">
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => setConfirmResetDemo(false)}
                      disabled={busy}
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={resetDemo}
                      disabled={busy}
                    >
                      {busy ? "Resetting…" : "Yes, reset demo"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {screen === "rewards" && <RewardsView rewards={rewards} />}
        {screen === "share" && profile && (
          <form className="form-stack screen-enter" onSubmit={createQr}>
            <div className="share-intro">
              <div className="share-intro__seal">
                <Icon name="share" size={24} />
              </div>
              <div>
                <h2>You choose what travels.</h2>
                <p className="privacy-warning">
                  <Icon name="shield" size={13} />
                  <span>Individual sales and full ID numbers are never included.</span>
                </p>
              </div>
            </div>

            <div className="copy-preview">
              <div className="copy-preview__head">
                <span>YOUR COPY</span>
                <span>{profile.shareFields.length} SELECTED</span>
              </div>
              {profile.shareFields.length ? (
                profile.shareFields.map((field) => (
                  <div className="preview-line" key={field}>
                    <span>{SHARE_OPTIONS.find(([key]) => key === field)?.[1]}</span>
                    <strong>{previewValue(field)}</strong>
                  </div>
                ))
              ) : (
                <p className="empty-state">Choose fields in Profile before creating a pass.</p>
              )}
              <div className="copy-preview__seam" aria-hidden="true">
                {Array.from({ length: 38 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
              <div className="copy-preview__foot">
                <span>YOUR CHOICE</span>
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={() => goTo("profile")}
                >
                  Edit fields
                </button>
              </div>
            </div>

            <fieldset className="optional-consent">
              <legend>
                <span className="optional-consent__tag">Optional</span>
                Share extended insights with CL Staff
              </legend>
              <p>Off unless you turn it on. Applies only to the pass you create now.</p>
              {OPTIONAL_CONSENT.map(([field, label, detail]) => {
                const enabled = optionalConsent[field];
                return (
                  <label className="share-option" key={field}>
                    <span className="share-option__copy">
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <span className="share-option__control">
                      <span className={`share-state-label ${enabled ? "is-on" : ""}`}>
                        {enabled ? "Included" : "Private"}
                      </span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => setOptionalConsent((current) => ({ ...current, [field]: !current[field] }))}
                      />
                      <span className="share-switch" aria-hidden="true" />
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <fieldset className="choice-field">
              <legend>Reason for visit</legend>
              <div className="purpose-pills">
                {Object.entries(PURPOSE_LABELS).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={purpose === value ? "is-selected" : ""}
                    onClick={() => setPurpose(value)}
                    aria-pressed={purpose === value}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="choice-field">
              <legend>Sales period</legend>
              <div className="purpose-pills">
                {PERIODS.map((label) => (
                  <button
                    type="button"
                    key={label}
                    className={period === label ? "is-selected" : ""}
                    onClick={() => setPeriod(label)}
                    aria-pressed={period === label}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <Button
              type="submit"
              className="button--wide"
              disabled={busy || !profile.shareFields.length}
            >
              {busy ? "Preparing pass…" : "Create 5-minute QR pass"}
              <Icon name="qr" />
            </Button>
            <p className="helper-note">
              The QR holds a one-time code only. It expires in five minutes and works in this demo.
            </p>
          </form>
        )}

        {screen === "customerQr" && qr && (
          <section className="qr-page screen-enter">
            <div className="qr-paper">
              <div className="qr-paper__top">
                <span>{purposeLabel(purpose)} · {qr.period}</span>
                <span className={`qr-timer ${secondsLeft === 0 ? "qr-timer--expired" : ""}`}>
                  <Icon name="clock" size={15} />
                  {timeLabel}
                </span>
              </div>

              <div className="qr-progress-track" aria-hidden="true">
                <div
                  className={`qr-progress-fill ${secondsLeft === 0 ? "is-expired" : ""}`}
                  style={{ width: `${qrProgressPercent}%` }}
                />
              </div>

              <div className="qr-code">
                <QRCodeSVG
                  value={qr.code}
                  size={220}
                  level="M"
                  includeMargin={false}
                  aria-label="One-time branch QR code"
                />
              </div>
              <span className="qr-code-stamp">{qr.code}</span>
              <strong>Show this to branch staff</strong>
              <p>Only the selections on your sharing copy are attached.</p>
              <div className="perforation perforation--qr" aria-hidden="true">
                {Array.from({ length: 38 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
              <div className="qr-fields">
                <span>IN THIS COPY</span>
                <strong>
                  {[
                    ...qr.includedFields.map((field) => SHARE_OPTIONS.find(([key]) => key === field)?.[1]),
                    ...(qr.optional?.share_analytics ? ["30-day analytics"] : []),
                    ...(qr.optional?.share_rewards_info ? ["Suki tier & readiness"] : []),
                  ].join(" · ")}
                </strong>
              </div>
            </div>

            {secondsLeft === 0 && (
              <div className="error-banner" role="alert">
                <span>This pass expired. Create a new pass to continue at the counter.</span>
              </div>
            )}

            <div className="button-row">
              <Button variant="secondary" onClick={copyQr} disabled={secondsLeft === 0}>
                <Icon name="copy" />
                Copy code
              </Button>
              <Button
                variant={secondsLeft === 0 ? "primary" : "secondary"}
                onClick={() => goTo("share")}
              >
                {secondsLeft === 0 ? "Create new pass" : "New pass"}
              </Button>
            </div>

            {cameraMessage && (
              <p className="helper-note" role="status">
                {cameraMessage}
              </p>
            )}

            {qr.snapshot && (
              <details className="details-panel">
                <summary>Review what staff will see</summary>
                <div className="shared-review-list">
                  <SnapshotLines snapshot={qr.snapshot} />
                </div>
              </details>
            )}
          </section>
        )}

        {screen === "confirmation" && receipt && (
          <section className="receipt-page screen-enter">
            <div className="customer-confirmation">
              <span className="confirmation-check">
                <Icon name="check" size={26} />
              </span>
              <h2>You&apos;re all set, {receipt.form.name?.split(" ")[0]}.</h2>
              <p>
                Your {purposeLabel(receipt.purpose).toLowerCase()} details were received by the
                branch.
              </p>
            </div>
            <div className="confirmation-slip">
              <div className="copy-preview__head">
                <span>YOUR COPY</span>
                <span>CONFIRMED</span>
              </div>
              <div className="preview-line">
                <span>Purpose</span>
                <strong>{purposeLabel(receipt.purpose)}</strong>
              </div>
              <div className="preview-line">
                <span>Branch</span>
                <strong>{receipt.branchName}</strong>
              </div>
              <div className="preview-line">
                <span>Date and time</span>
                <strong>{dateTime(receipt.submittedAt)}</strong>
              </div>
              <div className="copy-preview__seam" aria-hidden="true">
                {Array.from({ length: 38 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
              <div className="copy-preview__foot">
                <span>YOUR COPY</span>
                <span>KEEP FOR REFERENCE</span>
              </div>
            </div>
            <p className="helper-note">
              This receipt confirms a demo submission only. It is not a loan approval or identity
              verification.
            </p>
            <Button
              className="button--wide"
              onClick={() => {
                setReceipt(null);
                goTo("home");
              }}
            >
              Back to my store
              <Icon name="home" />
            </Button>
          </section>
        )}
      </main>

      {screen !== "storeSetup" && (
        <nav className="bottom-nav" aria-label="Customer navigation">
          {navItems.map(([destination, label, icon]) => (
            <button
              key={destination}
              type="button"
              className={screen === destination ? "is-active" : ""}
              onClick={() => goTo(destination)}
              aria-current={screen === destination ? "page" : undefined}
            >
              <Icon name={icon} size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
      <footer className="app-footer">
        <span>ALALAY · DEMO EXPERIENCE</span>
      </footer>
    </div>
  );
}
