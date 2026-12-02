// Adapts src/apiClient.js (pesos, snake_case) to the shapes the Store Owner UI renders.
import { api } from "../apiClient.js";
import { DEFAULT_SHARE_FIELDS, SHARE_OPTIONS } from "./constants.js";

const cents = (pesos) => Math.round(Number(pesos) * 100);
const isCustom = (item) => item.id.startsWith("item_custom_");

export const toSale = (row) => ({
  id: row.id,
  itemName: row.item_name,
  category: row.category,
  quantity: row.quantity,
  amountCentavos: cents(row.amount),
  paymentType: row.payment_method === "E-wallet" ? "e_wallet" : "cash",
  occurredAt: row.created_at,
});

export function toSubmission(row, ownerName) {
  if (!row) return null;
  return {
    id: row.id,
    purpose: row.purpose,
    branchName: row.branch_name,
    submittedAt: row.confirmed_at,
    snapshot: row.summary_snapshot,
    form: { name: ownerName },
  };
}

function toSetup(raw) {
  const meta = raw.metadata ?? {};
  return {
    ownerName: raw.owner_name,
    storeName: raw.store_name,
    branchName: raw.branch_name,
    selectedCategories: raw.categories,
    pinnedItemIds: raw.pinned_item_ids,
    customItems: raw.custom_items,
    priceOverrides: meta.price_overrides ?? {},
    shareFields: meta.share_fields ?? DEFAULT_SHARE_FIELDS,
    completed: raw.categories.length > 0,
    raw,
  };
}

function buildCatalog(base, setup) {
  const pinned = new Set(setup.pinnedItemIds);
  const price = (id, fallback) => cents(setup.priceOverrides[id] ?? fallback);
  const standard = base.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    unit: "piece",
    priceCentavos: price(item.id, item.default_price),
    favorite: pinned.has(item.id),
  }));
  const custom = setup.customItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    unit: item.unit ?? "piece",
    priceCentavos: cents(item.price),
    favorite: pinned.has(item.id),
  }));
  return [...custom, ...standard];
}

export async function loadOwner() {
  const [raw, base, dash, rows, latest] = await Promise.all([
    api.getStoreSetup(),
    api.getCatalog(),
    api.getDashboard(),
    api.getSales({ limit: 500 }),
    api.getLatestSubmission(),
  ]);
  const setup = toSetup(raw);
  const sales = rows.map(toSale);
  return {
    base,
    setup,
    catalog: buildCatalog(base, setup),
    sales,
    dashboard: {
      todayCentavos: cents(dash.today.total),
      weekCentavos: cents(dash.week.total),
      recentSales: sales.slice(0, 20),
    },
    profile: { name: setup.ownerName, businessName: setup.storeName, shareFields: setup.shareFields },
    latest: toSubmission(latest, setup.ownerName),
  };
}

// Full-object PUT. `patch` may override owner/store name, categories, items and share fields.
export async function saveSetup({ setup, base }, patch = {}) {
  const items = patch.items;
  const metadata = { ...setup.raw.metadata, share_fields: patch.shareFields ?? setup.shareFields };
  let pinned = setup.pinnedItemIds;
  let custom = setup.customItems;
  if (items) {
    const defaults = new Map(base.map((b) => [b.id, Number(b.default_price)]));
    pinned = items.filter((i) => i.favorite).map((i) => i.id);
    custom = items
      .filter(isCustom)
      .map((i) => ({ id: i.id, name: i.name, category: i.category, unit: i.unit, price: i.priceCentavos / 100 }));
    metadata.price_overrides = Object.fromEntries(
      items
        .filter((i) => !isCustom(i) && i.priceCentavos / 100 !== defaults.get(i.id))
        .map((i) => [i.id, i.priceCentavos / 100]),
    );
  }
  await api.saveStoreSetup({
    owner_name: patch.ownerName ?? setup.ownerName,
    store_name: patch.storeName ?? setup.storeName,
    categories: patch.selectedCategories ?? setup.selectedCategories,
    pinned_item_ids: pinned,
    custom_items: custom,
    metadata,
  });
}

export function createSale({ item, category, quantity, amountCentavos, paymentType }) {
  return api.createSale({
    item_name: item?.name ?? category,
    category,
    amount: amountCentavos / 100,
    quantity,
    payment_method: paymentType === "e_wallet" ? "E-wallet" : "Cash",
    metadata: item ? { item_id: item.id } : {},
  });
}

export async function createPass({ shareFields, period, purpose }) {
  const pass = await api.createQrPass({
    period_label: period,
    shared_fields: Object.fromEntries(SHARE_OPTIONS.map(([key]) => [key, shareFields.includes(key)])),
    purpose,
  });
  return toPass(pass);
}

export const toPass = (pass) => ({
  code: pass.token,
  status: pass.status,
  expiresAt: pass.expires_at,
  period: pass.period_label,
  includedFields: SHARE_OPTIONS.map(([key]) => key).filter((key) => pass.shared_fields[key]),
  snapshot: pass.summary_snapshot,
});
