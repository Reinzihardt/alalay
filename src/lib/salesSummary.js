function manilaDateKey(value) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(value)).map(({ type, value: part }) => [type, part]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function summarizeSalesToday(sales, now = Date.now()) {
  const todaySales = sales.filter((sale) => manilaDateKey(sale.occurredAt) === manilaDateKey(now));
  return {
    count: todaySales.length,
    cash: todaySales.filter((sale) => sale.paymentType === "cash").length,
    eWallet: todaySales.filter((sale) => sale.paymentType === "e_wallet").length,
  };
}

export function summarizeDashboardBreakdown(sales, now = Date.now()) {
  const todayKey = manilaDateKey(now);
  const todaySales = sales.filter((sale) => manilaDateKey(sale.occurredAt) === todayKey);

  let cashCentavos = 0;
  let eWalletCentavos = 0;
  let cashCount = 0;
  let eWalletCount = 0;

  for (const sale of todaySales) {
    if (sale.paymentType === "e_wallet") {
      eWalletCentavos += sale.amountCentavos ?? 0;
      eWalletCount += 1;
    } else {
      cashCentavos += sale.amountCentavos ?? 0;
      cashCount += 1;
    }
  }

  const todayCentavos = cashCentavos + eWalletCentavos;
  const cashPercent = todayCentavos > 0 ? Math.round((cashCentavos / todayCentavos) * 100) : 0;
  const eWalletPercent = todayCentavos > 0 ? 100 - cashPercent : 0;

  function pickTopCategory(list) {
    const totals = new Map();
    for (const sale of list) {
      if (!sale.category) continue;
      totals.set(sale.category, (totals.get(sale.category) ?? 0) + (sale.amountCentavos ?? 0));
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }

  let topCategory = pickTopCategory(todaySales);
  let topCategoryScope = topCategory ? "today" : null;

  if (!topCategory && sales.length > 0) {
    const todayDate = new Date(`${todayKey}T00:00:00.000Z`);
    todayDate.setUTCDate(todayDate.getUTCDate() - 6);
    const sevenDaysAgoKey = todayDate.toISOString().slice(0, 10);
    const recentWeekSales = sales.filter((sale) => manilaDateKey(sale.occurredAt) >= sevenDaysAgoKey);
    topCategory = pickTopCategory(recentWeekSales.length ? recentWeekSales : sales);
    topCategoryScope = topCategory ? "recent" : null;
  }

  return {
    todayCount: todaySales.length,
    todayCentavos,
    cashCentavos,
    eWalletCentavos,
    cashCount,
    eWalletCount,
    cashPercent,
    eWalletPercent,
    topCategory,
    topCategoryScope,
  };
}
