import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import "./InvestmentTargetsPage.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api";
const GOAL_META = [
  { symbol: "🎓", short: "Child Education", detail: "Plan for school and higher studies" },
  { symbol: "💍", short: "Child Marriage", detail: "Plan a meaningful celebration" },
  { symbol: "🌴", short: "Retirement", detail: "Prepare for life after work" },
  { symbol: "🎯", short: "Other Goals", detail: "Home, car, travel and more" },
];
const TYPES = [
  "Child's Education",
  "Child's Marriage",
  "Retirement",
  "Other Targets (Wealth Builder etc)",
];
const money = (n) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Number(n || 0),
  );
const lacs = (n) => `${Number(n || 0).toFixed(2)} Lakhs`;
const monthOptions = Array.from({ length: 24 }, (_, i) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + i);
  return `${d.toLocaleString("en-IN", { month: "short" })}-${d.getFullYear()}`;
});
const initial = {
  childCount: "1",
  startMonth: monthOptions[0],
  years: "10",
  childName: "",
  childAge: "",
  cost: "10",
  inflation: "7",
  returns: "12",
  savings: "1",
  retireAge: "60",
  lifeExpectancy: "85",
  monthlyIncome: "50000",
  preRetireReturns: "12",
  postRetireReturns: "8",
  targetCategory: "Car",
  targetTitle: "",
};
const makeMarriageChild = (index = 0) => ({
  childName: "",
  childAge: "",
  years: "10",
  cost: "10",
  inflation: "7",
  returns: "12",
  savings: "1",
  startMonth: monthOptions[0],
  index,
});

// The signup API stores DOB as an ISO date. Use date-only calendar parts so
// local timezone conversion cannot shift the user's birthday by one day.
const ageFromDob = (dob) => {
  if (!dob) return null;
  const match = String(dob).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const now = new Date();
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return null;
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
};


// Scales the goal chart to the saved target amounts, in lakhs (₹100,000).
const niceChartStep = (maxValue) => {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return 1;
  const rawStep = maxValue / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const multiplier = [1, 2, 2.5, 5, 10].find((value) => value >= normalized) || 10;
  return multiplier * magnitude;
};

const chartColors = ["#2563eb", "#0d9488", "#8b5cf6", "#f59e0b"];
const goalChartColor = (name) => {
  const text = String(name || "").toLowerCase();
  if (text.includes("education")) return chartColors[0];
  if (text.includes("marriage")) return chartColors[1];
  if (text.includes("retire")) return chartColors[2];
  return chartColors[3];
};
const formatLakhs = (value) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);

function TargetLayoutChart({ targets: chartTargets }) {
  const data = (chartTargets || []).map((target, index) => {
    const value = Number(target?.futureValue ?? target?.targetAmount ?? 0);
    const targetDate = target?.targetDate ? new Date(target.targetDate) : null;
    const year = targetDate && !Number.isNaN(targetDate.getTime())
      ? targetDate.getFullYear()
      : "—";
    return {
      key: target?._id || index,
      name: target?.name || "Investment goal",
      amount: Number.isFinite(value) && value > 0 ? value : 0,
      year,
      color: goalChartColor(target?.name),
    };
  });
  const total = data.reduce((sum, item) => sum + item.amount, 0);
  const maxLakhs = Math.max(0, ...data.map((item) => item.amount / 100000));
  const tickStep = niceChartStep(maxLakhs);
  const chartMaximum = tickStep * 4;
  const ticks = [4, 3, 2, 1, 0];
  return (
    <section className="ls-goal-layout-chart" aria-label="Target layout by target year and goal amount">
      <div className="ls-goal-layout-heading">
        <div>
          <span className="ls-goal-layout-eyebrow">INVESTMENT OVERVIEW</span>
          <h4>Target Layout</h4>
          <p>Compare the future value of each investment goal by target year.</p>
        </div>
        <div className="ls-goal-layout-total">
          <small>Total target value</small>
          <strong>₹{money(total)}</strong>
          <span>{formatLakhs(total / 100000)} Lakhs · {data.length} {data.length === 1 ? "goal" : "goals"}</span>
        </div>
      </div>
      {data.length ? (
        <>
          <div className="ls-goal-layout-scroll">
            <div className="ls-goal-layout-plot" style={{ minWidth: `${Math.max(560, data.length * 132 + 96)}px` }}>
              <div className="ls-goal-layout-y-title">Goal amount (₹ Lakhs)</div>
              <div className="ls-goal-layout-y-axis" aria-hidden="true">
                {ticks.map((tick) => <span key={tick}>{formatLakhs(tick * tickStep)}</span>)}
              </div>
              <div className="ls-goal-layout-main">
                <div className="ls-goal-layout-grid" aria-hidden="true">
                  {ticks.map((tick) => <span key={tick} />)}
                </div>
                <div className="ls-goal-layout-columns">
                  {data.map((item) => (
                    <div className="ls-goal-layout-column" key={item.key}>
                      <div className="ls-goal-layout-bar-wrap">
                        <span className="ls-goal-layout-value" style={{ bottom: `calc(${Math.max(1, (item.amount / 100000 / chartMaximum) * 100)}% + 7px)` }}>₹{formatLakhs(item.amount / 100000)} L</span>
                        <div
                          className="ls-goal-layout-bar"
                          style={{ height: `${Math.max(1, (item.amount / 100000 / chartMaximum) * 100)}%`, background: item.color }}
                          title={`${item.name}: ₹${money(item.amount)} (${item.year})`}
                          role="img"
                          aria-label={`${item.name}: ${formatLakhs(item.amount / 100000)} lakhs in ${item.year}`}
                        />
                      </div>
                      <span className="ls-goal-layout-year">{item.year}</span>
                      <span className="ls-goal-layout-name" title={item.name}>{item.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="ls-goal-layout-footer">
            <span>Each bar represents the future target amount, not investment performance.</span>
            <span>Amounts in Indian Rupees · 1 Lakh = ₹1,00,000</span>
          </div>
        </>
      ) : (
        <p className="ls-goal-layout-empty">Create an investment target to see it on this chart.</p>
      )}
    </section>
  );
}

export default function InvestmentTargetsPage({ user, onOpenAccount }) {
  const currentAge = useMemo(() => ageFromDob(user?.dob), [user?.dob]);
  const [targets, setTargets] = useState([]);
  // Represent target subpages in the URL so browser Back stays inside the portal.
  const [searchParams, setSearchParams] = useSearchParams();
  const validSteps = ["landing", "create", "home", "track", "form", "result", "summary", "summaryAll"];
  const requestedStep = searchParams.get("targetStep");
  const step = validSteps.includes(requestedStep) ? requestedStep : "landing";
  const setStep = (nextStep) => {
    const destination = typeof nextStep === "function" ? nextStep(step) : nextStep;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("portal", "goals");
    if (destination === "landing") nextParams.delete("targetStep");
    else nextParams.set("targetStep", destination);
    setSearchParams(nextParams);
  };
  const [targetType, setTargetType] = useState(TYPES[0]);
  const [form, setForm] = useState(initial);
  const [marriageChildren, setMarriageChildren] = useState([
    makeMarriageChild(0),
  ]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API_BASE}/investments/targets`, {
        withCredentials: true,
      });
      setTargets(data.targets || []);
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load targets.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const update = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const updateMarriageChild = (index, e) =>
    setMarriageChildren((items) =>
      items.map((child, i) =>
        i === index ? { ...child, [e.target.name]: e.target.value } : child,
      ),
    );
  const changeChildCount = (count) => {
    setForm((f) => ({ ...f, childCount: count }));
    setMarriageChildren((items) =>
      Array.from(
        { length: Number(count) },
        (_, i) => items[i] || makeMarriageChild(i),
      ),
    );
  };
  const calc = (f) => {
    const years = Math.max(0, Number(f.years));
    const cost = Number(f.cost) * 100000;
    const savings = Number(f.savings) * 100000;
    const inflation = Number(f.inflation) / 100;
    const returns = Number(f.returns) / 100;
    const futureValue = cost * Math.pow(1 + inflation, years);
    const futureSavings = savings * Math.pow(1 + returns, years);
    const net = Math.max(0, futureValue - futureSavings);
    const r = returns / 12;
    const months = Math.max(1, years * 12);
    const sip = r ? (net * r) / (Math.pow(1 + r, months) - 1) : net / months;
    return {
      years,
      cost,
      savings,
      inflation,
      returns,
      futureValue,
      futureSavings,
      net,
      sip,
      lump: net / Math.pow(1 + returns, years),
    };
  };
  const previewForm = targetType === TYPES[1] ? marriageChildren[0] : form;
  const computed = useMemo(() => calc(previewForm || initial), [previewForm]);
  const retirementPreview = useMemo(() => {
    if (currentAge === null) return null;
    const years = Number(form.retireAge) - currentAge;
    if (!Number.isFinite(years) || years <= 0) return null;
    const inflation = Number(form.inflation) / 100;
    const monthly = Number(form.monthlyIncome);
    const savings = Number(form.savings) * 100000;
    const ret = Number(form.preRetireReturns) / 100;
    if (![inflation, monthly, savings, ret].every(Number.isFinite)) return null;
    return { years, monthly: monthly * (1 + inflation) ** years, savings: savings * (1 + ret) ** years };
  }, [currentAge, form.retireAge, form.inflation, form.monthlyIncome, form.savings, form.preRetireReturns]);
  const openCreate = (type) => {
    setTargetType(type);
    setForm(initial);
    setMarriageChildren([makeMarriageChild(0)]);
    setEditing(null);
    setError("");
    setStep("form");
  };
  const saveTarget = async () => {
    const isMarriage = targetType === TYPES[1];
    const isRetirement = targetType === TYPES[2];
    const children = isMarriage ? marriageChildren : [];
    const required = isMarriage
      ? []
      : isRetirement
        ? [
            "startMonth",
            "retireAge",
            "lifeExpectancy",
            "monthlyIncome",
            "inflation",
            "preRetireReturns",
            "postRetireReturns",
            "savings",
          ]
        : ["startMonth", "years", "cost", "inflation", "returns", "savings"];
    if (targetType === TYPES[0]) required.push("childName", "childAge");
    const missing = required.find(
      (key) => String(form[key] ?? "").trim() === "",
    );
    if (
      missing ||
      (isMarriage &&
        children.some((c) =>
          [
            "childName",
            "childAge",
            "years",
            "cost",
            "inflation",
            "returns",
            "savings",
            "startMonth",
          ].some((k) => String(c[k] ?? "").trim() === ""),
        ))
    ) {
      setError("Please complete all required fields before continuing.");
      return;
    }
    if (
      isMarriage &&
      children.some(
        (c) =>
          Number(c.childAge) < 0 ||
          Number(c.years) < 1 ||
          Number(c.cost) <= 0 ||
          Number(c.inflation) < 0 ||
          Number(c.returns) < 0 ||
          Number(c.savings) < 0,
      )
    ) {
      setError("Please enter valid values for every child.");
      return;
    }
    if (isRetirement && currentAge === null) {
      setError("Your date of birth is missing or invalid. Please contact support to correct your account before creating a retirement target.");
      return;
    }
    if (
      isRetirement &&
      (Number(form.retireAge) <= currentAge ||
        Number(form.lifeExpectancy) <= Number(form.retireAge) ||
        Number(form.monthlyIncome) <= 0 ||
        Number(form.inflation) < 0 ||
        Number(form.preRetireReturns) < 0 ||
        Number(form.postRetireReturns) < 0 ||
        Number(form.savings) < 0)
    ) {
      setError(
        "Please enter valid retirement details. Retirement age must be greater than your current age, and life expectancy must be greater than retirement age.",
      );
      return;
    }
    if (
      !isMarriage &&
      !isRetirement &&
      (Number(form.years) < 1 ||
        Number(form.cost) <= 0 ||
        Number(form.inflation) < 0 ||
        Number(form.returns) < 0 ||
        Number(form.savings) < 0 ||
        (targetType === TYPES[3] && !form.targetTitle.trim()))
    ) {
      setError("Please enter valid values in all required fields.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const records = isMarriage ? children : [form];
      let lastPayload;
      let savedTarget;
      for (let i = 0; i < records.length; i++) {
        const f = records[i];
        const years = isRetirement
          ? Number(f.retireAge) - currentAge
          : Number(f.years);
        const cost = isRetirement
          ? (Number(f.monthlyIncome) * 12 * 100000) / 100000
          : Number(f.cost) * 100000;
        const savings = Number(f.savings) * 100000;
        const inflation = Number(f.inflation) / 100;
        const annualReturn = Number(
          isRetirement ? f.preRetireReturns : f.returns,
        );
        const futureValue = cost * Math.pow(1 + inflation, years);
        const futureSavings = savings * Math.pow(1 + annualReturn / 100, years);
        const net = Math.max(0, futureValue - futureSavings);
        const r = annualReturn / 1200;
        const months = Math.max(1, years * 12);
        const sip = r
          ? (net * r) / (Math.pow(1 + r, months) - 1)
          : net / months;
        const title = isMarriage
          ? `${f.childName}'s Marriage`
          : isRetirement
            ? "Retirement"
            : targetType === TYPES[3]
              ? f.targetTitle
              : targetType;
        const targetDate = new Date();
        targetDate.setFullYear(targetDate.getFullYear() + years);
        lastPayload = {
          name: title,
          targetAmount: futureValue,
          currentSavings: savings,
          targetDate: targetDate.toISOString(),
          expectedReturn: annualReturn,
          targetType,
          childCount: isMarriage ? children.length : 1,
          startMonth: f.startMonth || form.startMonth,
          childName: isMarriage ? f.childName : undefined,
          childAge: isMarriage ? Number(f.childAge) : undefined,
          years,
          currentCost: cost,
          inflation: Number(f.inflation),
          annualReturn,
          currentSavingsAmount: savings,
          futureValue,
          futureSavings,
          netRequirement: net,
          sip,
          lumpSum: net / Math.pow(1 + annualReturn / 100, years),
          targetCategory: f.targetCategory,
          targetTitle: f.targetTitle,
          retireAge: f.retireAge,
          lifeExpectancy: f.lifeExpectancy,
          monthlyIncome: f.monthlyIncome,
          postRetireReturns: f.postRetireReturns,
        };
        if (editing)
          savedTarget = (await axios.put(
            `${API_BASE}/investments/targets/${editing}`,
            lastPayload,
            { withCredentials: true },
          )).data.target;
        else
          savedTarget = (await axios.post(`${API_BASE}/investments/targets`, lastPayload, {
            withCredentials: true,
          })).data.target;
      }
      setResult(savedTarget || { ...lastPayload, _id: editing || undefined });
      await load();
      setStep("result");
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Could not save target. Check all entered values.",
      );
    } finally {
      setSaving(false);
    }
  };
  const goToSection = (section) => {
    setError("");
    setStep(section);
  };
  const viewTarget = (t) => {
    setResult(t);
    setStep("summary");
  };
  const remove = async (id) => {
    if (!window.confirm("Delete this target?")) return;
    try {
      await axios.delete(`${API_BASE}/investments/targets/${id}`, {
        withCredentials: true,
      });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Unable to delete target.");
    }
  };
  const editTarget = (t) => {
    setEditing(t._id);
    setTargetType(t.targetType || TYPES[0]);
    setForm({
      ...initial,
      childCount: "1",
      startMonth: t.startMonth || monthOptions[0],
      years: String(t.years || 10),
      childName: t.childName || "",
      childAge: String(t.childAge || ""),
      cost: String((t.currentCost || t.targetAmount / 100000) / 100000),
      inflation: String(t.inflation || 7),
      returns: String(t.annualReturn || t.expectedReturn || 12),
      savings: String(
        (t.currentSavingsAmount ?? t.currentSavings ?? 0) / 100000,
      ),
      retireAge: String(t.retireAge ?? initial.retireAge),
      lifeExpectancy: String(t.lifeExpectancy ?? initial.lifeExpectancy),
      monthlyIncome: String(t.monthlyIncome ?? initial.monthlyIncome),
      preRetireReturns: String(t.annualReturn ?? initial.preRetireReturns),
      postRetireReturns: String(t.postRetireReturns ?? initial.postRetireReturns),
    });
    if ((t.targetType || TYPES[0]) === TYPES[1]) {
      setMarriageChildren([{
        ...makeMarriageChild(0),
        childName: t.childName || "",
        childAge: String(t.childAge ?? ""),
        startMonth: t.startMonth || monthOptions[0],
        years: String(t.years || 10),
        cost: String((t.currentCost || t.targetAmount / 100000) / 100000),
        inflation: String(t.inflation || 7),
        returns: String(t.annualReturn || t.expectedReturn || 12),
        savings: String((t.currentSavingsAmount ?? t.currentSavings ?? 0) / 100000),
      }]);
    }
    setStep("form");
  };
  return (
    <div className="ls-finnsys-targets">
      {error && <div className="ls-finnsys-error">{error}</div>}
      {step === "landing" && (
        <section className="ls-goals-landing" aria-label="Investment Target options">
          <div className="ls-goals-landing-heading">
            <span className="ls-goals-eyebrow">LAKSHYA SPARSH · FINANCIAL PLANNING</span>
            <h2>Investment Targets</h2>
            <p>Create a new goal, view saved targets, or track estimated funding progress.</p>
          </div>
          <div className="ls-goals-landing-options">
            <button type="button" className="ls-goals-landing-card" onClick={() => goToSection("create")}>
              <span className="ls-goals-landing-icon" aria-hidden="true">➕</span>
              <strong>Create Target</strong>
              <span>Choose Child Education, Child Marriage, Retirement, or Other Targets and create a new investment goal.</span>
              <span className="ls-goals-landing-action">Create a target →</span>
              <small>Four goal types available</small>
            </button>
            <button type="button" className="ls-goals-landing-card" onClick={() => goToSection("home")}>
              <span className="ls-goals-landing-icon" aria-hidden="true">📋</span>
              <strong>View Target</strong>
              <span>See all saved investment targets, view their summaries, edit details, or delete a target.</span>
              <span className="ls-goals-landing-action">View all targets →</span>
              <small>{targets.length} saved target{targets.length === 1 ? "" : "s"}</small>
            </button>
            <button type="button" className="ls-goals-landing-card" onClick={() => goToSection("track")}>
              <span className="ls-goals-landing-icon" aria-hidden="true">📈</span>
              <strong>Track Target</strong>
              <span>Monitor funding estimates, the remaining goal amount, and your planned monthly contribution.</span>
              <span className="ls-goals-landing-action">Track your targets →</span>
              <small>Estimated progress from saved goal details</small>
            </button>
          </div>
        </section>
      )}
      {step === "track" && (
        <section className="ls-goals-track">
          <div className="ls-goals-track-heading">
            <div>
              <span className="ls-goals-eyebrow">YOUR INVESTMENT TARGETS</span>
              <h2>Track Target</h2>
              <p>Estimated funding progress using the savings entered for each goal.</p>
            </div>
            <button type="button" className="ls-goals-nav-button" onClick={() => goToSection("landing")}>← Investment Targets</button>
          </div>
          {loading ? <p>Loading your targets…</p> : targets.length === 0 ? (
            <div className="ls-goals-empty">
              <h3>No targets to track yet</h3>
              <p>Create a goal in Create Target to see its funding estimate here.</p>
              <button type="button" className="ls-finnsys-continue" onClick={() => goToSection("create")}>CREATE TARGET</button>
            </div>
          ) : (
            <>
              <div className="ls-goals-track-list">
                {targets.map((t) => {
                  const amount = Number(t.targetAmount || t.futureValue || 0);
                  const savings = Number(t.currentSavingsAmount ?? t.currentSavings ?? 0);
                  const funded = amount > 0 ? Math.max(0, Math.min(100, (savings / amount) * 100)) : 0;
                  const remaining = Math.max(0, amount - savings);
                  const due = new Date(t.targetDate);
                  return (
                    <article className="ls-goals-track-card" key={t._id}>
                      <div className="ls-goals-track-top">
                        <div><h3>{t.name}</h3><span>Target {Number.isNaN(due.getTime()) ? "date not set" : due.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span></div>
                        <strong>{funded.toFixed(1)}% <small>estimated funded</small></strong>
                      </div>
                      <div className="ls-goals-progress" role="progressbar" aria-label={`${t.name} estimated funding`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(funded)}>
                        <span style={{ width: `${funded}%` }} />
                      </div>
                      <div className="ls-goals-track-metrics">
                        <div><small>Target value</small><strong>₹{money(amount)}</strong></div>
                        <div><small>Recorded starting savings</small><strong>₹{money(savings)}</strong></div>
                        <div><small>Estimated gap</small><strong>₹{money(remaining)}</strong></div>
                        <div><small>Planned monthly SIP</small><strong>₹{money(t.sip || 0)}</strong></div>
                      </div>
                      <div className="ls-goals-track-actions">
                        <button type="button" onClick={() => viewTarget(t)}>View summary</button>
                        <button type="button" onClick={() => editTarget(t)}>Edit target details</button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <p className="ls-goals-track-notice">These are planning estimates based on the savings entered when each target was created or edited. They do not represent verified investments, transactions, market values, or live portfolio performance.</p>
            </>
          )}
        </section>
      )}
      {step === "create" && (
        <section className="ls-goals-create">
          <div className="ls-goals-view-nav">
            <button type="button" className="ls-goals-nav-button" onClick={() => goToSection("landing")}>← Investment Targets</button>
            <button type="button" className="ls-goals-nav-button" onClick={() => goToSection("home")}>View Target →</button>
          </div>
          <header className="ls-goals-hero">
            <div>
              <span className="ls-goals-eyebrow">FINANCIAL PLANNING · LAKSHYA SPARSH</span>
              <h2>Create Target</h2>
              <p>Select a goal type to start its investment planning form.</p>
            </div>
          </header>
          <div className="ls-goals-section-heading"><div><span>STEP 01</span><h3>Choose your investment goal</h3><p>Each goal has its own tailored questions.</p></div></div>
          <div className="ls-goals-picker">
            {TYPES.map((type, i) => (
              <button type="button" className="ls-goals-tile" key={type} onClick={() => openCreate(type)}>
                <span className="ls-goals-tile-icon" aria-hidden="true">{GOAL_META[i].symbol}</span>
                <strong>{GOAL_META[i].short}</strong>
                <small>{GOAL_META[i].detail}</small>
                <span className="ls-goals-tile-link">Create target <span aria-hidden="true">→</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
      {step === "home" && (
        <>
          <div className="ls-goals-view-nav"><button type="button" className="ls-goals-nav-button" onClick={() => goToSection("landing")}>← Investment Targets</button><button type="button" className="ls-goals-nav-button" onClick={() => goToSection("create")}>+ Create Target</button><button type="button" className="ls-goals-nav-button" onClick={() => goToSection("track")}>Track Target →</button></div>
          <header className="ls-goals-hero">
            <div>
              <span className="ls-goals-eyebrow">FINANCIAL PLANNING · LAKSHYA SPARSH</span>
              <h2>View Target</h2>
              <p>All your saved investment targets are listed below. You can view, edit, or delete each goal.</p>
            </div>
            <div className="ls-goals-hero-stat"><strong>{targets.length}</strong><span>Saved target{targets.length === 1 ? "" : "s"}</span></div>
          </header>
          <div className="ls-finnsys-columns">
            {(
              <section>
                <h3>
                  All Saved Targets{" "}
                  <button
                    className="ls-finnsys-link"
                    onClick={() => setStep("summaryAll")}
                  >
                    [ Target Summary ]
                  </button>
                </h3>
                {loading ? (
                  "Loading…"
                ) : targets.length === 0 ? (
                  <p className="ls-goals-empty-inline">No saved targets yet. Select Create Target to add your first investment goal.</p>
                ) : (
                  <table className="ls-finnsys-table">
                    <thead>
                      <tr>
                        <th>Target Name</th>
                        <th>Target Year</th>
                        <th>Require (Lacs)</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {targets.map((t) => (
                        <tr key={t._id}>
                          <td>{t.name}</td>
                          <td>{new Date(t.targetDate).getFullYear()}</td>
                          <td>
                            {(Number(t.targetAmount || 0) / 100000).toFixed(2)}
                          </td>
                          <td>
                            <button type="button" title="View summary" aria-label={`View ${t.name}`} onClick={() => viewTarget(t)}>
                              📄
                            </button>{" "}
                            <button type="button" title="Edit target" aria-label={`Edit ${t.name}`} onClick={() => editTarget(t)}>
                              ✎
                            </button>{" "}
                            <button
                              type="button"
                              title="Delete target"
                              aria-label={`Delete ${t.name}`}
                              onClick={() => remove(t._id)}
                            >
                              ❌
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            )}
          </div>
        </>
      )}
      {step === "form" && (
        <section className={`ls-finnsys-form ${
          targetType === TYPES[1] ? "ls-marriage-target-form" :
          targetType === TYPES[2] ? "ls-retirement-target-form" :
          targetType === TYPES[3] ? "ls-other-target-form" :
          "ls-education-target-form"
        }`}>
          <div className="ls-goals-form-intro">
            <button type="button" onClick={() => setStep("create")} className="ls-goals-text-back">← Create Target</button>
            <span className="ls-goals-step-label">GOAL DETAILS · STEP 01 OF 02</span>
          </div>
          <h3>
            {targetType === TYPES[1]
              ? "Create Target for your Child's Marriage"
              : targetType === TYPES[2]
                ? "Retirement Target"
                : targetType === TYPES[3]
                  ? "Create Other Target"
                  : "Create Target for your Child's Education"}
          </h3>
          {targetType === TYPES[1] ? (
            <div className="ls-marriage-children">
              {marriageChildren.slice(0, 1).map((child, index) => (
                <div className="ls-marriage-card" key={index}>
                  <div className="ls-marriage-left">
                    <label>
                      Target Starts in:
                      <select
                        name="startMonth"
                        value={child.startMonth}
                        onChange={(e) => updateMarriageChild(index, e)}
                      >
                        {monthOptions.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Child's Name:
                      <input
                        name="childName"
                        value={child.childName}
                        onChange={(e) => updateMarriageChild(index, e)}
                      />
                    </label>
                    <label>
                      Child's Age:
                      <input
                        type="number"
                        min="0"
                        max="100"
                        name="childAge"
                        value={child.childAge}
                        onChange={(e) => updateMarriageChild(index, e)}
                      />{" "}
                      yrs
                    </label>
                  </div>
                  <div className="ls-finnsys-questions">
                    {[
                      [
                        "In how many years will you need money for this child's Marriage?",
                        "years",
                        "years",
                      ],
                      [
                        "What is your expected cost of Marriage (based on current value)?",
                        "cost",
                        "Lacs",
                      ],
                      [
                        "What is your anticipated inflation rate?",
                        "inflation",
                        "%",
                      ],
                      [
                        "What are the annual returns you expect on your investment?",
                        "returns",
                        "%",
                      ],
                      [
                        "How much money have you already saved or set aside for this child's Marriage?",
                        "savings",
                        "Lacs",
                      ],
                    ].map(([q, name, unit]) => (
                      <label key={name}>
                        {q}
                        <span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            name={name}
                            value={child[name]}
                            onChange={(e) => updateMarriageChild(index, e)}
                          />{" "}
                          {unit}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : targetType === TYPES[2] ? (
            <div className="ls-retirement-form">
              <div className="ls-retirement-row ls-retirement-start">
                <label htmlFor="retirement-start"><strong>Retirement Target starts in:</strong></label>
                <div className="ls-retirement-control">
                  <select id="retirement-start" name="startMonth" value={form.startMonth} onChange={update}>
                    {monthOptions.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div className="ls-retirement-row ls-retirement-age-row">
                <div className="ls-retirement-question">
                  <label htmlFor="retirement-age">At what age do you wish to retire?</label>
                  <p className="ls-retirement-current-age">
                    {currentAge !== null
                      ? <>Your current age is <strong>{currentAge} yrs.</strong> If incorrect, please make correction </>
                      : <>Your date of birth is not available. Please request a correction </>}
                    {onOpenAccount ? (
                      <button type="button" className="ls-retirement-correction-link" onClick={onOpenAccount}>here</button>
                    ) : <span>through account support</span>}
                  </p>
                </div>
                <div className="ls-retirement-control">
                  <input id="retirement-age" type="number" min={currentAge === null ? 1 : currentAge + 1} max="120" name="retireAge" value={form.retireAge} onChange={update} />
                  <span>years</span>
                </div>
              </div>
              {[
                ["What is your Life expectancy?", "lifeExpectancy", "years"],
                ["How much do you wish to earn each month after Retirement? (Current Value)", "monthlyIncome", "Rupees"],
                ["What is your anticipated inflation rate?", "inflation", "%"],
                ["What are the annual returns you expect on your investment before retirement?", "preRetireReturns", "%"],
                ["What are the annual returns you expect on your investment after retirement?", "postRetireReturns", "%"],
                ["How much money have you already saved for your Retirement?", "savings", "Lacs"],
              ].map(([question, name, unit]) => (
                <div className="ls-retirement-row" key={name}>
                  <label htmlFor={`retirement-${name}`}>{question}</label>
                  <div className="ls-retirement-control">
                    <input
                      id={`retirement-${name}`}
                      type="number"
                      min="0"
                      step={name === "monthlyIncome" ? "1" : "any"}
                      name={name}
                      value={form[name]}
                      onChange={update}
                    />
                    <span>{unit}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="ls-finnsys-form-body">
              <div className="ls-finnsys-child">
                {targetType === TYPES[3] && (
                  <label>
                    Select the Target:
                    <select
                      name="targetCategory"
                      value={form.targetCategory}
                      onChange={update}
                    >
                      {["Car", "Home", "Vacation", "Celebration", "Other"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                )}
                <label>
                  Target starts in:
                  <select
                    name="startMonth"
                    value={form.startMonth}
                    onChange={update}
                  >
                    {monthOptions.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                {targetType === TYPES[0] && (
                  <>
                    <label>
                      Child's Name:
                      <input
                        name="childName"
                        value={form.childName}
                        onChange={update}
                      />
                    </label>
                    <label>
                      Child's Age:
                      <input
                        type="number"
                        name="childAge"
                        value={form.childAge}
                        onChange={update}
                      />{" "}
                      yrs
                    </label>
                  </>
                )}
                {targetType === TYPES[3] && (
                  <label>
                    Target Title
                    <input
                      name="targetTitle"
                      value={form.targetTitle}
                      onChange={update}
                    />
                  </label>
                )}
              </div>
              <div className="ls-finnsys-questions">
                {[
                  [
                    "In how many years do you wish to reach this target?",
                    "years",
                    "years",
                  ],
                  [
                    "What is your expected cost of this Target (based on current value)?",
                    "cost",
                    "Lacs",
                  ],
                  [
                    "What is your anticipated inflation rate?",
                    "inflation",
                    "%",
                  ],
                  [
                    "What are the annual returns you expect on your investment?",
                    "returns",
                    "%",
                  ],
                  [
                    "How much money have you already saved for this Target?",
                    "savings",
                    "Lacs",
                  ],
                ].map(([q, name, unit]) => (
                  <label key={name}>
                    {q}
                    <span>
                      <input
                        type="number"
                        name={name}
                        value={form[name]}
                        onChange={update}
                      />{" "}
                      {unit}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="ls-goals-preview" aria-live="polite">
            <div className="ls-goals-preview-head"><span>◉</span><strong>Live goal estimate</strong><small>Illustrative only</small></div>
            {targetType === TYPES[2] ? (
              retirementPreview ? <div className="ls-goals-metrics">
                <div><span>Time to retirement</span><strong>{retirementPreview.years} years</strong></div>
                <div><span>Estimated monthly expense at retirement</span><strong>₹{money(retirementPreview.monthly)}</strong></div>
                <div><span>Projected growth of current savings</span><strong>₹{money(retirementPreview.savings)}</strong></div>
              </div> : <p>Enter valid retirement information to preview the timeline.</p>
            ) : (
              <div className="ls-goals-metrics">
                <div><span>Future goal cost</span><strong>₹{money(computed.futureValue)}</strong></div>
                <div><span>Estimated funding gap</span><strong>₹{money(computed.net)}</strong></div>
                <div><span>Estimated monthly SIP</span><strong>₹{money(computed.sip)}</strong></div>
              </div>
            )}
            <p className="ls-goals-disclaimer">Projections assume constant returns and inflation. Actual investment performance is uncertain; this estimate is not investment advice.</p>
          </div>
          <div className="ls-finnsys-actions">
            <button className="ls-finnsys-back" onClick={() => setStep("create")}>
              GO BACK
            </button>
            <button
              className="ls-finnsys-continue"
              disabled={saving}
              onClick={saveTarget}
            >
              {saving ? "SAVING…" : "CONTINUE ➜"}
            </button>
          </div>
        </section>
      )}
      {step === "result" && result && (
        <section className="ls-finnsys-result">
          <h3>Your Final Results are as follows:</h3>
          <div className="ls-finnsys-result-sheet">
            {[
              ["Target:", result.name],
              ...(result.childName
                ? [["Child:", `${result.childName}, ${result.childAge} years`]]
                : []),
              ["Require (current value):", lacs(result.currentCost / 100000)],
              ["After:", `${result.years} Years`],
              ["At:", `${result.inflation}% Inflation`],
              ["Future Value:", lacs(result.futureValue / 100000)],
              ["Current Savings:", lacs(result.currentSavingsAmount / 100000)],
              ["Future Value of Savings:", lacs(result.futureSavings / 100000)],
              ["Net Requirement:", lacs(result.netRequirement / 100000)],
              [
                "Investment Required:",
                `Rs ${money(result.lumpSum)} one-time  |  Rs ${money(result.sip * 12)} annually  |  Rs ${money(result.sip)} monthly`,
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <strong>{k}</strong>
                <span>{v}</span>
              </div>
            ))}
          </div>
          <div className="ls-finnsys-actions">
            <button className="ls-finnsys-back" onClick={() => setStep("form")}>
              GO BACK
            </button>
            <button
              className="ls-finnsys-continue"
              onClick={() => {
                setForm(initial);
                setEditing(null);
                setStep("create");
              }}
            >
              CREATE ANOTHER TARGET
            </button>
            <button
              className="ls-finnsys-continue"
              onClick={() => setStep("summary")}
            >
              VIEW/PRINT TARGET SUMMARY
            </button>
          </div>
        </section>
      )}
      {(step === "summary" || step === "summaryAll") && (
        <section className="ls-finnsys-print">
          <div className="ls-finnsys-brand">
            LAKSHYA SPARSH <small>FINANCIAL SERVICES</small>
            <span>Your Investment Targets</span>
          </div>
          <h3>Your Investment Targets</h3>
          <p className="ls-finnsys-asof">
            As on:{" "}
            {new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
          <TargetLayoutChart targets={step === "summary" ? [result].filter(Boolean) : targets} />
          <h4>
            Target Summary{" "}
            <small>(including the targets of all family members)</small>
          </h4>
          <div className="ls-finnsys-summary-scroll">
          <table className="ls-finnsys-summary-table">
            <thead>
              <tr>
                <th>Created On</th>
                <th>Investor Name</th>
                <th>Target Name</th>
                <th>Target Date</th>
                <th>
                  Target Amount
                  <br />
                  (Future Value in Rs.)
                </th>
                <th>Anticipated Inflation(%)</th>
                <th>Target Return(%)</th>
                <th colSpan="2">Investment Required (any one)</th>
              </tr>
              <tr>
                <th colSpan="7"></th>
                <th>Annually (Rs.)</th>
                <th>Monthly (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {(step === "summary" ? [result].filter(Boolean) : targets).map(
                (t, i) => (
                  <tr key={t._id || i}>
                    <td>
                      {new Date(t.createdAt || Date.now()).toLocaleDateString(
                        "en-GB",
                      )}
                    </td>
                    <td>Client</td>
                    <td>{t.name}</td>
                    <td>
                      {new Date(t.targetDate).toLocaleDateString("en-GB")}
                    </td>
                    <td>{money(t.futureValue || t.targetAmount)}</td>
                    <td>{t.inflation ?? "—"}%</td>
                    <td>{t.annualReturn ?? t.expectedReturn ?? "—"}%</td>
                    <td>{money((t.sip || 0) * 12)}</td>
                    <td>{money(t.sip || 0)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          </div>
          <div className="ls-finnsys-actions no-print">
            <button className="ls-finnsys-back" onClick={() => setStep("home")}>
              GO BACK
            </button>
            <button
              className="ls-finnsys-continue"
              onClick={() => window.print()}
            >
              PRINT / SAVE PDF
            </button>
            <button
              className="ls-finnsys-continue"
              onClick={() => openCreate(TYPES[0])}
            >
              CREATE ANOTHER TARGET
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
