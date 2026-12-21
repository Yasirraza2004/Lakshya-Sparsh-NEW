import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./AddProductsPage.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api";
const MARKET_TYPES = ["Mutual Fund", "Stock", "NPS"];
const OTHER_TYPES = ["Fixed Deposit", "Recurring Deposit", "Bond", "Gold / Metal", "Other"];
const ALL_TYPES = [...MARKET_TYPES, ...OTHER_TYPES];
const SECTIONS = new Set(["market", "other", "saved"]);
const currency = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);
const friendlyDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const localToday = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const inputDate = (value) => (value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toISOString().slice(0, 10) : "");
const emptyForm = (category = "Mutual Fund") => ({
  category, assetType: "", productName: "", institution: "", distributor: "",
  folioNumber: "", purchaseDate: localToday(), maturityDate: "",
  investedAmount: "", quantity: "", unitPrice: "", interestRate: "",
  compounding: "None", notes: "",
});
const isFilled = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));
function derivedMarketValues(form) {
  const amount = isFilled(form.investedAmount) ? Number(form.investedAmount) : null;
  const qty = isFilled(form.quantity) ? Number(form.quantity) : null;
  const unitPrice = isFilled(form.unitPrice) ? Number(form.unitPrice) : null;
  if (amount === null && qty > 0 && unitPrice > 0) return { amount: qty * unitPrice, qty, unitPrice, label: "Investment amount calculated from units × price." };
  if (qty === null && amount > 0 && unitPrice > 0) return { amount, qty: amount / unitPrice, unitPrice, label: "Units calculated from amount ÷ price." };
  if (unitPrice === null && amount > 0 && qty > 0) return { amount, qty, unitPrice: amount / qty, label: "Unit price calculated from amount ÷ units." };
  if (amount !== null && qty !== null && unitPrice !== null) {
    const mismatch = Math.abs(amount - qty * unitPrice) > Math.max(2, amount * 0.015);
    return { amount, qty, unitPrice, label: mismatch ? "Amount, units and unit price do not match. Correct one field." : "Investment figures are consistent.", mismatch };
  }
  return { amount, qty, unitPrice, label: "Enter any two of amount, units, and price per unit." };
}
function Field({ label, required, hint, children, wide }) {
  return <label className={`ls-ap-field ${wide ? "ls-ap-field-wide" : ""}`}><span className="ls-ap-label">{label}{required && <b aria-hidden="true"> *</b>}</span>{children}{hint && <small>{hint}</small>}</label>;
}
function formatUnits(n) { return Number(n).toLocaleString("en-IN", { maximumFractionDigits: 5 }); }

export default function AddProductsPage({ user }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get("productStep");
  const section = SECTIONS.has(requested) ? requested : "home";
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState("");
  const [form, setForm] = useState(() => emptyForm());
  const [editingId, setEditingId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All products");

  const switchPage = (next) => {
    const updated = new URLSearchParams(params);
    if (next === "home") updated.delete("productStep");
    else updated.set("productStep", next);
    setParams(updated);
    setError("");
    setNotice("");
  };
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axios.get(`${API_BASE}/manual-products`, { withCredentials: true });
      setProducts(Array.isArray(data.products) ? data.products : []);
      setError("");
    } catch (requestError) {
      if (requestError.response?.status === 401) { navigate("/login", { replace: true }); return; }
      setError(requestError.response?.data?.message || "Could not load manually added products. Check your backend connection.");
    } finally { setLoading(false); }
  }, [navigate]);
  useEffect(() => { loadProducts(); }, [loadProducts]);

  const isMarket = MARKET_TYPES.includes(form.category);
  const derived = useMemo(() => derivedMarketValues(form), [form]);
  const filtered = useMemo(() => products.filter((product) => {
    const matchesType = filter === "All products" || product.category === filter;
    const term = search.toLowerCase().trim();
    return matchesType && (!term || `${product.productName} ${product.institution} ${product.category} ${product.folioNumber}`.toLowerCase().includes(term));
  }), [products, filter, search]);
  const total = products.reduce((sum, product) => sum + Number(product.investedAmount || 0), 0);
  const typesCount = new Set(products.map((item) => item.category)).size;

  const update = (name, value) => setForm((previous) => ({ ...previous, [name]: value }));
  const startNew = (kind) => {
    setEditingId("");
    setForm(emptyForm(kind === "other" ? OTHER_TYPES[0] : MARKET_TYPES[0]));
    switchPage(kind);
  };
  const editProduct = (item) => {
    const current = { ...emptyForm(item.category), ...item,
      purchaseDate: inputDate(item.purchaseDate), maturityDate: inputDate(item.maturityDate),
      investedAmount: item.investedAmount == null ? "" : String(item.investedAmount),
      quantity: item.quantity == null ? "" : String(item.quantity),
      unitPrice: item.unitPrice == null ? "" : String(item.unitPrice),
      interestRate: item.interestRate == null ? "" : String(item.interestRate),
    };
    setForm(current);
    setEditingId(item._id);
    switchPage(MARKET_TYPES.includes(item.category) ? "market" : "other");
  };

  const save = async (event) => {
    event.preventDefault();
    setError(""); setNotice("");
    if (isMarket && derived.mismatch) { setError("Please correct the amount, quantity and price to make them consistent."); return; }
    const data = {
      ...form,
      investedAmount: isMarket ? (derived.amount ?? "") : form.investedAmount,
      quantity: isMarket ? (derived.qty ?? "") : form.quantity,
      unitPrice: isMarket ? (derived.unitPrice ?? "") : form.unitPrice,
    };
    try {
      setSaving(true);
      if (editingId) await axios.put(`${API_BASE}/manual-products/${editingId}`, data, { withCredentials: true });
      else await axios.post(`${API_BASE}/manual-products`, data, { withCredentials: true });
      const { data: updated } = await axios.get(`${API_BASE}/manual-products`, { withCredentials: true });
      setProducts(Array.isArray(updated.products) ? updated.products : []);
      setNotice(editingId ? "Manual product updated." : "Manual product saved. No purchase or payment was made.");
      setEditingId(""); setForm(emptyForm());
      const newParams = new URLSearchParams(params);
      newParams.set("productStep", "saved");
      setParams(newParams);
    } catch (requestError) {
      if (requestError.response?.status === 401) { navigate("/login", { replace: true }); return; }
      setError(requestError.response?.data?.message || "Could not save this product. Please try again.");
    } finally { setSaving(false); }
  };
  const remove = async (item) => {
    if (!window.confirm(`Remove your manually entered record for “${item.productName}”? This will not make any financial transaction.`)) return;
    setError(""); setNotice("");
    try {
      setDeleting(item._id);
      await axios.delete(`${API_BASE}/manual-products/${item._id}`, { withCredentials: true });
      setProducts((old) => old.filter((product) => product._id !== item._id));
      setNotice("Manual record removed.");
    } catch (requestError) {
      if (requestError.response?.status === 401) { navigate("/login", { replace: true }); return; }
      setError(requestError.response?.data?.message || "Could not remove this record.");
    } finally { setDeleting(""); }
  };

  return <div className="ls-products">
    <div className="ls-ap-intro">
      <div><span className="ls-ap-kicker">MANUAL INVESTMENT RECORDS</span><h2>Manage your financial products</h2><p>Keep details of your existing mutual funds, stocks, NPS, deposits, bonds and other investments together.</p></div>
      {section !== "home" && <button type="button" className="ls-ap-back" onClick={() => switchPage("home")}>← All options</button>}
    </div>
    <div className="ls-ap-disclaimer" role="note"><span>ⓘ</span><div><strong>Self-reported records only.</strong> Adding a product here does not purchase investments, verify ownership, affect the demo My Portfolio totals, or send transactions to FinnSys. Confirm financial details against official statements.</div></div>
    {error && <div className="ls-ap-feedback is-error" role="alert">{error}</div>}
    {notice && <div className="ls-ap-feedback is-success" role="status">{notice}</div>}

    {section === "home" && <>
      <div className="ls-ap-cards">
        <button type="button" className="ls-ap-choice" onClick={() => startNew("market")}><span className="ls-ap-choice-icon is-blue">◈</span><strong>Mutual Funds, Stocks & NPS</strong><p>Enter scheme or share details, units, price and invested amount.</p><span className="ls-ap-choice-link">Add market-linked product →</span></button>
        <button type="button" className="ls-ap-choice" onClick={() => startNew("other")}><span className="ls-ap-choice-icon is-teal">▣</span><strong>FD, RD, Bonds & Other</strong><p>Record a deposit or bond with institution, investment date and interest details.</p><span className="ls-ap-choice-link">Add another product →</span></button>
        <button type="button" className="ls-ap-choice" onClick={() => switchPage("saved")}><span className="ls-ap-choice-icon is-gold">▤</span><strong>View & Edit Products</strong><p>Search, update and remove the investment records you added manually.</p><span className="ls-ap-choice-link">Open my records →</span></button>
      </div>
      <div className="ls-ap-metrics"><div><span>Total manual records</span><strong>{loading ? "—" : products.length}</strong></div><div><span>Recorded investment cost</span><strong>{loading ? "—" : currency(total)}</strong></div><div><span>Product categories</span><strong>{loading ? "—" : typesCount}</strong></div></div>
      <section className="ls-ap-help"><h3>How Add Products works</h3><div className="ls-ap-steps"><span><b>1</b> Choose product type</span><span><b>2</b> Enter details from your statement</span><span><b>3</b> Save a private manual record</span></div><p>This is for tracking information you provide. To request a real investment transaction, use <strong>Transact Online</strong> and contact the Lakshya Sparsh team.</p></section>
    </>}

    {(section === "market" || section === "other") && <form className="ls-ap-form" onSubmit={save}>
      <div className="ls-ap-section-title"><div><span>{editingId ? "EDIT SAVED PRODUCT" : "ADD A PRODUCT"}</span><h3>{section === "market" ? "Mutual Fund / Stock / NPS" : "Other Financial Products"}</h3><p>Fields marked * are required.</p></div><span className="ls-ap-section-tag">Client-entered</span></div>
      <div className="ls-ap-form-section"><h4>Investor & product selection</h4><div className="ls-ap-form-grid">
        <Field label="Investor"><input value={user?.fullName || "Logged-in client"} disabled /></Field>
        <Field label="Product type" required><select value={form.category} onChange={(event) => { setForm(emptyForm(event.target.value)); }} required>{(section === "market" ? MARKET_TYPES : OTHER_TYPES).map((type) => <option key={type} value={type}>{type}</option>)}</select></Field>
        {!isMarket && <Field label="Asset type"><select value={form.assetType} onChange={(event) => update("assetType", event.target.value)}><option value="">Select (optional)</option>{["Debt", "Equity", "Hybrid", "Gold", "Other"].map((type) => <option key={type}>{type}</option>)}</select></Field>}
        <Field label={isMarket ? "AMC / Exchange / Provider" : "Institution / Company"}><input value={form.institution} onChange={(event) => update("institution", event.target.value)} maxLength={120} placeholder={isMarket ? "e.g. Fund house or stock exchange" : "e.g. Bank or issuer"}/></Field>
        <Field label="Distributor / Advisor"><input value={form.distributor} onChange={(event) => update("distributor", event.target.value)} maxLength={120} placeholder="Optional"/></Field>
        <Field wide label={isMarket ? "Scheme / Stock / NPS name" : "Product name"} required><input value={form.productName} onChange={(event) => update("productName", event.target.value)} placeholder={isMarket ? "Enter scheme or security name" : "e.g. 3-year Fixed Deposit"} maxLength={160} required /></Field>
      </div></div>
      <div className="ls-ap-form-section"><h4>Purchase & identification details</h4><div className="ls-ap-form-grid">
        <Field label="Purchase / Start date" required><input type="date" required max={localToday()} value={form.purchaseDate} onChange={(event) => update("purchaseDate", event.target.value)}/></Field>
        <Field label={isMarket ? "Folio / Demat reference" : "Folio / Certificate number"} hint="Optional. Avoid entering bank account or PAN details."><input value={form.folioNumber} onChange={(event) => update("folioNumber", event.target.value)} maxLength={80} placeholder="Optional" autoComplete="off" /></Field>
        {!isMarket && <Field label="Maturity / End date"><input type="date" value={form.maturityDate} min={form.purchaseDate || undefined} onChange={(event) => update("maturityDate", event.target.value)} /></Field>}
      </div></div>
      <div className="ls-ap-form-section"><h4>{isMarket ? "Investment details" : "Amount & interest details"}</h4><p className="ls-ap-section-description">{isMarket ? "Enter any two values below. The third is calculated when possible." : "Enter the investment cost and, if applicable, the interest terms."}</p><div className="ls-ap-form-grid">
        <Field label="Invested amount (₹)" required={!isMarket}><input type="number" min="0.01" max="1000000000000" step="any" value={form.investedAmount} onChange={(event) => update("investedAmount", event.target.value)} placeholder="e.g. 50000" /></Field>
        <Field label={isMarket ? "Units / Shares" : "Quantity (optional)"}><input type="number" min="0.00000001" step="any" value={form.quantity} onChange={(event) => update("quantity", event.target.value)} placeholder={isMarket ? "e.g. 125.5" : "e.g. 1"} /></Field>
        <Field label={isMarket ? "Price / NAV per unit (₹)" : "Face value (₹), if applicable"}><input type="number" min="0.00000001" step="any" value={form.unitPrice} onChange={(event) => update("unitPrice", event.target.value)} placeholder="Optional" /></Field>
        {!isMarket && <><Field label="Annual interest (%)"><input type="number" min="0" max="100" step="any" value={form.interestRate} onChange={(event) => update("interestRate", event.target.value)} placeholder="e.g. 7.25" /></Field><Field label="Interest compounding"><select value={form.compounding} onChange={(event) => update("compounding", event.target.value)}>{["None", "Monthly", "Quarterly", "Half-yearly", "Yearly"].map((frequency) => <option key={frequency}>{frequency}</option>)}</select></Field></>}
        <Field wide label="Notes"><textarea rows={3} value={form.notes} onChange={(event) => update("notes", event.target.value)} maxLength={500} placeholder="Optional reference notes" /></Field>
      </div>
      {isMarket && <div className={`ls-ap-calculated ${derived.mismatch ? "is-warning" : ""}`}><span>{derived.label}</span>{derived.amount > 0 && derived.qty > 0 && derived.unitPrice > 0 && <strong>{currency(derived.amount)} · {formatUnits(derived.qty)} units · {currency(derived.unitPrice)} / unit</strong>}</div>}
      </div>
      <div className="ls-ap-form-actions"><button type="button" className="ls-ap-btn secondary" onClick={() => { setEditingId(""); setForm(emptyForm()); switchPage("home"); }}>Cancel</button><button type="button" className="ls-ap-btn secondary" onClick={() => setForm(emptyForm(form.category))}>Clear form</button><button type="submit" disabled={saving || (isMarket && Boolean(derived.mismatch))} className="ls-ap-btn primary">{saving ? "Saving…" : editingId ? "Save changes" : "Save manual product"} →</button></div>
    </form>}

    {section === "saved" && <section className="ls-ap-saved">
      <div className="ls-ap-saved-heading"><div><span className="ls-ap-kicker">YOUR MANUAL RECORDS</span><h3>View & edit added products</h3><p>Only records belonging to your signed-in account appear here.</p></div><button className="ls-ap-btn primary" type="button" onClick={() => startNew("market")}>+ Add a product</button></div>
      <div className="ls-ap-filter-row"><label><span>Search records</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Product name, institution or folio…" /></label><label><span>Product type</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All products</option>{ALL_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label><button type="button" className="ls-ap-btn secondary" onClick={loadProducts} disabled={loading}>Refresh</button></div>
      {loading ? <div className="ls-ap-empty">Loading your saved products…</div> : filtered.length === 0 ? <div className="ls-ap-empty"><strong>No manual products found</strong><p>{products.length ? "Try changing the search or category filters." : "Add your first product from a fund statement, deposit receipt, or investment record."}</p><button type="button" className="ls-ap-btn primary" onClick={() => startNew("market")}>Add first product</button></div> :
      <div className="ls-ap-table-scroll"><table className="ls-ap-table"><thead><tr><th>Product</th><th>Category</th><th>Start date</th><th>Invested cost</th><th>Record status</th><th>Actions</th></tr></thead><tbody>{filtered.map((item) => <tr key={item._id}><td><strong>{item.productName}</strong><small>{item.institution || "Institution not provided"}{item.folioNumber ? ` · Ref: ${item.folioNumber}` : ""}</small></td><td>{item.category}</td><td>{friendlyDate(item.purchaseDate)}</td><td><strong>{currency(item.investedAmount)}</strong></td><td><span className="ls-ap-status">Self-reported</span></td><td><div className="ls-ap-row-actions"><button type="button" onClick={() => editProduct(item)}>Edit</button><button type="button" className="danger" onClick={() => remove(item)} disabled={deleting === item._id}>{deleting === item._id ? "Removing…" : "Remove"}</button></div></td></tr>)}</tbody></table></div>}
      <p className="ls-ap-table-note">No live NAV, maturity payout, gain/loss, tax value or verified current holdings are calculated from these entries.</p>
    </section>}
  </div>;
}
