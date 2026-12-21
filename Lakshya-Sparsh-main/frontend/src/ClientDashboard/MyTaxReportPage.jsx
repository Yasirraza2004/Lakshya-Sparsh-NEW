import { useMemo, useState } from "react";
import {
  activityForRange, csvForTaxActivity, filterTaxActivity, fyDates, fyLabel,
  getFinancialYearStart, normalizeTaxActivity, summarizeTaxActivity, taxActivityByCategory,
} from "./taxReportUtils";
import "./MyTaxReportPage.css";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const money = (value) => rupees.format(value);
const displayDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "—";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};
const initialFinancialYear = (asOf) => getFinancialYearStart(asOf || new Date());

function Stat({ icon, label, value, foot, tone = "blue" }) {
  return <article className={`tr-stat tr-stat-${tone}`}><span className="tr-stat-icon" aria-hidden="true">{icon}</span><div><p>{label}</p><strong>{value}</strong><small>{foot}</small></div></article>;
}
function NoRecords() {
  return <div className="tr-empty"><span aria-hidden="true">▤</span><strong>No matching transactions</strong><p>Try another financial year or remove a filter. Taxable gains cannot be determined from the available demo records.</p></div>;
}
function TableScroll({ children }) {
  return <div className="tr-table-wrap">{children}</div>;
}

export default function MyTaxReportPage({ portfolio, user }) {
  const currentYear = initialFinancialYear(portfolio?.asOf);
  const [period, setPeriod] = useState(String(currentYear));
  const [rangeFrom, setRangeFrom] = useState(fyDates(currentYear).from);
  const [rangeTo, setRangeTo] = useState(fyDates(currentYear).to);
  const [view, setView] = useState("detailed");
  const [scheme, setScheme] = useState("all");
  const [direction, setDirection] = useState("all");
  const [search, setSearch] = useState("");

  const transactions = useMemo(
    () => normalizeTaxActivity(portfolio?.transactions, portfolio?.holdings),
    [portfolio?.transactions, portfolio?.holdings]
  );
  const years = useMemo(() => {
    const yearsFound = transactions.filter((item) => item.validDate).map((item) => getFinancialYearStart(item.date));
    const first = Math.min(currentYear - 3, ...yearsFound, currentYear);
    const last = Math.max(currentYear, ...yearsFound);
    return Array.from({ length: last - first + 1 }, (_, idx) => last - idx);
  }, [transactions, currentYear]);
  const availableSchemes = useMemo(() => [...new Set(transactions.map((row) => row.fund))].sort(), [transactions]);
  const dates = period === "custom" ? { from: rangeFrom, to: rangeTo } : fyDates(Number(period));
  const invalidRange = period === "custom" && (!dates.from || !dates.to || dates.from > dates.to);
  const rows = useMemo(() => invalidRange ? [] : filterTaxActivity(transactions, { ...dates, scheme, direction, search }), [transactions, dates.from, dates.to, scheme, direction, search, invalidRange]);
  const totals = useMemo(() => summarizeTaxActivity(rows), [rows]);
  const categories = useMemo(() => taxActivityByCategory(rows), [rows]);
  const months = useMemo(() => activityForRange(rows, dates.from, dates.to, period !== "custom"), [rows, dates.from, dates.to, period]);
  const monthlyMax = Math.max(1, ...months.map((m) => m.amount));
  const periodName = period === "custom" ? `${displayDate(dates.from)} – ${displayDate(dates.to)}` : fyLabel(Number(period));
  const dataNotice = portfolio?.demo !== false
    ? "Demo-only transaction feed · FinnSys is not connected"
    : "Limited transaction feed · Verify with your official tax statement";

  const exportCsv = () => {
    const blob = new Blob([csvForTaxActivity(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lakshya-sparsh-transaction-activity-${period === "custom" ? "custom" : periodName.replaceAll(" ", "-")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const resetFilters = () => { setPeriod(String(currentYear)); setRangeFrom(fyDates(currentYear).from); setRangeTo(fyDates(currentYear).to); setScheme("all"); setDirection("all"); setSearch(""); };

  return <div className="tax-report-page">
    <header className="tr-hero">
      <div><span className="tr-eyebrow"><span className="tr-eyebrow-dot"/> TAX REPORTING CENTRE</span><h2>Tax report &amp; investment activity</h2><p>A clearer view of available transactions by financial year, scheme and category.</p><span className="tr-source-line">{dataNotice}</span></div>
      <div className="tr-hero-right"><span className="tr-report-pill"><span aria-hidden="true">◷</span> {periodName}</span><small>Statement as of {displayDate(String(portfolio?.asOf || new Date().toISOString()).slice(0, 10))}</small></div>
    </header>

    <section className="tr-notice" role="note"><span aria-hidden="true">ⓘ</span><p><strong>Not a tax certificate.</strong> The available data does not include complete redemptions, acquisition lots, holding periods, or verified tax classifications. STCG, LTCG and tax payable are <strong>not calculated</strong>. Do not file taxes from this demo report.</p></section>

    <section className="tr-filter-panel" aria-label="Tax report filters">
      <div className="tr-panel-heading"><div><h3>Generate your report view</h3><p>Choose a period and narrow down the available recorded activity.</p></div><button className="tr-reset" onClick={resetFilters} type="button">↺ Reset filters</button></div>
      <div className="tr-filter-grid">
        <label>Financial year<select value={period} onChange={(e) => setPeriod(e.target.value)}>{years.map((year) => <option value={String(year)} key={year}>{fyLabel(year)} · Apr {year}–Mar {year + 1}</option>)}<option value="custom">Custom date range</option></select></label>
        <label>Investment / scheme<select value={scheme} onChange={(e) => setScheme(e.target.value)}><option value="all">All investments</option>{availableSchemes.map((fund) => <option value={fund} key={fund}>{fund}</option>)}</select></label>
        <label>Transaction direction<select value={direction} onChange={(e) => setDirection(e.target.value)}><option value="all">All transaction types</option><option value="inflow">Purchase / Switch In</option><option value="outflow">Redemption / Switch Out</option><option value="other">Other activity</option></select></label>
        <label>Search transactions<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Scheme, reference, type…" type="search" /></label>
      </div>
      {period === "custom" && <div className="tr-custom-dates"><label>From<input type="date" value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} /></label><label>To<input type="date" value={rangeTo} min={rangeFrom || undefined} onChange={(e) => setRangeTo(e.target.value)} /></label>{invalidRange && <span role="alert">Choose a valid start and end date (end date cannot precede start date).</span>}</div>}
      <div className="tr-filter-footer"><div className="tr-view-toggle" role="group" aria-label="Report view"><button type="button" aria-pressed={view === "detailed"} className={view === "detailed" ? "active" : ""} onClick={() => setView("detailed")}>▤ Detailed report</button><button type="button" aria-pressed={view === "summary"} className={view === "summary" ? "active" : ""} onClick={() => setView("summary")}>◫ Tax summary</button></div><div className="tr-report-buttons"><button type="button" className="tr-secondary" onClick={exportCsv} disabled={!rows.length}>↓ Export activity CSV</button><button type="button" className="tr-primary" onClick={() => window.print()}>⎙ Print / Save PDF</button></div></div>
    </section>

    <section className="tr-stats" aria-label="Available transaction summary">
      <Stat icon="₹" label="Recorded purchases / inflows" value={money(totals.inflows)} foot="From confirmed entries in this feed"/>
      <Stat icon="↗" label="Recorded redemptions / outflows" value={money(totals.outflows)} foot="Only recorded entries, not a full ledger" tone="teal"/>
      <Stat icon="≡" label="Transactions in this view" value={totals.records.toLocaleString("en-IN")} foot={`${totals.confirmedRecords} completed / settled entries`} tone="violet"/>
      <Stat icon="—" label="Realised capital gains" value="Unavailable" foot="Requires verified tax-lot data" tone="amber"/>
    </section>

    <section className="tr-report-card">
      <div className="tr-report-heading"><div><span className="tr-mini-label">LAKSHYA SPARSH FINANCIAL SERVICES</span><h3>{view === "detailed" ? "Detailed transaction activity" : "Tax-report data summary"}</h3><p>{periodName} · {displayDate(dates.from)} to {displayDate(dates.to)}</p></div><div className="tr-investor-info"><span>INVESTOR</span><strong>{user?.fullName || portfolio?.investor?.fullName || "Client"}</strong><small>Data source: {portfolio?.demo === false ? "Portfolio transaction feed" : "Illustrative demo feed"}</small></div></div>
      {view === "detailed" ? <>
        <div className="tr-section-header"><div><span className="tr-section-number">01</span><strong>Purchase, redemption &amp; switch records</strong></div><span>{rows.length} {rows.length === 1 ? "entry" : "entries"}</span></div>
        <TableScroll><table className="tr-data-table"><thead><tr><th>Date</th><th>Reference / Scheme</th><th>Asset category</th><th>Transaction</th><th className="tr-align-right">Purchase / Switch In</th><th className="tr-align-right">Redemption / Switch Out</th><th>STCG</th><th>LTCG</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.id}-${row.date}`}><td className="tr-nowrap">{displayDate(row.date)}</td><td><span className="tr-scheme">{row.fund}</span><span className="tr-reference">{row.id}{row.folio ? ` · Folio ${row.folio}` : ""}</span></td><td>{row.assetClass}</td><td><span className={`tr-transaction-tag ${row.direction}`}>{row.type}</span></td><td className="tr-amount">{row.isConfirmed && row.direction === "inflow" && row.amount !== null ? money(row.amount) : "—"}</td><td className="tr-amount">{row.isConfirmed && row.direction === "outflow" && row.amount !== null ? money(row.amount) : "—"}</td><td className="tr-muted" title="Not enough data to calculate realised short-term capital gains">—</td><td className="tr-muted" title="Not enough data to calculate realised long-term capital gains">—</td><td><span className={`tr-status ${row.isConfirmed ? "settled" : "pending"}`}>{row.status}</span></td></tr>)}</tbody></table>{!rows.length && <NoRecords/>}</TableScroll>
        <div className="tr-table-total"><span>Confirmed entries in selected period</span><div><span>Inflows: <strong>{money(totals.inflows)}</strong></span><span>Outflows: <strong>{money(totals.outflows)}</strong></span></div></div>
      </> : <>
        <div className="tr-section-header"><div><span className="tr-section-number">01</span><strong>Available records by asset category</strong></div><span>Portfolio categories, not tax classifications</span></div>
        <TableScroll><table className="tr-data-table"><thead><tr><th>Portfolio asset category</th><th>Entries</th><th className="tr-align-right">Recorded purchases</th><th className="tr-align-right">Recorded redemptions</th><th>STCG / LTCG</th><th>Tax payable</th></tr></thead><tbody>{categories.map((item) => <tr key={item.category}><td><strong>{item.category}</strong></td><td>{item.transactions}</td><td className="tr-amount">{money(item.inflows)}</td><td className="tr-amount">{money(item.outflows)}</td><td className="tr-muted">Unavailable</td><td className="tr-muted">Unavailable</td></tr>)}</tbody>{categories.length > 0 && <tfoot><tr><td>Recorded totals</td><td>{totals.confirmedRecords}</td><td className="tr-amount">{money(totals.inflows)}</td><td className="tr-amount">{money(totals.outflows)}</td><td>—</td><td>—</td></tr></tfoot>}</table>{!categories.length && <NoRecords/>}</TableScroll>
      </>}
    </section>

    <div className="tr-bottom-grid">
      <section className="tr-report-card tr-chart-card"><div className="tr-card-title"><h3>Monthly recorded purchases</h3><p>{periodName} · Included confirmed purchase entries only</p></div><div className="tr-chart-scroller"><div className="tr-chart" role="img" aria-label="Recorded purchase activity by month or year" style={{ gridTemplateColumns: `repeat(${Math.max(1, months.length)}, minmax(34px, 1fr))`, minWidth: `${Math.max(490, months.length * 48)}px` }}>{months.map((month) => <div key={month.key} className="tr-month"><span className="tr-bar-value">{month.amount ? (month.amount >= 100000 ? `₹${(month.amount / 100000).toFixed(1)}L` : `₹${(month.amount / 1000).toFixed(1)}k`) : ""}</span><div className="tr-bar-area"><div className="tr-bar" style={{ height: `${month.amount ? Math.max(5, month.amount / monthlyMax * 100) : 0}%` }} title={`${month.key}: ${money(month.amount)}`} /></div><span>{month.label}</span></div>)}</div></div><p className="tr-chart-note">This is a chart of recorded purchase activity, not capital gains or investment performance.</p></section>
      <section className="tr-report-card tr-readiness"><div className="tr-card-title"><h3>Capital-gains report readiness</h3><p>Details needed for a reliable tax statement</p></div><div className="tr-checks"><div><span className="tr-check yes">✓</span><p><strong>Recorded transaction dates &amp; amounts</strong><small>Available for {totals.records} filtered entries</small></p></div><div><span className="tr-check no">!</span><p><strong>Complete investor redemption history</strong><small>Not available in this demo feed</small></p></div><div><span className="tr-check no">!</span><p><strong>Acquisition lots &amp; holding periods</strong><small>Needed to classify short- and long-term gains</small></p></div><div><span className="tr-check no">!</span><p><strong>Verified capital gains / tax treatment</strong><small>Obtain from the authorized FinnSys records</small></p></div></div><p className="tr-readiness-note">Do not interpret zero recorded redemptions as proof that no taxable events occurred.</p></section>
    </div>
    <footer className="tr-disclaimer"><strong>Important disclaimer</strong><p>Only transactions in the currently available feed are included. Scheme classifications are portfolio categories and must not be treated as income-tax classifications. Reported purchases and redemptions do not establish cost basis, STT, indexation, capital gains, losses, tax liability, or filing eligibility. Confirm the official capital-gains statement and consult a qualified tax professional before filing.</p></footer>
  </div>;
}
