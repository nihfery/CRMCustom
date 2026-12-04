"use client";

import { useSyncExternalStore } from "react";
import {
  allInvoices,
  financeInitial,
  money,
  readFinance,
  subscribeFinance,
  totals,
  type Invoice,
} from "./FinanceModel";
import { useSales } from "./sales-model";
import type { ViewElement, ViewPart, WorkspaceView } from "./catalog-types";

function invoiceAmount(rows: Invoice[]) {
  const sums = new Map<string, number>();
  for (const invoice of rows)
    sums.set(
      invoice.currency,
      (sums.get(invoice.currency) || 0) + totals(invoice).total,
    );
  return (
    [...sums].map(([currency, value]) => money(value, currency)).join(" · ") ||
    "$0"
  );
}
export function useMetricValues(customerId?: string) {
  const finance = useSyncExternalStore(
    subscribeFinance,
    readFinance,
    () => financeInitial,
  );
  const { all, updates } = useSales();
  const invoices = allInvoices(finance).filter(
    (i) =>
      (!customerId || i.customer === customerId) &&
      !["Draft", "Unsaved draft", "Upcoming"].includes(i.status),
  );
  const owed = invoices.filter((i) => ["Overdue", "Sent"].includes(i.status));
  const late = owed.filter((i) => i.status === "Overdue");
  const contracts = Object.values(all).filter(
    (s) =>
      s?.family === "contracts" && (!customerId || s.customerId === customerId),
  );
  const live = contracts.filter(
    (s) => s && ["Active", "Expiring"].includes(s.status),
  );
  return {
    invoices: invoices.length,
    invoiced: invoiceAmount(invoices),
    owed: invoiceAmount(owed),
    overdue: invoiceAmount(late),
    late: late.length,
    unpaid: owed.length,
    annual: money(live.reduce((s, c) => s + (c?.annual || 0), 0)),
    contracts: contracts.length,
    live: live.length,
    clients: new Set(live.map((c) => c?.customerId || c?.company)).size,
    billingChanged:
      !!Object.keys(finance.records).length || !!finance.deleted.length,
    salesChanged: !!Object.keys(updates).length,
  };
}
type Metrics = ReturnType<typeof useMetricValues>;
export function metricCard(
  root: ViewElement,
  view: WorkspaceView,
  key: string,
  metrics: Metrics,
): ViewElement {
  const {
    owed,
    overdue,
    annual,
    invoiced,
    live,
    clients,
    contracts,
    invoices,
    unpaid,
    late,
  } = metrics;
  const sales =
    metrics.salesChanged &&
    ["arr", "customers", "c-annual-value", "c-contracts"].includes(key);
  const billing =
    metrics.billingChanged &&
    ["owed", "overdue-total", "c-invoiced", "c-outstanding"].includes(key);
  if (!sales && !billing) return root;
  const value: Record<string, string> = {
    arr: annual,
    customers: String(clients),
    "c-annual-value": annual,
    "c-contracts": String(contracts),
    owed,
    "overdue-total": overdue,
    "c-invoiced": invoiced,
    "c-outstanding": owed,
  };
  function walk(node: ViewPart): ViewPart {
    if (typeof node === "string") {
      if (key === "arr" && /\d+ live contracts?/.test(node))
        return live + " live contract" + (live === 1 ? "" : "s");
      if (key.startsWith("c-") && /^\d+ live$/.test(node))
        return live + " live";
      if (key === "overdue-total" && /invoices? past due/.test(node))
        return late + " invoices past due";
      if (key === "c-invoiced" && node.startsWith("Total of the "))
        return node.replace(
          /the \d+ invoices? issued/,
          "the " +
            invoices +
            " invoice" +
            (invoices === 1 ? "" : "s") +
            " issued",
        );
      if (
        (key === "c-invoiced" || key === "c-outstanding") &&
        /overdue|^all paid$|^nothing late$|^up to date$/i.test(node)
      )
        return late
          ? overdue + " overdue"
          : unpaid
            ? "None overdue"
            : "All paid";
      return node;
    }
    const cls = view.elements[node[0]].className || "";
    if (cls.includes("text-heading")) return [node[0], value[key]];
    if (key === "owed" && cls.includes("text-red-")) return [node[0], overdue];
    return [node[0], ...(node.slice(1) as ViewPart[]).map(walk)];
  }
  return walk(root) as ViewElement;
}
export function customerSummary(
  node: ViewPart,
  customerCount: number,
  m: Metrics,
): ViewPart {
  if (typeof node !== "string")
    return [
      node[0],
      ...(node.slice(1) as ViewPart[]).map((p) =>
        customerSummary(p, customerCount, m),
      ),
    ];
  if (node === "50") return String(customerCount);
  if (m.billingChanged && node === "$186,250") return m.owed;
  if (m.billingChanged && node === "$81,120 overdue")
    return m.overdue + " overdue";
  if (m.salesChanged && node === "$3,215,520") return m.annual;
  if (m.salesChanged && node === "51 live contracts")
    return m.live + " live contracts";
  if (m.salesChanged && node === "51 with a live contract")
    return m.clients + " with a live contract";
  return node;
}
