import {
  customerById,
  dateText,
  dayDiff,
  dueDate,
  dueLabel,
  financeDate,
  money,
  totals,
  type Invoice,
} from "./FinanceModel";
import type { CollectionRows } from "./catalog-types";
import type { FinancePage, FinanceRow } from "./FinanceGrid";

export const financeColumns = {
  invoices: [
    "",
    "Row number",
    "Invoice",
    "Customer",
    "Status",
    "Amount",
    "Issued",
    "Due",
    "Contract",
    "Paid",
    "Method",
  ],
  transactions: [
    "Row number",
    "Transaction",
    "Date",
    "Customer",
    "Invoice",
    "Type",
    "Method",
    "Status",
    "Amount",
  ],
  balances: [
    "Row number",
    "Customer",
    "Outstanding",
    "Overdue",
    "Current",
    "1–30 days",
    "31–60 days",
    "61–90 days",
    "90+ days",
    "Most Late",
    "Owner",
  ],
};
export const origins = ["Billed from a contract", "Created in this workspace", "Upcoming"];
export const ageLabels = ["1–30 days late", "31–60 days late", "61–90 days late", "Over 90 days late"];
export const numeric = (s: string) => Number(s.replace(/[^\d.-]/g, "")) || 0;
const sum = (list: Invoice[]) => list.reduce((n, i) => n + totals(i).total, 0);
const amount = (n: number) => (n ? money(n) : "—");
export const lateDays = (i: Invoice) => Math.max(0, -dayDiff(dueDate(i)));
export function financeMetrics(all: Invoice[], page: FinancePage) {
  const overdue = all.filter((i) => i.status === "Overdue"),
    waiting = all.filter((i) => ["Sent", "Overdue"].includes(i.status));
  const collected = all.filter((i) => i.paid?.slice(0, 7) === financeDate.slice(0, 7));
  const incoming = all.filter(
    (i) => i.status === "Upcoming" && dayDiff(i.issue) >= 0 && dayDiff(i.issue) <= 30,
  );
  const over90 = overdue.filter((i) => lateDays(i) > 90),
    longest = overdue.reduce((n, i) => Math.max(n, lateDays(i)), 0);
  const aging = Array.from({ length: 4 }, (_, idx) =>
    sum(overdue.filter((i) => Math.min(3, Math.floor((lateDays(i) - 1) / 30)) === idx)),
  );
  const map: Record<string, string> = {
    "$186,250": money(sum(waiting)),
    "$81,120": money(sum(overdue)),
  };
  if (page === "invoices")
    Object.assign(map, {
      "33 invoices waiting for payment": waiting.length + " invoices waiting for payment",
      "17 invoices · oldest 118 days late":
        overdue.length + " invoices · oldest " + longest + " days late",
      "$14,540": money(sum(collected)),
      "$127,660": money(sum(incoming)),
      "22 invoices to go out": incoming.length + " invoices to go out",
    });
  if (page === "balances")
    Object.assign(map, {
      "21 customers owe you": new Set(waiting.map((i) => i.customer)).size + " customers owe you",
      "17 invoices past due": overdue.length + " invoices past due",
      "44%": Math.round((sum(overdue) / Math.max(1, sum(waiting))) * 100) + "%",
      "$12,640": money(sum(over90)),
      "4 invoices": over90.length + " invoices",
      "$105,130": money(sum(waiting) - sum(overdue)),
      "$12,850": money(aging[0]),
      "$50,080": money(aging[1]),
      "$5,550": money(aging[2]),
    });
  return map;
}
export function invoiceRows(
  all: Invoice[],
  originalRows: CollectionRows,
  changed: Record<string, Invoice>,
): FinanceRow[] {
  return all.map((i, index) => {
    const stable = originalRows[i.id],
      customer = customerById.get(i.customer);
    const cells =
      stable && !changed[i.id]
        ? [...stable]
        : [
            "",
            String(index + 1),
            i.status === "Upcoming" ? "Next invoice" : i.number,
            i.bill || customer?.name || "",
            i.status,
            money(totals(i).total, i.currency),
            dateText(i.issue),
            dueLabel(i),
            i.contract,
            dateText(i.paid),
            i.method || "—",
          ];
    return { id: i.id, cells, mesh: customer?.mesh, status: i.status };
  });
}
export function balanceRows(all: Invoice[]): FinanceRow[] {
  const byCompany = new Map<string, Invoice[]>();
  for (const i of all)
    if (i.status === "Sent" || i.status === "Overdue")
      byCompany.set(i.customer, [...(byCompany.get(i.customer) || []), i]);
  return [...byCompany.entries()]
    .map(([id, list]) => {
      const c = customerById.get(id),
        overdue = list.filter((i) => i.status === "Overdue"),
        buckets = [0, 0, 0, 0],
        highest = overdue.reduce((n, i) => Math.max(n, lateDays(i)), 0);
      for (const i of overdue) {
        const bucket = Math.max(0, Math.min(3, Math.floor((lateDays(i) - 1) / 30)));
        buckets[bucket] += totals(i).total;
      }
      return {
        id,
        mesh: c?.mesh,
        cells: [
          "",
          c?.name || list[0].bill,
          amount(sum(list)),
          amount(sum(overdue)),
          amount(sum(list) - sum(overdue)),
          ...buckets.map(amount),
          highest ? highest + " days" : "Not due",
          c?.owner || "Jane Moore",
        ],
      };
    })
    .sort((a, b) => numeric(b.cells[2]) - numeric(a.cells[2]))
    .map((row, n) => ({ ...row, cells: [String(n + 1), ...row.cells.slice(1)] }));
}
export function sortFinanceRows(rows: FinanceRow[], sort: { n: number; up: boolean } | null) {
  if (!sort) return rows;
  const value = (s: string) =>
    s === "—"
      ? ""
      : /^[-$€£\d]/.test(s)
        ? numeric(s)
        : /^[A-Z][a-z]{2} \d{1,2},/.test(s)
          ? Date.parse(s)
          : s;
  return [...rows].sort((a, b) => {
    const x = value(a.cells[sort.n] || ""),
      y = value(b.cells[sort.n] || "");
    return (
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), undefined, { numeric: true })) * (sort.up ? 1 : -1)
    );
  });
}
