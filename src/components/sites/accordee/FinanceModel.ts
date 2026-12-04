import data from "./finance-samples.json";
import { readLocalRecords } from "./catalog-types";

export const financeDate = "2026-10-27";
export const financeCustomers = data.customers;
export const financeContracts = data.contracts;
export const termChoices = [7, 14, 30, 45, 60];
export const currencies: Record<string, string> = {
  USD: "US dollar",
  EUR: "Euro",
  GBP: "British pound",
  CAD: "Canadian dollar",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  SGD: "Singapore dollar",
  JPY: "Japanese yen",
  CHF: "Swiss franc",
  SEK: "Swedish krona",
  INR: "Indian rupee",
  BRL: "Brazilian real",
};
export const accents: Record<string, string> = {
  Ink: "#171717",
  Blue: "#3b82f6",
  Violet: "#8b5cf6",
  Green: "#22c55e",
  Orange: "#f97316",
};
export type InvoiceStatus = "Unsaved draft" | "Draft" | "Sent" | "Paid" | "Overdue" | "Upcoming";
export type Line = { description: string; detail: string; quantity: number; rate: number };
export type Invoice = {
  id: string;
  number: string;
  status: InvoiceStatus;
  customer: string;
  contract: string;
  title: string;
  issue: string;
  terms: number;
  lines: Line[];
  from: string;
  fromEmail: string;
  fromAddress: string;
  fromTax: string;
  bill: string;
  billEmail: string;
  billAddress: string;
  billTax: string;
  payment: string;
  notes: string;
  currency: string;
  layout: string;
  accent: string;
  font: string;
  spacing: string;
  logo: boolean;
  lineDetails: boolean;
  showDiscount: boolean;
  showTax: boolean;
  showNotes: boolean;
  showPayment: boolean;
  discount: number;
  tax: number;
  paid: string;
  method: string;
  activity: string[];
};
export type FinanceState = { records: Record<string, Invoice>; deleted: string[]; sequence: number };
export const financeInitial: FinanceState = { records: {}, deleted: [], sequence: 200 };
export const financeStorageKey = "accordee-local:finance:v1";
const financeChange = "accordee:finance-changed";
let cachedState = financeInitial;
let cachedRaw: string | null | undefined;
export function readFinance(): FinanceState {
  if (typeof window === "undefined") return financeInitial;
  try {
    const raw = localStorage.getItem(financeStorageKey);
    if (raw === cachedRaw) return cachedState;
    if (raw) {
      const parsed: FinanceState = JSON.parse(raw);
      if (!parsed.records || !Array.isArray(parsed.deleted) || typeof parsed.sequence !== "number")
        return cachedState;
      cachedState = parsed;
    } else {
      const migrated: FinanceState = { records: {}, sequence: 200, deleted: [] };
      for (const old of readLocalRecords("/invoices").toReversed()) {
        const details = old.fields,
          company = financeCustomers.find((c) => c.name === details.Customer);
        const invoice = newInvoice(
          nextNumber(migrated),
          company?.id || "",
          details.Contract || "",
          "Blank invoice",
        );
        migrated.records[old.id] = {
          ...invoice,
          id: old.id,
          bill: company?.name || details.Customer || "",
          title: old.title,
          status: "Draft",
          lines: [
            {
              description: details.Description || old.title,
              detail: "",
              quantity: 1,
              rate: Number((details.Amount || "").replace(/[^\d.-]/g, "")) || 0,
            },
          ],
        };
        migrated.sequence++;
      }
      cachedState = Object.keys(migrated.records).length ? migrated : financeInitial;
    }
    cachedRaw = raw;
  } catch {
    /* Edits can continue in memory when browser storage is unavailable. */
  }
  return cachedState;
}
export function updateFinance(transform: (current: FinanceState) => FinanceState) {
  const next = transform(readFinance());
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(financeStorageKey, raw);
    cachedRaw = raw;
  } catch {
    /* Retain the in-memory draft. */
  }
  cachedState = next;
  window.dispatchEvent(new Event(financeChange));
  return next;
}
export function subscribeFinance(callback: () => void) {
  const storage = (e: StorageEvent) => {
    if (!e.key || e.key === financeStorageKey) callback();
  };
  window.addEventListener(financeChange, callback);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(financeChange, callback);
    window.removeEventListener("storage", storage);
  };
}
export function writeInvoice(invoice: Invoice) {
  return updateFinance((state) => ({
    ...state,
    sequence: Math.max(state.sequence, Number(invoice.number.match(/^INV-(\d+)$/)?.[1] || 0)),
    records: { ...state.records, [invoice.id]: invoice },
  }));
}
export function issueContractInvoice(input: {
  contractId: string;
  customerId: string;
  customerName: string;
  contractName: string;
  amount: number;
  currency?: string;
  customerEmail?: string;
  description?: string;
  terms?: number;
  issue?: string;
}): string {
  const state = readFinance();
  const existing = Object.values(state.records).find(
    (i) =>
      i.contract === input.contractId &&
      i.activity.includes("Issued when contract was signed") &&
      !state.deleted.includes(i.id),
  );
  if (existing) return existing.id;
  const invoice = newInvoice(nextNumber(state), input.customerId, input.contractId, "Contract billing");
  const issued: Invoice = {
    ...invoice,
    bill: input.customerName,
    billEmail: input.customerEmail || invoice.billEmail,
    title: input.contractName,
    issue: input.issue || financeDate,
    terms: input.terms ?? 30,
    currency: input.currency || "USD",
    status: "Sent",
    lines: [
      {
        description: input.description || input.contractName,
        detail: "First billing period",
        quantity: 1,
        rate: input.amount,
      },
    ],
    activity: ["Issued when contract was signed"],
  };
  writeInvoice(issued);
  return issued.id;
}
export const customerById = new Map(data.customers.map((c) => [c.id, c]));
export const contractById = new Map(data.contracts.map((c) => [c.id, c]));
export const emptyLine = (): Line => ({ description: "", detail: "", quantity: 1, rate: 0 });
export const dateText = (date: string) =>
  date
    ? new Date(date + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
export const money = (n: number, currency = "USD", cents = false) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 2,
  }).format(n);
export function dayDiff(date: string, from = financeDate) {
  return Math.round((Date.parse(date + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86400000);
}
export function dueDate(invoice: Pick<Invoice, "issue" | "terms">) {
  const value = new Date((invoice.issue || financeDate) + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + invoice.terms);
  return value.toISOString().slice(0, 10);
}
function cents(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
export function totals(i: Invoice) {
  const subtotal = cents(i.lines.reduce((n, line) => n + cents(line.quantity * line.rate), 0));
  const discount = i.showDiscount ? cents((subtotal * Math.min(100, Math.max(0, i.discount))) / 100) : 0;
  const tax = i.showTax ? cents(((subtotal - discount) * Math.max(0, i.tax)) / 100) : 0;
  return { subtotal, discount, tax, total: cents(subtotal - discount + tax) };
}
function defaults(customer: string, contract: string): Invoice {
  const c = customerById.get(customer);
  return {
    id: "",
    number: "",
    status: "Unsaved draft",
    customer,
    contract,
    title: "Invoice",
    issue: financeDate,
    terms: 30,
    lines: [emptyLine()],
    from: "Locally inc.",
    fromEmail: "billing@locally.com",
    fromAddress: "548 Market Street\nSan Francisco, CA 94104\nUnited States",
    fromTax: "",
    bill: c?.name || "",
    billEmail: c?.email || "",
    billAddress: c?.address || "",
    billTax: "",
    payment: "Bank: First Republic · Account 0042 1188 · Routing 321081669\nReference: " + contract,
    notes: "",
    currency: "USD",
    layout: "Classic",
    accent: "Ink",
    font: "Sans",
    spacing: "Roomy",
    logo: true,
    lineDetails: true,
    showDiscount: false,
    showTax: false,
    showNotes: true,
    showPayment: true,
    discount: 0,
    tax: 0,
    paid: "",
    method: "",
    activity: [],
  };
}
export const sampleInvoices: Invoice[] = data.invoices.map((src) => ({
  ...defaults(src.customer, src.contract),
  id: src.id,
  number: src.id,
  status: src.status as InvoiceStatus,
  title: src.title,
  issue: src.issue,
  terms: src.terms,
  lines: [{ description: src.desc, detail: src.detail, quantity: src.qty, rate: src.rate }],
  paid: src.paid,
  method: src.method,
}));
export function allInvoices(state: FinanceState) {
  return [
    ...Object.values(state.records)
      .filter((i) => !sampleInvoices.some((s) => s.id === i.id))
      .toReversed(),
    ...sampleInvoices.map((i) => state.records[i.id] || i),
  ].filter((i) => !state.deleted.includes(i.id));
}
export function nextNumber(state: FinanceState) {
  return (
    "INV-" +
    String(
      Math.max(
        200,
        state.sequence,
        ...Object.keys(state.records).map((k) => Number(k.match(/^INV-(\d+)$/)?.[1] || 0)),
      ) + 1,
    ).padStart(5, "0")
  );
}
export const templateNames = [
  "Contract billing",
  "Services & hours",
  "One-off charge",
  "Blank invoice",
] as const;
export type InvoiceTemplate = (typeof templateNames)[number];
export function newInvoice(
  id: string,
  customer: string,
  contract: string,
  template: InvoiceTemplate,
): Invoice {
  const record = contractById.get(contract),
    same = sampleInvoices.find((i) => i.contract === contract),
    frequency = record?.frequency || "monthly";
  const invoice = {
    ...defaults(customer, contract),
    id,
    number: id,
    title: same?.title || "Invoice",
    lines: same?.lines.map((x) => ({ ...x })) || [
      {
        description: record?.name || "Subscription",
        detail: record?.name || "",
        quantity: 1,
        rate: Math.round(
          (record?.annual || 0) / (frequency === "quarterly" ? 4 : frequency === "monthly" ? 12 : 1),
        ),
      },
    ],
  };
  if (template === "Services & hours")
    return {
      ...invoice,
      title: "Professional services",
      layout: "Split",
      showTax: true,
      tax: 10,
      notes: "Thank you for working with us.",
      lines: [
        {
          description: "Implementation",
          detail: "Workspace setup and data import",
          quantity: 20,
          rate: 120,
        },
        { description: "Training", detail: "Two sessions for the team", quantity: 6, rate: 120 },
      ],
    };
  if (template === "One-off charge")
    return {
      ...invoice,
      title: "One-off charge",
      layout: "Ledger",
      terms: 14,
      lines: [{ description: "Onboarding & setup", detail: "One-time fee", quantity: 1, rate: 1500 }],
    };
  if (template === "Blank invoice")
    return { ...invoice, title: "", showTax: true, lines: [emptyLine()] };
  return invoice;
}
export function dueLabel(invoice: Invoice) {
  const due = dueDate(invoice),
    days = dayDiff(due);
  if (invoice.status === "Overdue") return Math.abs(days) + " days late";
  if (invoice.status === "Sent" && days >= 0 && days < 8)
    return days === 0 ? "Today" : "In " + days + " days";
  return dateText(due);
}
export function exportInvoicePdf(invoice: Invoice) {
  const title = document.title;
  document.title = invoice.number;
  window.addEventListener(
    "afterprint",
    () => {
      document.title = title;
    },
    { once: true },
  );
  window.print();
}
