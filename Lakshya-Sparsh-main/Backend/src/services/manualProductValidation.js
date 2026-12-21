const categories = new Set(["Mutual Fund", "Stock", "NPS", "Fixed Deposit", "Recurring Deposit", "Bond", "Gold / Metal", "Other"]);
const assetTypes = new Set(["", "Debt", "Equity", "Hybrid", "Gold", "Other"]);
const frequencies = new Set(["None", "Monthly", "Quarterly", "Half-yearly", "Yearly"]);
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value, required = false) {
  if ((value === "" || value === null || value === undefined) && !required) return null;
  if (typeof value !== "string" || !dateOnly.test(value)) throw new Error("Enter a valid date (YYYY-MM-DD).");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error("Enter a valid calendar date.");
  return date;
}
function numberField(value, label, { required = false, min = 0, max = 1e12 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new Error(`${label} is required.`);
    return null;
  }
  if (typeof value === "boolean") throw new Error(`${label} must be a number.`);
  const valueNumber = Number(value);
  if (!Number.isFinite(valueNumber) || valueNumber < min || valueNumber > max) throw new Error(`${label} must be between ${min} and ${max}.`);
  return valueNumber;
}
function textField(value, label, { required = false, max = 120 } = {}) {
  if (value !== undefined && value !== null && typeof value !== "string") throw new Error(`${label} must be text.`);
  const result = String(value ?? "").trim();
  if (required && !result) throw new Error(`${label} is required.`);
  if (result.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
  return result;
}
export function normalizeManualProduct(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Please enter product details.");
  const category = textField(raw.category, "Product category", { required: true });
  if (!categories.has(category)) throw new Error("Select a supported product category.");
  const assetType = textField(raw.assetType, "Asset type");
  if (!assetTypes.has(assetType)) throw new Error("Select a valid asset type.");
  const compounding = textField(raw.compounding ?? "None", "Compounding");
  if (!frequencies.has(compounding)) throw new Error("Select a valid compounding frequency.");
  const purchaseDate = parseDate(raw.purchaseDate, true);
  const today = new Date(); today.setUTCHours(23, 59, 59, 999);
  if (purchaseDate > today || purchaseDate < new Date("1900-01-01T00:00:00.000Z")) throw new Error("Purchase date must be in the past or today.");
  const maturityDate = parseDate(raw.maturityDate);
  if (maturityDate && maturityDate <= purchaseDate) throw new Error("Maturity date must be later than purchase date.");
  let investedAmount = numberField(raw.investedAmount, "Investment amount", { min: 0.01 });
  let quantity = numberField(raw.quantity, "Units / quantity", { min: 0.00000001 });
  let unitPrice = numberField(raw.unitPrice, "Price per unit", { min: 0.00000001 });
  const market = ["Mutual Fund", "Stock", "NPS"].includes(category);
  if (market) {
    const provided = [investedAmount, quantity, unitPrice].filter((value) => value !== null).length;
    if (provided < 2) throw new Error("Enter any two of investment amount, units and price per unit.");
    if (investedAmount === null) investedAmount = quantity * unitPrice;
    else if (quantity === null) quantity = investedAmount / unitPrice;
    else if (unitPrice === null) unitPrice = investedAmount / quantity;
    else if (Math.abs(investedAmount - quantity * unitPrice) > Math.max(2, investedAmount * 0.015)) {
      throw new Error("Investment amount does not match units multiplied by price per unit.");
    }
  } else if (investedAmount === null) {
    throw new Error("Enter the invested amount.");
  }
  if (!Number.isFinite(investedAmount) || investedAmount < 0.01 || investedAmount > 1e12 ||
      (quantity !== null && (!Number.isFinite(quantity) || quantity > 1e12)) ||
      (unitPrice !== null && (!Number.isFinite(unitPrice) || unitPrice > 1e12))) {
    throw new Error("Enter valid investment numbers.");
  }
  return {
    category, assetType,
    productName: textField(raw.productName, "Product / scheme name", { required: true, max: 160 }),
    institution: textField(raw.institution, "Institution", { max: 120 }),
    distributor: textField(raw.distributor, "Distributor", { max: 120 }),
    folioNumber: textField(raw.folioNumber, "Folio / reference", { max: 80 }),
    purchaseDate, maturityDate, investedAmount: Number(investedAmount.toFixed(2)),
    quantity, unitPrice, interestRate: numberField(raw.interestRate, "Annual interest rate", { min: 0, max: 100 }),
    compounding, notes: textField(raw.notes, "Notes", { max: 500 }),
  };
}

