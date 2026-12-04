"use client";

import Link from "next/link";
import {
  allInvoices,
  dateText,
  dueDate,
  financeDate,
  money,
  totals,
  type FinanceState,
  type Invoice,
} from "./FinanceModel";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { partsWith } from "./CustomerTable";
import { partText, type WorkspaceView } from "./catalog-types";

export function CustomerBilling({
  id,
  finance,
  reference,
}: {
  id: string;
  finance: FinanceState;
  reference?: WorkspaceView;
}) {
  const invoices = allInvoices(finance)
    .filter((i) => i.customer === id && i.status !== "Upcoming")
    .sort((a, b) => b.issue.localeCompare(a.issue) || b.id.localeCompare(a.id));
  const unpaid = invoices.filter((i) =>
    ["Sent", "Overdue", "Viewed", "Unpaid"].includes(i.status),
  );
  const overdue = unpaid.filter(
    (i) => i.status === "Overdue" || dueDate(i) < financeDate,
  );
  const sourceTransactions =
    reference &&
    partsWith(
      reference,
      (n) =>
        reference.elements[n[0]].className === "flex flex-col gap-3" &&
        /^\d+ transactions?\b/i.test(partText(n)),
    )[0];
  const total = (rows: Invoice[]) => {
    const balances = new Map<string, number>();
    for (const i of rows)
      balances.set(
        i.currency,
        (balances.get(i.currency) || 0) + totals(i).total,
      );
    return (
      [...balances].map(([code, amount]) => money(amount, code)).join(" · ") ||
      "$0"
    );
  };
  return (
    <div className="ac-profile-billing">
      <div className="ac-profile-balance">
        {[
          [
            "Balance",
            total(unpaid),
            unpaid.length +
              " unpaid invoice" +
              (unpaid.length === 1 ? "" : "s"),
          ],
          [
            "Overdue",
            total(overdue),
            overdue.length ? overdue.length + " late" : "Nothing late",
          ],
          [
            "Collected to Date",
            total(invoices.filter((i) => i.status === "Paid")),
            "Payments minus refunds",
          ],
        ].map(([title, value, detail]) => (
          <div key={title}>
            <span>{title}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <header>
        <h3>
          {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}
        </h3>
        <Link href={"/invoices?customer=" + id}>Open in Invoices ↗</Link>
      </header>
      <div className="ac-profile-bills">
        <table>
          <thead>
            <tr>
              {["Invoice", "Contract", "Issued", "Due", "Amount", "Status"].map(
                (c) => (
                  <th key={c}>{c}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td>
                  <Link href={"/invoices?open=" + i.id}>
                    {i.number || i.id}
                  </Link>
                </td>
                <td>
                  {i.contract ? (
                    <Link href={"/contracts/" + i.contract}>{i.contract}</Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{dateText(i.issue)}</td>
                <td>{dateText(dueDate(i))}</td>
                <td>{money(totals(i).total, i.currency)}</td>
                <td>{i.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {reference && sourceTransactions && (
        <WorkspaceBlocks view={reference} parts={[sourceTransactions]} />
      )}
    </div>
  );
}
