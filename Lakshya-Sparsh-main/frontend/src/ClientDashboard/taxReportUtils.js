/**
 * Financial-year transaction helpers. The results are transaction summaries,
 * NOT a capital-gains or income-tax calculation. Purchase amounts must not be
 * mistaken for taxable income, tax payable or realised gains.
 */
export const getFinancialYearStart = (date = new Date()) => {
  const parts = typeof date === "string" && /^\d{4}-\d{2}/.test(date)
    ? [Number(date.slice(0, 4)), Number(date.slice(5, 7))]
    : (() => {
        const value = new Date(date);
        if (Number.isNaN(value.getTime())) return [new Date().getFullYear(), new Date().getMonth() + 1];
        return [value.getFullYear(), value.getMonth() + 1];
      })();
  return parts[1] >= 4 ? parts[0] : parts[0] - 1;
};

export const fyLabel = (year) => `FY ${year}–${String((year + 1) % 100).padStart(2, "0")}`;

export const fyDates = (year) => ({ from: `${year}-04-01`, to: `${year + 1}-03-31` });

export const transactionDirection = (type = "") => {
  const label = String(type).toLowerCase();
  if (/redempt|sell|switch\s*out|stp\s*out|withdrawal/.test(label)) return "outflow";
  if (/purchase|buy|sip|switch\s*in|stp\s*in|subscription/.test(label)) return "inflow";
  return "other";
};

export const normalizeTaxActivity = (transactions = [], holdings = []) => {
  const classesByFund = new Map((holdings || []).map((row) => [String(row.name || "").toLowerCase(), row.category || "Not classified"]));
  return (Array.isArray(transactions) ? transactions : []).map((row, index) => {
    const fund = String(row.fund || "Unnamed investment");
    const amount = Number(row.amount);
    const date = String(row.date || "").slice(0, 10);
    return {
      id: String(row.id || `ROW-${index + 1}`),
      date,
      fund,
      folio: row.folio ? String(row.folio) : "",
      assetClass: classesByFund.get(fund.toLowerCase()) || "Not classified",
      type: String(row.type || "Other"),
      direction: transactionDirection(row.type),
      amount: Number.isFinite(amount) && amount >= 0 ? amount : null,
      status: String(row.status || "Unknown"),
      isConfirmed: /^(completed|settled|successful|success)$/i.test(String(row.status || "")),
      validDate: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T12:00:00Z`).getTime()) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date,
    };
  });
};

export const filterTaxActivity = (rows, { from, to, scheme = "all", direction = "all", search = "" }) => {
  const term = search.trim().toLowerCase();
  if (from && to && from > to) return [];
  return rows.filter((row) =>
    row.validDate &&
    (!from || row.date >= from) && (!to || row.date <= to) &&
    (scheme === "all" || row.fund === scheme) &&
    (direction === "all" || row.direction === direction) &&
    (!term || `${row.id} ${row.fund} ${row.type} ${row.assetClass}`.toLowerCase().includes(term))
  ).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
};

/** These totals cover ONLY confirmed records in the available transaction feed. */
export const summarizeTaxActivity = (rows) => {
  const confirmed = rows.filter((row) => row.isConfirmed && row.amount !== null);
  return {
    records: rows.length,
    confirmedRecords: confirmed.length,
    inflowCount: confirmed.filter((row) => row.direction === "inflow").length,
    outflowCount: confirmed.filter((row) => row.direction === "outflow").length,
    inflows: confirmed.filter((row) => row.direction === "inflow").reduce((sum, row) => sum + row.amount, 0),
    outflows: confirmed.filter((row) => row.direction === "outflow").reduce((sum, row) => sum + row.amount, 0),
  };
};

export const taxActivityByCategory = (rows) => {
  const grouped = new Map();
  rows.filter((row) => row.isConfirmed && row.amount !== null).forEach((row) => {
    const category = row.assetClass;
    if (!grouped.has(category)) grouped.set(category, { category, transactions: 0, inflows: 0, outflows: 0 });
    const item = grouped.get(category);
    item.transactions += 1;
    if (row.direction === "inflow") item.inflows += row.amount;
    if (row.direction === "outflow") item.outflows += row.amount;
  });
  return [...grouped.values()].sort((a, b) => a.category.localeCompare(b.category));
};

export const activityByMonth = (rows, year) => {
  const first = new Date(Date.UTC(year, 3, 1));
  return Array.from({ length: 12 }, (_, idx) => {
    const monthDate = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + idx, 1));
    const key = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, "0")}`;
    const amount = rows.filter((row) => row.date.startsWith(key) && row.isConfirmed && row.direction === "inflow" && row.amount !== null).reduce((total, row) => total + row.amount, 0);
    return { key, label: monthDate.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), amount };
  });
};


/** Month buckets for normal FY reports; year buckets for very long custom ranges. */
export const activityForRange = (rows, from, to, shortLabels = false) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from || "") || !/^\d{4}-\d{2}-\d{2}$/.test(to || "") || from > to) return [];
  const firstYear = Number(from.slice(0, 4)), firstMonth = Number(from.slice(5, 7));
  const lastYear = Number(to.slice(0, 4)), lastMonth = Number(to.slice(5, 7));
  const totalMonths = (lastYear - firstYear) * 12 + lastMonth - firstMonth + 1;
  if (totalMonths <= 0) return [];
  if (totalMonths > 24) {
    return Array.from({ length: Math.min(lastYear - firstYear + 1, 100) }, (_, idx) => {
      const year = firstYear + idx;
      return { key: String(year), label: String(year), amount: rows.filter((row) => row.date.startsWith(`${year}-`) && row.isConfirmed && row.direction === "inflow" && row.amount !== null).reduce((sum, row) => sum + row.amount, 0) };
    });
  }
  return Array.from({ length: totalMonths }, (_, idx) => {
    const date = new Date(Date.UTC(firstYear, firstMonth - 1 + idx, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
    return { key, label: shortLabels ? label : `${label} '${String(date.getUTCFullYear()).slice(-2)}`, amount: rows.filter((row) => row.date.startsWith(key) && row.isConfirmed && row.direction === "inflow" && row.amount !== null).reduce((sum, row) => sum + row.amount, 0) };
  });
};

export const csvForTaxActivity = (rows) => {
  const content = [
    ["Date", "Transaction ID", "Scheme", "Folio (if supplied)", "Asset category (portfolio)", "Transaction type", "Direction", "Recorded amount INR", "Status", "Realised gain (unavailable)"],
    ...rows.map((row) => [row.date, row.id, row.fund, row.folio, row.assetClass, row.type, row.direction, row.amount ?? "", row.status, "Unavailable"]),
  ];
  const escape = (value) => {
    const string = String(value ?? "");
    const safe = /^[\s]*[=+@\-]/.test(string) ? `'${string}` : string;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return "\uFEFF" + content.map((row) => row.map(escape).join(",")).join("\r\n");
};
