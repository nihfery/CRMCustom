import raw from "./sales-samples.json";
import tokens from "./sales-tokens.json";
import { useLocalRecord } from "./DiscoveryShared";
import { readLocalRecords } from "./catalog-types";

export type SalesFamily = "leads" | "quotes" | "contracts";
export type SaleLine = { description: string; detail: string; quantity: number; price: number };
export type SalePerson = { id: string; name: string; role: string; email: string };
export type SaleCompany = {
  id: string;
  name: string;
  site: string;
  location: string;
  employees: string;
  contacts: SalePerson[];
};
export type SaleEvent = { text: string; when: string; owner: string };
export type Sale = {
  family: SalesFamily;
  id: string;
  company: string;
  customerId: string;
  leadId: string;
  quoteId: string;
  contractId: string;
  title: string;
  status: string;
  owner: string;
  plan: string;
  seats: number;
  annual: number;
  contact: string;
  email: string;
  role: string;
  created: string;
  nextStep: string;
  expected: string;
  source: string;
  billing: string;
  term: number;
  autoRenew: boolean;
  items: SaleLine[];
  terms: string;
  tax: number;
  discount: number;
  valid: string;
  start: string;
  end: string;
  total: number;
  events: SaleEvent[];
  document: Record<string, string>;
  website?: string;
  location?: string;
  employees?: string;
  token?: string;
  note?: string;
  reason?: string;
  signature?: string;
  signedTitle?: string;
  signedAt?: string;
  due?: string;
  taskId?: string;
  origin?: string;
};
export const salesSeed = raw.records as Record<string, Sale>;
export const salesFiles = raw.files as Record<string, string>;
export const saleCompanies: SaleCompany[] = raw.companies;
export const tokenForQuote = tokens as Record<string, string>;
export const quoteForToken = Object.fromEntries(
  Object.entries(tokenForQuote).map(([id, token]) => [token, id]),
);
export const planPrices: Record<string, number> = {
  Starter: 240,
  Growth: 360,
  Scale: 480,
  Enterprise: 600,
};
export const salesTeam = ["Jane Moore", "Veronica Han", "John Harry", "Lily Sinh Katty"];
export const leadStages = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
export const stagePercent: Record<string, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};
export const salesDate = (n = new Date()) =>
  `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
export function dayOffset(n: number, date?: string) {
  const d = date ? new Date(date + "T12:00:00") : new Date();
  d.setDate(d.getDate() + n);
  return salesDate(d);
}
export function endDate(start: string, months: number) {
  const d = new Date(start + "T12:00:00");
  if (isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + months);
  return salesDate(d);
}
export const pretty = (value: string) =>
  value
    ? new Date(value + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
export const money = (n: number, decimals = false) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(Number.isFinite(n) ? n : 0);
export const billingLabel = (s: string) =>
  s === "Monthly" ? "Billed monthly" : s === "Quarterly" ? "Billed quarterly" : "Billed yearly";
export function totals(items: SaleLine[], discount = 0, tax = 0) {
  const sub = items.reduce((v, l) => v + l.quantity * l.price, 0),
    off = (sub * discount) / 100,
    added = ((sub - off) * tax) / 100;
  return { sub, off, added, total: Math.round((sub - off + added) * 100) / 100 };
}
export function emptySale(family: SalesFamily, id: string): Sale {
  return {
    family,
    id,
    company: "",
    title: "",
    customerId: "",
    leadId: "",
    quoteId: "",
    contractId: "",
    status: family === "leads" ? "New" : "Draft",
    owner: salesTeam[0],
    plan: "Growth",
    seats: 25,
    annual: 9000,
    contact: "",
    email: "",
    role: "",
    created: salesDate(),
    nextStep: "",
    expected: dayOffset(7),
    source: "Website form",
    billing: family === "contracts" ? "Quarterly" : "Annual",
    term: 12,
    autoRenew: true,
    items: [],
    terms: salesSeed["QT-1066"].terms,
    tax: 0,
    discount: 0,
    valid: dayOffset(30),
    start: "2026-11-01",
    end: "2027-11-01",
    total: 9000,
    events: [],
    document: {},
  };
}
export function nextSaleId(family: SalesFamily, all: Record<string, Sale | null>) {
  const pre = family === "leads" ? "LD" : family === "quotes" ? "QT" : "CT";
  return (
    pre +
    "-" +
    (Math.max(
      1000,
      ...Object.keys(all)
        .filter((v) => v.startsWith(pre + "-"))
        .map((id) => Number(id.match(/\d+/)?.[0]) || 0),
    ) +
      1)
  );
}
export function latestSales(): Record<string, Sale | null> {
  try {
    return { ...salesSeed, ...JSON.parse(localStorage.getItem("accordee.sales.v1") || "{}") };
  } catch {
    return salesSeed;
  }
}
export function addEvent(row: Sale, text: string, patch: Partial<Sale> = {}): Sale {
  return { ...row, ...patch, events: [{ text, when: salesDate(), owner: row.owner }, ...row.events] };
}
export function useSales() {
  const [updates, put] = useLocalRecord<Sale | null>("accordee.sales.v1");
  const all: Record<string, Sale | null> = { ...salesSeed, ...updates };
  const save = (s: Sale) => put(s.id, s);
  return { all, updates, save, remove: (id: string) => put(id, null) };
}
export function publicToken(s: Sale) {
  return s.token || tokenForQuote[s.id] || "local-" + s.id.toLowerCase();
}
export function customerOptions(extra: Sale[] = []): SaleCompany[] {
  const local = typeof window === "undefined" ? [] : readLocalRecords("/customers");
  const result = saleCompanies.map((c) => ({ ...c, contacts: [...c.contacts] }));
  for (const c of local)
    if (!result.some((v) => v.id === c.id || v.name === c.title))
      result.push({
        id: c.id,
        name: c.title,
        site: c.fields.Website || "",
        location: c.fields.Location || "",
        employees: c.fields.Employees || "",
        contacts: [],
      });
  for (const s of extra)
    if (s.customerId && !result.some((c) => c.id === s.customerId))
      result.push({
        id: s.customerId,
        name: s.company,
        site: s.website || "",
        location: s.location || "",
        employees: s.employees || "",
        contacts: s.contact ? [{ id: "", name: s.contact, role: s.role, email: s.email }] : [],
      });
  for (const r of typeof window === "undefined" ? [] : readLocalRecords("/network")) {
    const c = result.find((row) => row.id === r.fields["Customer ID"] || row.name === r.fields.Company);
    if (c && !c.contacts.some((p) => p.id === r.id || (p.email && p.email === r.fields.Email)))
      c.contacts.push({
        id: r.id,
        name: r.title,
        role: r.fields.Role || "",
        email: r.fields.Email || "",
      });
  }
  return result;
}
export function dealLine(
  plan: string,
  seats: number,
  price = planPrices[plan] ?? 0,
  term = 12,
): SaleLine {
  return {
    description: plan + " plan",
    detail: seats + " seats · " + term + " months",
    quantity: seats,
    price,
  };
}
