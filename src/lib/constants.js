// Mirrors the backend catalog categories (supabase/seed.sql).
export const CATEGORIES = [
  "Beverages",
  "Instant & canned",
  "Staples",
  "Snacks",
  "Candies",
  "Personal care",
  "Household",
  "Load & services",
  "Others",
];
export const DEFAULT_SETUP_CATEGORIES = [
  "Beverages",
  "Instant & canned",
  "Staples",
  "Snacks",
  "Personal care",
  "Load & services",
];

// Consent toggles accepted by POST /api/qr-passes (shared_fields).
export const SHARE_OPTIONS = [
  ["store_name", "Store name", "Your sari-sari store"],
  ["owner_name", "Owner name", "Your name"],
  ["total_sales", "Total sales", "Sales total for the chosen period"],
  ["payment_split", "Cash vs. E-wallet", "Payment split totals, not individual sales"],
  ["transaction_count", "Transaction count", "How many sales were logged"],
  ["top_items", "Top items", "Your three best sellers by quantity"],
];
export const DEFAULT_SHARE_FIELDS = ["store_name", "owner_name", "total_sales", "payment_split"];
export const PERIODS = ["Today", "Last 7 days"];
export const PURPOSE_LABELS = {
  loan_inquiry: "Loan inquiry",
  new_account: "New account",
  remittance: "Remittance",
};
export const BRANCHES = ["Cebu City Branch", "Mandaue Branch", "Lapu-Lapu Branch"];
