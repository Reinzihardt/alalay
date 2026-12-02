import { useMemo, useState } from "react";
import { CATEGORIES, DEFAULT_SETUP_CATEGORIES } from "../lib/constants.js";
import { CategoryIcon, Icon } from "./Icons.jsx";

const UNIT_OPTIONS = ["piece", "pack", "sachet", "bottle", "cup", "kilo"];

const formatPrice = (centavos = 0) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: centavos % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);

export function StoreSetupWizard({
  storeName,
  initialCategories,
  initialItems,
  initialStep = 1,
  initialShowCustomForm = false,
  initialCustomName = "",
  isRerun = false,
  onComplete,
  onSkip,
  onCancel,
  busy = false,
}) {
  const [step, setStep] = useState(initialStep === 2 ? 2 : 1);
  const [selectedCategories, setSelectedCategories] = useState(() =>
    initialCategories?.length ? [...initialCategories] : [...DEFAULT_SETUP_CATEGORIES],
  );
  const [items, setItems] = useState(() =>
    (initialItems ?? []).map((item) => ({ ...item })),
  );

  const [stepError, setStepError] = useState("");
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [priceError, setPriceError] = useState("");

  const [showCustomForm, setShowCustomForm] = useState(Boolean(initialShowCustomForm));
  const [customName, setCustomName] = useState(initialCustomName ?? "");
  const [customPrice, setCustomPrice] = useState("");
  const [customCategory, setCustomCategory] = useState(() =>
    initialCategories?.[0] ?? DEFAULT_SETUP_CATEGORIES[0],
  );
  const [customUnit, setCustomUnit] = useState("piece");
  const [customError, setCustomError] = useState("");

  const visibleItems = useMemo(
    () => items.filter((item) => selectedCategories.includes(item.category)),
    [items, selectedCategories],
  );

  const pinnedCount = useMemo(
    () => visibleItems.filter((item) => item.favorite).length,
    [visibleItems],
  );

  function toggleCategory(category) {
    setStepError("");
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((entry) => entry !== category)
        : [...prev, category],
    );
  }

  function goToStepTwo() {
    if (!selectedCategories.length) {
      setStepError("Pick at least one category your store sells.");
      return;
    }
    setStepError("");
    if (!selectedCategories.includes(customCategory)) {
      setCustomCategory(selectedCategories[0]);
    }
    setStep(2);
    window.scrollTo?.({ top: 0, behavior: "instant" });
  }

  function togglePin(itemId) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, favorite: !item.favorite } : item,
      ),
    );
  }

  function startPriceEdit(item) {
    setPriceError("");
    setEditingPriceId(item.id);
    setPriceDraft((item.priceCentavos / 100).toFixed(item.priceCentavos % 100 === 0 ? 0 : 2));
  }

  function commitPriceEdit(itemId) {
    const parsed = Number(priceDraft);
    const centavos = Math.round(parsed * 100);
    if (!Number.isFinite(parsed) || centavos <= 0) {
      setPriceError("Enter a price greater than ₱0.");
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, priceCentavos: centavos } : item,
      ),
    );
    setEditingPriceId(null);
    setPriceDraft("");
    setPriceError("");
  }

  function addCustomItem() {
    const trimmed = customName.trim();
    const parsedPrice = Number(customPrice);
    const centavos = Math.round(parsedPrice * 100);
    if (!trimmed) {
      setCustomError("Enter a name for this item.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || centavos <= 0) {
      setCustomError("Enter a price greater than ₱0.");
      return;
    }
    const targetCategory = selectedCategories.includes(customCategory)
      ? customCategory
      : selectedCategories[0];
    const newItem = {
      id: `item_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      category: targetCategory,
      unit: customUnit,
      priceCentavos: centavos,
      favorite: true,
    };
    setItems((prev) => [newItem, ...prev]);
    setCustomName("");
    setCustomPrice("");
    setCustomError("");
    setShowCustomForm(false);
  }

  function handleSave() {
    if (editingPriceId) {
      const parsed = Number(priceDraft);
      if (!Number.isFinite(parsed) || Math.round(parsed * 100) <= 0) {
        setPriceError("Finish or fix the item price before saving.");
        return;
      }
      commitPriceEdit(editingPriceId);
    }
    const mergedCatalog = items.map((item) =>
      selectedCategories.includes(item.category)
        ? item
        : { ...item, favorite: false },
    );
    onComplete({ selectedCategories, items: mergedCatalog });
  }

  return (
    <section className="wizard-shell" aria-label="Store setup">
      <div className="wizard-header">
        <div className="wizard-progress">
          <div className="wizard-progress__meta">
            <span className="wizard-step-pill">Step {step} of 2</span>
            <button
              type="button"
              className="wizard-skip-btn"
              onClick={isRerun && onCancel ? onCancel : onSkip}
              disabled={busy}
            >
              {isRerun && onCancel ? "Cancel" : "Skip for now"}
            </button>
          </div>
          <div className="wizard-progress__track" aria-hidden="true">
            <div
              className="wizard-progress__fill"
              style={{ width: step === 1 ? "50%" : "100%" }}
            />
          </div>
        </div>

        <div className="wizard-title-block">
          <h1>{step === 1 ? "What do you sell?" : "Pin your fast movers"}</h1>
          <p>
            {step === 1
              ? `Pick what ${storeName || "your store"} stocks. We’ll put your fast sellers up front.`
              : "Tap items to pin to Add a Sale. Tap any price to adjust it."}
          </p>
        </div>
      </div>

      {step === 1 ? (
        <div className="wizard-body">
          <div className="wizard-status-row">
            <span className="wizard-count-pill">
              <Icon name="check" size={13} />
              {selectedCategories.length}{" "}
              {selectedCategories.length === 1 ? "category" : "categories"} picked
            </span>
          </div>

          <div className="category-card-grid" role="group" aria-label="Store categories">
            {CATEGORIES.map((category) => {
              const selected = selectedCategories.includes(category);
              return (
                <button
                  type="button"
                  key={category}
                  className={`category-card ${selected ? "is-selected" : ""}`}
                  onClick={() => toggleCategory(category)}
                  aria-pressed={selected}
                >
                  <span className="category-card__top">
                    <span className="category-card__icon">
                      <CategoryIcon category={category} size={20} />
                    </span>
                    <span className="category-card__check" aria-hidden="true">
                      {selected && <Icon name="check" size={14} />}
                    </span>
                  </span>
                  <span className="category-card__name">{category}</span>
                </button>
              );
            })}
          </div>

          {stepError && (
            <p className="error-message" role="alert">
              {stepError}
            </p>
          )}

          <div className="wizard-footer">
            <button
              type="button"
              className="button button--primary button--wide wizard-primary-btn"
              onClick={goToStepTwo}
              disabled={busy}
            >
              Next: Pin fast movers
              <Icon name="arrow" size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div className="wizard-body">
          <div className="wizard-status-row">
            <span className="wizard-count-pill wizard-count-pill--emerald">
              <Icon name="pin" size={13} />
              {pinnedCount} {pinnedCount === 1 ? "item" : "items"} pinned
            </span>
            <button
              type="button"
              className="custom-item-trigger"
              onClick={() => {
                setCustomError("");
                setShowCustomForm((open) => !open);
              }}
              aria-expanded={showCustomForm}
            >
              <Icon name={showCustomForm ? "close" : "plus"} size={15} />
              {showCustomForm ? "Close" : "Custom item"}
            </button>
          </div>

          {showCustomForm && (
            <div className="custom-item-drawer" aria-label="Add custom item">
              <div className="custom-item-drawer__head">
                <strong>Add a custom item</strong>
                <span>Pinned automatically to Add a Sale</span>
              </div>
              <div className="custom-item-fields">
                <label className="field">
                  <span className="field__label">Item name</span>
                  <input
                    type="text"
                    placeholder="e.g., 3-in-1 coffee…"
                    value={customName}
                    onChange={(event) => setCustomName(event.target.value)}
                    autoComplete="off"
                  />
                </label>
                <label className="field">
                  <span className="field__label">Price (PHP)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="15"
                    value={customPrice}
                    onChange={(event) => setCustomPrice(event.target.value)}
                  />
                </label>
              </div>

              <div className="custom-item-pills-group">
                <span className="field__label">Category</span>
                <div className="category-pills">
                  {selectedCategories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      className={customCategory === category ? "is-selected" : ""}
                      onClick={() => setCustomCategory(category)}
                      aria-pressed={customCategory === category}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              <div className="custom-item-pills-group">
                <span className="field__label">Sold per</span>
                <div className="unit-pills">
                  {UNIT_OPTIONS.map((unit) => (
                    <button
                      type="button"
                      key={unit}
                      className={customUnit === unit ? "is-selected" : ""}
                      onClick={() => setCustomUnit(unit)}
                      aria-pressed={customUnit === unit}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </div>

              {customError && (
                <p className="error-message" role="alert">
                  {customError}
                </p>
              )}

              <button
                type="button"
                className="button button--primary button--wide"
                onClick={addCustomItem}
              >
                <Icon name="pin" size={16} />
                Pin custom item
              </button>
            </div>
          )}

          {priceError && (
            <p className="error-message" role="alert">
              {priceError}
            </p>
          )}

          <div className="starter-item-list" role="group" aria-label="Suggested starter items">
            {visibleItems.map((item) => {
              const isEditing = editingPriceId === item.id;
              return (
                <div
                  key={item.id}
                  className={`starter-item ${item.favorite ? "is-pinned" : ""}`}
                >
                  <button
                    type="button"
                    className="starter-item__toggle"
                    onClick={() => togglePin(item.id)}
                    aria-pressed={item.favorite}
                  >
                    <span className="starter-item__pin" aria-hidden="true">
                      <Icon name={item.favorite ? "check" : "plus"} size={14} />
                    </span>
                    <span className="starter-item__text">
                      <strong>{item.name}</strong>
                      <small>
                        {item.category} · per {item.unit}
                      </small>
                    </span>
                  </button>

                  {isEditing ? (
                    <div className="price-edit-inline">
                      <span className="price-edit-prefix" aria-hidden="true">
                        ₱
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        className="price-edit-input"
                        aria-label={`Price for ${item.name}`}
                        value={priceDraft}
                        onChange={(event) => setPriceDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitPriceEdit(item.id);
                          } else if (event.key === "Escape") {
                            setEditingPriceId(null);
                            setPriceError("");
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="price-edit-save"
                        aria-label={`Save price for ${item.name}`}
                        onClick={() => commitPriceEdit(item.id)}
                      >
                        <Icon name="check" size={15} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="price-edit-pill"
                      onClick={() => startPriceEdit(item)}
                      aria-label={`Edit price for ${item.name}, currently ${formatPrice(item.priceCentavos)}`}
                    >
                      <span>{formatPrice(item.priceCentavos)}</span>
                      <Icon name="edit" size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="wizard-footer wizard-footer--split">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                setStepError("");
                setPriceError("");
                setStep(1);
                window.scrollTo?.({ top: 0, behavior: "instant" });
              }}
              disabled={busy}
            >
              <Icon name="back" size={16} />
              Back
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={handleSave}
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : pinnedCount > 0
                  ? `Save ${pinnedCount} fast ${pinnedCount === 1 ? "mover" : "movers"}`
                  : "Save & continue"}
              <Icon name="arrow" size={17} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
