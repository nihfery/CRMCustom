"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  accents,
  dateText,
  dueDate,
  emptyLine,
  money,
  termChoices,
  totals,
  type Invoice,
  type Line,
} from "./FinanceModel";
import type { CSSProperties } from "react";

type Props = { invoice: Invoice; editable: boolean; patch: (changes: Partial<Invoice>) => void };
export function InvoicePaper({ invoice: i, editable, patch }: Props) {
  const sum = totals(i);
  const text = (
    field:
      | "number"
      | "title"
      | "from"
      | "fromEmail"
      | "fromAddress"
      | "fromTax"
      | "bill"
      | "billEmail"
      | "billAddress"
      | "billTax"
      | "payment"
      | "notes",
    label: string,
    placeholder: string,
  ) => (
    <textarea
      aria-label={label}
      readOnly={!editable}
      tabIndex={editable ? 0 : -1}
      placeholder={placeholder}
      value={i[field]}
      rows={Math.max(1, i[field].split("\n").length)}
      onChange={(e) => patch({ [field]: e.target.value })}
    />
  );
  const linePatch = (id: number, changes: Partial<Line>) =>
    patch({ lines: i.lines.map((line, n) => (n === id ? { ...line, ...changes } : line)) });
  function party(bill: boolean) {
    return (
      <section>
        <small>{bill ? "Bill to" : "From"}</small>
        {text(bill ? "bill" : "from", bill ? "Bill to name" : "From name", "Company name")}
        {text(bill ? "billEmail" : "fromEmail", bill ? "Bill to email" : "From email", "Email")}
        {text(
          bill ? "billAddress" : "fromAddress",
          bill ? "Bill to address" : "From address",
          "Address",
        )}
        {(editable || (bill ? i.billTax : i.fromTax)) &&
          text(
            bill ? "billTax" : "fromTax",
            bill ? "Bill to tax ID" : "From tax ID",
            "Tax ID (optional)",
          )}
      </section>
    );
  }
  return (
    <article
      aria-label={"Invoice " + i.number}
      className="ac-fi-paper"
      data-layout={i.layout}
      data-font={i.font}
      data-spacing={i.spacing}
      style={{ "--invoice-ink": accents[i.accent] } as CSSProperties}
    >
      <header>
        <div>
          <h1>Invoice</h1>
          {text("title", "Invoice title", "What it's for")}
        </div>
        {i.logo && <span className="ac-fi-company-logo" aria-hidden="true" />}
      </header>
      <section className="ac-fi-paper-dates">
        <label>
          <small>Invoice no.</small>
          {text("number", "Invoice number", "Invoice number")}
        </label>
        <label>
          <small>Issued</small>
          {editable ? (
            <input
              aria-label="Issue date"
              type="date"
              value={i.issue}
              onChange={(e) => {
                if (e.target.value) patch({ issue: e.target.value });
              }}
            />
          ) : (
            <span>{dateText(i.issue)}</span>
          )}
        </label>
        <label>
          <small>Due</small>
          {editable ? (
            <select
              aria-label="Due in"
              value={i.terms}
              onChange={(e) => patch({ terms: Number(e.target.value) })}
            >
              {[...new Set([...termChoices, i.terms])].map((n) => (
                <option key={n} value={n}>
                  {n} days · {dateText(dueDate({ ...i, terms: n }))}
                </option>
              ))}
            </select>
          ) : (
            <span>{dateText(dueDate(i))}</span>
          )}
        </label>
      </section>
      <div className="ac-fi-parties">
        {party(false)}
        {party(true)}
      </div>
      <h2 className="ac-fi-due-heading">
        {money(sum.total, i.currency, true)} {i.currency} due {dateText(dueDate(i))}
      </h2>
      <section className="ac-fi-lines">
        <div className="ac-fi-row ac-fi-line-labels">
          <span>Description</span>
          <span>Qty</span>
          <span>Rate</span>
          <span>Amount</span>
        </div>
        {i.lines.map((line, index) => (
          <div className="ac-fi-row" key={index}>
            <div>
              <textarea
                aria-label={`Line ${index + 1} description`}
                placeholder="Item or service"
                readOnly={!editable}
                rows={1}
                value={line.description}
                onChange={(e) => linePatch(index, { description: e.target.value })}
              />
              {i.lineDetails && (
                <textarea
                  aria-label={`Line ${index + 1} detail`}
                  placeholder="Add a detail"
                  value={line.detail}
                  readOnly={!editable}
                  rows={1}
                  onChange={(e) => linePatch(index, { detail: e.target.value })}
                />
              )}
            </div>
            <input
              aria-label={`Line ${index + 1} quantity`}
              type="number"
              min="0"
              step="any"
              value={line.quantity || ""}
              readOnly={!editable}
              onChange={(e) => linePatch(index, { quantity: Math.max(0, Number(e.target.value) || 0) })}
            />
            <input
              aria-label={`Line ${index + 1} rate`}
              type="number"
              min="0"
              step="any"
              placeholder="0"
              value={line.rate || ""}
              readOnly={!editable}
              onChange={(e) => linePatch(index, { rate: Math.max(0, Number(e.target.value) || 0) })}
            />
            <span>{money(line.quantity * line.rate, i.currency, true)}</span>
            {editable && (
              <button
                type="button"
                className="ac-fi-remove-line"
                aria-label={`Remove line ${index + 1}`}
                onClick={() =>
                  patch({
                    lines: i.lines.length > 1 ? i.lines.filter((_, n) => n !== index) : [emptyLine()],
                  })
                }
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
        {editable && (
          <button
            type="button"
            className="ac-fi-add-line"
            onClick={() => patch({ lines: [...i.lines, emptyLine()] })}
          >
            <Plus size={14} />
            Add line
          </button>
        )}
      </section>
      <section className="ac-fi-amounts">
        <div>
          <span>Subtotal</span>
          {money(sum.subtotal, i.currency, true)}
        </div>
        {i.showDiscount && (
          <div>
            <label>
              Discount{" "}
              <input
                aria-label="Discount percent"
                type="number"
                min="0"
                max="100"
                value={i.discount || ""}
                placeholder="0"
                readOnly={!editable}
                onChange={(e) => patch({ discount: Number(e.target.value) })}
              />
              %
            </label>
            −{money(sum.discount, i.currency, true)}
          </div>
        )}
        {i.showTax && (
          <div>
            <label>
              Tax{" "}
              <input
                aria-label="Tax percent"
                type="number"
                min="0"
                value={i.tax || ""}
                placeholder="0"
                readOnly={!editable}
                onChange={(e) => patch({ tax: Number(e.target.value) })}
              />
              %
            </label>
            {money(sum.tax, i.currency, true)}
          </div>
        )}
        <div>
          <strong>Total</strong>
          <b>{money(sum.total, i.currency, true)}</b>
        </div>
      </section>
      <footer>
        {i.showPayment && (
          <label>
            <small>Payment details</small>
            {text("payment", "Payment details", "Bank, IBAN, reference")}
          </label>
        )}
        {i.showNotes && (editable || i.notes) && (
          <label>
            <small>Notes</small>
            {text("notes", "Notes", "A thank you, terms, anything else")}
          </label>
        )}
      </footer>
    </article>
  );
}
