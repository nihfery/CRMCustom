"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { billingLabel, money, pretty, totals, type Sale, type SaleLine } from "./sales-model";

const services: SaleLine[] = [
  {
    description: "Onboarding and setup",
    detail: "Workspace setup, data import and two training sessions",
    quantity: 1,
    price: 2500,
  },
  {
    description: "Priority support",
    detail: "Replies within 4 business hours, for the term",
    quantity: 1,
    price: 1800,
  },
  {
    description: "Custom integration",
    detail: "One integration with your internal systems",
    quantity: 1,
    price: 4500,
  },
];
export function SalesQuotePaper({
  record,
  edit = false,
  change,
}: {
  record: Sale;
  edit?: boolean;
  change?: (patch: Partial<Sale>) => void;
}) {
  const [adding, showAdd] = useState(false);
  const flags = record.document,
    calc = totals(record.items, record.discount, record.tax);
  const visible = (key: string) => flags[key] !== "false";
  const set = (patch: Partial<Sale>) => change?.(patch);
  function lines(next: SaleLine[]) {
    set({
      items: next,
      total: totals(next, record.discount, record.tax).total,
      annual: (next[0]?.quantity ?? 0) * (next[0]?.price ?? 0),
      seats: next[0]?.quantity ?? 0,
    });
  }
  function editLine(i: number, patch: Partial<SaleLine>) {
    lines(record.items.map((r, index) => (index === i ? { ...r, ...patch } : r)));
  }
  const textField = (label: string, value: string, onChange: (s: string) => void, multi = false) => (
    <textarea
      rows={multi ? 3 : 1}
      aria-label={label}
      readOnly={!edit}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
  return (
    <article
      className="ac-sale-paper"
      data-layout={flags.Layout || "Classic"}
      data-font={flags.Typeface || "Sans"}
      data-spacing={flags.Spacing || "Roomy"}
      style={{ "--sales-ink": flags.Accent || "#242424" } as React.CSSProperties}
    >
      <header>
        <div>
          <h2>Quote</h2>
          {textField("Quote title", record.title, (title) => set({ title }))}
        </div>
        {visible("Logo") && (
          <span>
            Locally inc.
            <i />
          </span>
        )}
      </header>
      <div className="ac-sale-paper-head">
        <div>
          <small>Prepared for</small>
          <strong>{record.company}</strong>
          <span>
            {record.contact}
            {record.role && " · " + record.role}
          </span>
          <span>{record.email}</span>
        </div>
        <dl>
          <dt>Quote no.</dt>
          <dd>{record.id}</dd>
          <dt>Issued</dt>
          <dd>{pretty(record.created)}</dd>
          <dt>Valid until</dt>
          <dd>
            {edit ? (
              <input
                aria-label="Valid until"
                type="date"
                value={record.valid}
                onChange={(e) => set({ valid: e.target.value })}
              />
            ) : (
              pretty(record.valid)
            )}
          </dd>
          <dt>Billing</dt>
          <dd>{billingLabel(record.billing)}</dd>
        </dl>
      </div>
      <p className="ac-sale-paper-value">
        {money(calc.total, true)} USD, valid until {pretty(record.valid)}
      </p>
      <div className="ac-sale-paper-lines">
        <div className="head">
          <span>Description</span>
          <span>Qty</span>
          <span>Price</span>
          <span>Amount</span>
        </div>
        {record.items.map((line, i) => (
          <div className="ac-sale-paper-line" key={i}>
            <div>
              {textField("Line " + (i + 1) + " description", line.description, (description) =>
                editLine(i, { description }),
              )}
              {visible("Line details") &&
                textField("Line " + (i + 1) + " detail", line.detail, (detail) =>
                  editLine(i, { detail }),
                )}
            </div>
            {edit ? (
              <>
                <input
                  aria-label={"Line " + (i + 1) + " quantity"}
                  type="number"
                  min="0"
                  value={line.quantity}
                  onChange={(e) => editLine(i, { quantity: Math.max(0, Number(e.target.value)) })}
                />
                <input
                  aria-label={"Line " + (i + 1) + " price"}
                  type="number"
                  min="0"
                  value={line.price}
                  onChange={(e) => editLine(i, { price: Math.max(0, Number(e.target.value)) })}
                />
              </>
            ) : (
              <>
                <span>{line.quantity}</span>
                <span>{money(line.price, true)}</span>
              </>
            )}
            <span>{money(line.price * line.quantity, true)}</span>
            {edit && (
              <button
                className="remove"
                aria-label={"Remove line " + (i + 1)}
                onClick={() => lines(record.items.filter((_, j) => j !== i))}
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
        {edit && (
          <div className="ac-sale-lines-add">
            <button onClick={() => showAdd(!adding)}>
              <Plus size={13} /> Add line
            </button>
            {adding && (
              <div role="menu" aria-label="Add line">
                {[
                  ...services.filter((s) => !record.items.some((i) => i.description === s.description)),
                  { description: "", detail: "", quantity: 1, price: 0 },
                ].map((s, i) => (
                  <button
                    role="menuitem"
                    key={i}
                    onClick={() => {
                      lines([...record.items, { ...s }]);
                      showAdd(false);
                    }}
                  >
                    {s.description || "Blank line"}
                    {s.detail && (
                      <small>
                        {s.detail} · {money(s.price, true)}
                      </small>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="ac-sale-paper-totals">
        <div>
          <span>Subtotal</span>
          <strong>{money(calc.sub, true)}</strong>
        </div>
        {visible("Discount") && (edit || record.discount > 0) && (
          <div>
            <span>
              Discount{" "}
              {edit ? (
                <input
                  aria-label="Discount percent"
                  type="number"
                  min="0"
                  max="100"
                  value={record.discount}
                  onChange={(e) => {
                    const discount = Math.max(0, Math.min(100, Number(e.target.value)));
                    set({ discount, total: totals(record.items, discount, record.tax).total });
                  }}
                />
              ) : (
                record.discount
              )}
              %
            </span>
            <strong>−{money(calc.off, true)}</strong>
          </div>
        )}
        {visible("Tax") && (edit || record.tax > 0) && (
          <div>
            <span>
              Tax{" "}
              {edit ? (
                <input
                  aria-label="Tax percent"
                  type="number"
                  min="0"
                  max="100"
                  value={record.tax}
                  onChange={(e) => {
                    const tax = Math.max(0, Math.min(100, Number(e.target.value)));
                    set({ tax, total: totals(record.items, record.discount, tax).total });
                  }}
                />
              ) : (
                record.tax
              )}
              %
            </span>
            <strong>{money(calc.added, true)}</strong>
          </div>
        )}
        <div className="total">
          <b>Total</b>
          <b>{money(calc.total, true)}</b>
        </div>
      </div>
      {visible("Terms") && (
        <section className="ac-sales-terms">
          <strong>Terms</strong>
          {textField("Terms", record.terms, (terms) => set({ terms }), true)}
        </section>
      )}
      <footer>
        <div>
          <small>Accepted by</small>
          {record.document.drawing ? (
            <svg className="ac-signed-mark" viewBox="0 0 400 110" aria-label="Customer signature">
              {record.document.drawing.split("|").map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              ))}
            </svg>
          ) : (
            <p className={record.signature ? "ac-signed-name" : ""}>
              {record.signature || "Signature, name and title"}
            </p>
          )}
          {record.signedAt && (
            <small>
              {record.document.signedName || record.contact} · {record.signedTitle || record.role}
              <br />
              Signed {pretty(record.signedAt)}
            </small>
          )}
        </div>
        <div>
          <small>For Locally inc.</small>
          <p>{record.owner}</p>
        </div>
      </footer>
    </article>
  );
}
