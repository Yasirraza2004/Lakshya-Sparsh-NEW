import { useMemo, useState } from "react";
import "./MyPortfolioPage.css";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });
const formatMoney = (value) => INR.format(Number(value) || 0);
const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const safeNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const tabs = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "analysis", label: "Portfolio Analysis", icon: "◉" },
  { id: "summary", label: "Investment Summary", icon: "▥" },
  { id: "sip", label: "SIP / STP Report", icon: "↻" },
  { id: "ledger", label: "Investment Ledger", icon: "☷" },
];
const assetColors = ["#2563eb", "#0d9488", "#a78bfa", "#f59e0b", "#e8796b", "#64748b"];

function downloadCSV(filename, headers, records) {
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const content = [headers, ...records].map((line) => line.map(escape).join(",")).join("\r\n");
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function Panel({ title, subtitle, action, children, className = "" }) {
  return <section className={`mp-panel ${className}`}>
    <div className="mp-panel-top"><div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
    {children}
  </section>;
}
function Empty({ text }) { return <div className="mp-empty"><span>▤</span><strong>No records available</strong><p>{text}</p></div>; }
function Kpi({ label, value, detail, tone = "blue" }) {
  return <div className="mp-kpi"><span className={`mp-kpi-dot ${tone}`} /><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}
function DataTable({ columns, rows, emptyText, onExport, filename }) {
  return <div className="mp-table-block"><div className="mp-table-actions"><span>{rows.length} record{rows.length === 1 ? "" : "s"}</span>{onExport && <button type="button" className="mp-quiet-button" onClick={() => onExport(filename)}>↓ Export CSV</button>}</div><div className="mp-table-scroller"><table className="mp-table"><thead><tr>{columns.map((item) => <th key={item.key}>{item.label}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={row._key || i}>{columns.map((col) => <td key={col.key} className={col.className || ""}>{typeof col.render === "function" ? col.render(row) : (row[col.key] ?? "—")}</td>)}</tr>)}</tbody></table>{!rows.length && <Empty text={emptyText || "No matching records for these filters."} />}</div></div>;
}
function AssetMix({ data, total }) {
  const colors = data.map((item, idx) => item.color || assetColors[idx % assetColors.length]);
  let cursor = 0;
  const stops = data.map((item, index) => {
    const start = cursor;
    cursor += total ? item.amount / total * 100 : 0;
    return `${colors[index]} ${start}% ${cursor}%`;
  });
  return <div className="mp-allocation"><div className="mp-ring" style={{ background: stops.length ? `conic-gradient(${stops.join(", ")})` : "#e2e8f0" }} role="img" aria-label="Portfolio asset allocation"><div className="mp-ring-center"><span>Total value</span><strong>{formatMoney(total)}</strong></div></div><div className="mp-mix-legend">{data.map((item, i) => <div className="mp-mix-row" key={item.name}><span><i style={{background: colors[i]}} />{item.name}</span><strong>{total ? (item.amount / total * 100).toFixed(1) : "0.0"}%</strong><small>{formatMoney(item.amount)}</small></div>)}</div></div>;
}
function BarChart({ rows }) {
  const max = Math.max(1, ...rows.map((row) => row.current));
  return <div className="mp-bar-chart">{rows.map((row, idx) => <div className="mp-bar-item" key={row.category}><div className="mp-bar-track"><div className="mp-bar-fill" style={{height: `${Math.max(2, row.current / max * 100)}%`, background: assetColors[idx % assetColors.length]}} title={`${row.category}: ${formatMoney(row.current)}`} /></div><strong>{formatMoney(row.current)}</strong><span>{row.category}</span></div>)}</div>;
}

export default function MyPortfolioPage({ portfolio }) {
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All assets");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [txnType, setTxnType] = useState("All types");
  const holdings = useMemo(() => Array.isArray(portfolio?.holdings) ? portfolio.holdings : [], [portfolio]);
  const transactions = useMemo(() => Array.isArray(portfolio?.transactions) ? portfolio.transactions : [], [portfolio]);
  const totalInvested = holdings.reduce((sum, h) => sum + safeNumber(h.invested), 0);
  const totalCurrent = holdings.reduce((sum, h) => sum + safeNumber(h.current), 0);
  const totalGain = totalCurrent - totalInvested;
  const gainPercent = totalInvested ? totalGain / totalInvested * 100 : 0;
  const categories = [...new Set(holdings.map((h) => h.category || "Other"))];
  const allocation = categories.map((name) => {
    const related = holdings.filter((h) => (h.category || "Other") === name);
    return { name, amount: related.reduce((sum, h) => sum + safeNumber(h.current), 0), invested: related.reduce((sum, h) => sum + safeNumber(h.invested), 0), count: related.length };
  });
  const filteredHoldings = holdings.filter((h) => {
    const text = `${h.name} ${h.id} ${h.category}`.toLowerCase();
    return (category === "All assets" || h.category === category) && text.includes(search.toLowerCase().trim());
  });
  const dateWithin = (date) => (!from || date >= from) && (!to || date <= to);
  const filteredTransactions = transactions.filter((t) => dateWithin(String(t.date || "").slice(0, 10)) && (txnType === "All types" || t.type === txnType) && `${t.id} ${t.fund} ${t.type}`.toLowerCase().includes(search.toLowerCase().trim())).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const sipTransactions = transactions.filter((t) => /\b(sip|stp)\b/i.test(t.type || "")).filter((t) => dateWithin(String(t.date || "").slice(0, 10))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const recentTransactions = transactions.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 10);
  const exportHoldings = (filename) => downloadCSV(filename, ["Folio", "Scheme", "Asset class", "Units", "Invested", "Current value", "Gain/Loss"], filteredHoldings.map((h) => [h.id, h.name, h.category, h.units, h.invested, h.current, safeNumber(h.current) - safeNumber(h.invested)]));
  const exportTransactions = (filename, values = filteredTransactions) => downloadCSV(filename, ["Transaction ID", "Date", "Scheme", "Transaction type", "Amount", "Status"], values.map((t) => [t.id, t.date, t.fund, t.type, t.amount, t.status]));
  const holdingColumns = [
    { key: "id", label: "Folio / ID", render: (h) => <span className="mp-folio">{h.id}</span> },
    { key: "name", label: "Scheme / Investment", render: (h) => <strong className="mp-fund-name">{h.name}<small>{h.category}</small></strong> },
    { key: "units", label: "Units", render: (h) => NUM.format(safeNumber(h.units)) },
    { key: "invested", label: "Invested", render: (h) => formatMoney(h.invested) },
    { key: "current", label: "Current value", render: (h) => <strong>{formatMoney(h.current)}</strong> },
    { key: "gain", label: "Gain / loss", render: (h) => <span className={safeNumber(h.current) - safeNumber(h.invested) >= 0 ? "mp-up" : "mp-down"}>{formatMoney(safeNumber(h.current) - safeNumber(h.invested))}</span> },
    { key: "return", label: "Absolute return", render: (h) => <span className={`mp-chip ${safeNumber(h.current) >= safeNumber(h.invested) ? "positive" : "negative"}`}>{safeNumber(h.invested) ? ((safeNumber(h.current) - safeNumber(h.invested)) / safeNumber(h.invested) * 100).toFixed(2) : "0.00"}%</span> },
  ];
  const txnColumns = [
    { key: "date", label: "Date", render: (t) => formatDate(t.date) },
    { key: "id", label: "Reference", render: (t) => <span className="mp-folio">{t.id}</span> },
    { key: "fund", label: "Scheme / Investment", render: (t) => <strong className="mp-fund-name">{t.fund}</strong> },
    { key: "type", label: "Type", render: (t) => <span className="mp-chip neutral">{t.type}</span> },
    { key: "amount", label: "Amount", render: (t) => <strong>{formatMoney(t.amount)}</strong> },
    { key: "status", label: "Status", render: (t) => <span className="mp-chip positive">{t.status || "Recorded"}</span> },
  ];

  return <div className="mp-root">
    <div className="mp-hero"><div><span className="mp-eyebrow">INVESTOR PORTFOLIO</span><h2>Your investments, at a glance</h2><p>Explore holdings, allocation, transactions and SIP activity in one place.</p></div><div className="mp-hero-actions"><span className="mp-asof">As of {formatDate(portfolio?.asOf || new Date())}</span><button className="mp-primary-button" type="button" onClick={() => window.print()}>⎙ Print report</button></div></div>
    <nav className="mp-tabs" aria-label="Portfolio report sections">{tabs.map((item) => <button type="button" key={item.id} className={tab === item.id ? "active" : ""} onClick={() => {setTab(item.id); setSearch(""); setCategory("All assets");}}><span>{item.icon}</span>{item.label}</button>)}</nav>
    <div className="mp-metrics"><Kpi label="Invested value" value={formatMoney(totalInvested)} detail="Cost of current holdings"/><Kpi label="Portfolio value" value={formatMoney(totalCurrent)} detail="Value of current holdings" tone="violet"/><Kpi label="Unrealised gain / loss" value={formatMoney(totalGain)} detail={`${gainPercent >= 0 ? "+" : ""}${gainPercent.toFixed(2)}% absolute`} tone={totalGain >= 0 ? "green" : "red"}/><Kpi label="Total holdings" value={String(holdings.length)} detail={`${categories.length} asset categories`} tone="orange"/></div>
    {tab === "overview" && <div className="mp-stack"><div className="mp-two-col"><Panel title="Portfolio snapshot" subtitle="Asset mix by current market value"><AssetMix data={allocation} total={totalCurrent}/></Panel><Panel title="Latest transactions" subtitle="The most recent available activity" action={<button type="button" className="mp-text-action" onClick={() => setTab("ledger")}>View ledger →</button>}><div className="mp-transactions-list">{recentTransactions.map((t) => <div className="mp-transaction" key={t.id}><span className="mp-transaction-icon">↗</span><div><strong>{t.fund}</strong><small>{formatDate(t.date)} · {t.type}</small></div><b>{formatMoney(t.amount)}</b></div>)}{!recentTransactions.length && <Empty text="No transaction activity is available."/>}</div></Panel></div><Panel title="Current holdings" subtitle="Overview of the investments in your portfolio" action={<button type="button" className="mp-text-action" onClick={() => setTab("analysis")}>Full analysis →</button>}><DataTable columns={holdingColumns} rows={holdings} emptyText="Your holdings will appear when portfolio data is available."/></Panel></div>}
    {tab === "analysis" && <div className="mp-stack"><div className="mp-two-col"><Panel title="Asset allocation" subtitle="How your portfolio is diversified"><AssetMix data={allocation} total={totalCurrent}/></Panel><Panel title="Value by asset class" subtitle="Current market value across categories"><BarChart rows={allocation.map((a) => ({category:a.name,current:a.amount}))}/></Panel></div><Panel title="Detailed portfolio analysis" subtitle="Investment cost, latest available values and unrealised returns" action={<div className="mp-select-wrap"><label htmlFor="mp-category">Asset class</label><select id="mp-category" value={category} onChange={(e) => setCategory(e.target.value)}><option>All assets</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></div>}><div className="mp-search-row"><input aria-label="Search holdings" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search scheme or folio…" /></div><DataTable rows={filteredHoldings} columns={holdingColumns} onExport={exportHoldings} filename="portfolio-holdings.csv"/></Panel><div className="mp-note">Absolute returns shown here are based on current value versus invested cost. XIRR, dividend-adjusted returns and historical prices require verified transaction and valuation data.</div></div>}
    {tab === "summary" && <div className="mp-stack"><Panel title="Investment summary · Point to Point" subtitle="Review the available holdings snapshot and report period"><div className="mp-filters"><label>From date<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} max={to || undefined}/></label><label>To date<input type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined}/></label><button type="button" className="mp-quiet-button" onClick={() => {setFrom(""); setTo("");}}>Clear dates</button></div><div className="mp-note">Historical portfolio valuations are not available from the current API. The totals below are the latest holdings snapshot, not point-to-point returns for the selected dates. Date filters apply only to the available transactions.</div><div className="mp-summary-grid"><div><span>Latest invested cost</span><strong>{formatMoney(totalInvested)}</strong></div><div><span>Latest market value</span><strong>{formatMoney(totalCurrent)}</strong></div><div><span>Unrealised gain / loss</span><strong>{formatMoney(totalGain)}</strong></div><div><span>Transactions in period</span><strong>{transactions.filter((t) => dateWithin(String(t.date).slice(0,10))).length}</strong></div></div></Panel><Panel title="Holdings at latest available valuation" subtitle="Asset class breakdown"><DataTable rows={allocation} columns={[{key:"name",label:"Asset class"},{key:"count",label:"Holdings"},{key:"invested",label:"Invested",render:(a)=>formatMoney(a.invested)},{key:"amount",label:"Current value",render:(a)=>formatMoney(a.amount)},{key:"gain",label:"Gain / loss",render:(a)=>formatMoney(a.amount-a.invested)}]} emptyText="No allocation data."/></Panel><Panel title="Transaction activity in selected period"><DataTable columns={txnColumns} rows={transactions.filter((t) => dateWithin(String(t.date||"").slice(0,10)))} onExport={(filename)=>exportTransactions(filename, transactions.filter((t)=>dateWithin(String(t.date||"").slice(0,10))))} filename="portfolio-period-transactions.csv"/></Panel></div>}
    {tab === "sip" && <div className="mp-stack"><Panel title="SIP / STP Report" subtitle="Scheduled investment activity available in your account records"><div className="mp-filters"><label>From date<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} max={to || undefined}/></label><label>To date<input type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined}/></label><button type="button" className="mp-quiet-button" onClick={() => {setFrom("");setTo("");}}>Clear dates</button></div><div className="mp-summary-grid"><div><span>Recorded SIP / STP entries</span><strong>{sipTransactions.length}</strong></div><div><span>Total recorded amount</span><strong>{formatMoney(sipTransactions.reduce((sum,t)=>sum+safeNumber(t.amount),0))}</strong></div><div><span>Unique investment schemes</span><strong>{new Set(sipTransactions.map((t)=>t.fund)).size}</strong></div></div><div className="mp-note">The current portfolio API has transaction examples but no recurring SIP/STP mandate records. Active mandates, instalment dates, bank information and STP schedules will appear only after FinnSys provides verified data.</div></Panel><Panel title="SIP / STP activity" subtitle="Entries recorded in the selected period"><DataTable rows={sipTransactions} columns={txnColumns} onExport={(filename)=>exportTransactions(filename,sipTransactions)} filename="sip-stp-activity.csv" emptyText="No SIP or STP entries found for this period."/></Panel></div>}
    {tab === "ledger" && <div className="mp-stack"><Panel title="Investment ledger" subtitle="Filter transactions by date, scheme and type"><div className="mp-filters"><label>From date<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} max={to || undefined}/></label><label>To date<input type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined}/></label><label>Type<select value={txnType} onChange={(e)=>setTxnType(e.target.value)}><option>All types</option>{[...new Set(transactions.map((t)=>t.type))].map((t)=><option key={t}>{t}</option>)}</select></label><label>Scheme or reference<input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search records" /></label><button type="button" className="mp-quiet-button" onClick={()=>{setFrom("");setTo("");setTxnType("All types");setSearch("");}}>Reset filters</button></div><div className="mp-summary-grid"><div><span>Matching transactions</span><strong>{filteredTransactions.length}</strong></div><div><span>Total listed amount</span><strong>{formatMoney(filteredTransactions.reduce((sum,t)=>sum+safeNumber(t.amount),0))}</strong></div></div></Panel><Panel title="Ledger entries" subtitle="Available transaction records"><DataTable rows={filteredTransactions} columns={txnColumns} onExport={exportTransactions} filename="investment-ledger.csv" emptyText="No ledger entries match your filters."/></Panel><div className="mp-note">This is a transaction activity listing, not an accounting ledger with running units, purchases, redemptions or cost basis. Those values require the underlying FinnSys records.</div></div>}
    <p className="mp-disclaimer">{portfolio?.demo ? <><strong>DEMO PORTFOLIO:</strong> All values shown are illustrative sample data, not actual holdings or transactions. </> : null}This screen does not place investments or execute any transactions. Verify financial reports against official records.</p>
  </div>;
}
