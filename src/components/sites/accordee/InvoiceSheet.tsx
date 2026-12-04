"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Download,
  Ellipsis,
  Expand,
  Maximize,
  MessageCircle,
  Minus,
  PanelRight,
  Plus,
  Receipt,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { ChatPopover } from "./ChatPopover";
import { CommAvatar } from "./CommunicationShared";
import {
  accents,
  contractById,
  currencies,
  customerById,
  dateText,
  dayDiff,
  dueDate,
  money,
  termChoices,
  totals,
  type Invoice,
} from "./FinanceModel";
import { InvoicePaper } from "./InvoicePaper";

export type InvoiceAction = "save" | "send" | "again" | "share" | "copy" | "pdf" | "delete";
type Props = {
  invoice: Invoice;
  close: () => void;
  patch: (v: Partial<Invoice>) => void;
  action: (name: InvoiceAction) => void;
};
const toggles: ReadonlyArray<
  [
    keyof Pick<
      Invoice,
      "logo" | "lineDetails" | "showDiscount" | "showTax" | "showNotes" | "showPayment"
    >,
    string,
  ]
> = [
  ["logo", "Logo"],
  ["lineDetails", "Line details"],
  ["showDiscount", "Discount"],
  ["showTax", "Tax"],
  ["showNotes", "Notes"],
  ["showPayment", "Payment details"],
];
function Customize({ invoice: i, patch }: Pick<Props, "invoice" | "patch">) {
  const segments = (field: "layout" | "font" | "spacing", title: string, choices: string[]) => (
    <section>
      <h3>{title}</h3>
      <div className="ac-fi-segments">
        {choices.map((choice) => (
          <button
            type="button"
            key={choice}
            aria-pressed={i[field] === choice}
            onClick={() => patch({ [field]: choice })}
          >
            {choice}
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <div className="ac-fi-customize">
      {segments("layout", "Layout", ["Classic", "Split", "Ledger"])}
      <section>
        <h3>Accent</h3>
        <div className="ac-fi-colors">
          {Object.entries(accents).map(([name, color]) => (
            <button
              aria-label={name}
              aria-pressed={name === i.accent}
              key={name}
              onClick={() => patch({ accent: name })}
              style={{ background: color }}
            >
              {i.accent === name && <Check size={12} />}
            </button>
          ))}
        </div>
      </section>
      {segments("font", "Typeface", ["Sans", "Mono"])}
      {segments("spacing", "Spacing", ["Roomy", "Compact"])}
      <section className="ac-fi-toggles">
        <h3>Show</h3>
        {toggles.map(([field, name]) => (
          <label key={field}>
            <span>{name}</span>
            <button
              role="switch"
              type="button"
              aria-label={name}
              aria-checked={i[field]}
              onClick={() => patch({ [field]: !i[field] })}
            >
              <i />
            </button>
          </label>
        ))}
      </section>
      <section>
        <h3>Currency</h3>
        <label className="ac-fi-currency">
          <b>{i.currency}</b>
          <span>{currencies[i.currency]}</span>
          <ChevronDown size={13} />
          <select
            aria-label="Currency"
            value={i.currency}
            onChange={(e) => patch({ currency: e.target.value })}
          >
            {Object.entries(currencies).map(([code, name]) => (
              <option key={code} value={code}>
                {code} · {name}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>Payment terms</h3>
        <div className="ac-fi-terms">
          {termChoices.map((n) => (
            <button key={n} aria-pressed={i.terms === n} onClick={() => patch({ terms: n })}>
              Net {n}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
function Details({ invoice: i }: { invoice: Invoice }) {
  const customer = customerById.get(i.customer),
    contract = contractById.get(i.contract),
    due = dueDate(i);
  const lines = [
    ["Status", i.status],
    ["Invoice no.", i.number],
    ["Issued", dateText(i.issue)],
    ["Due", dateText(due) + " · Net " + i.terms],
    ...(i.status === "Overdue" ? [["Overdue", Math.abs(dayDiff(due)) + " days"]] : []),
    ...(i.paid
      ? [
          ["Paid", dateText(i.paid)],
          ["Method", i.method],
        ]
      : []),
  ];
  const activity = [
    ["Invoice issued", dateText(i.issue)],
    ["Sent to " + (i.billEmail || i.bill), dateText(i.issue)],
    ...i.activity.filter((a) => !a.startsWith("Invoice issued")).map((a) => [a, "Oct 27, 2026"]),
    i.status === "Paid"
      ? ["Payment received", dateText(i.paid)]
      : i.status === "Overdue"
        ? ["Overdue by " + Math.abs(dayDiff(due)) + " days", "Was due " + dateText(due)]
        : ["Waiting for payment", "Due " + dateText(due)],
  ];
  return (
    <div className="ac-fi-details">
      <section>
        <h3>Amount</h3>
        <strong>{money(totals(i).total, i.currency, true)}</strong>
        <span className="ac-fi-status" data-status={i.status}>
          {i.status}
        </span>
      </section>
      <section>
        <h3>Details</h3>
        <dl>
          {lines.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div>
            <dt>Billed to</dt>
            <dd>
              <Link href={"/customers/" + encodeURIComponent(i.customer) + "#billing"}>
                <CommAvatar value={customer?.mesh || "mesh-g1"} size={15} />
                {i.bill}
              </Link>
            </dd>
          </div>
          {customer?.contact && (
            <div>
              <dt>Contact</dt>
              <dd>{customer.contact}</dd>
            </div>
          )}
          <div>
            <dt>Email</dt>
            <dd>{i.billEmail}</dd>
          </div>
          <div>
            <dt>Contract</dt>
            <dd>
              <Link href={"/contracts/" + encodeURIComponent(i.contract)}>
                {i.contract}
                {contract && " · " + contract.name.split(" ")[0]}
              </Link>
            </dd>
          </div>
          <div>
            <dt>Currency</dt>
            <dd>{i.currency}</dd>
          </div>
        </dl>
      </section>
      <section>
        <h3>Activity</h3>
        <ol>
          {activity.map(([title, when], idx) => (
            <li key={idx}>
              {title}
              <small>{when}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
export function InvoiceSheet({ invoice: i, close, patch, action }: Props) {
  const editable = ["Draft", "Unsaved draft"].includes(i.status);
  const [panel, setPanel] = useState<boolean | null>(null),
    [menu, setMenu] = useState(""),
    [width, setWidth] = useState("Side drawer"),
    [drawerWidth, setDrawerWidth] = useState(1040),
    [scale, setScale] = useState(1),
    [available, setAvailable] = useState(660);
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    const measure = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    measure.observe(canvas.current);
    return () => measure.disconnect();
  }, [width]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !menu) close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close, menu]);
  const fit =
    available < 520 ? 0.5 : Math.max(0.5, Math.min(1, Math.floor((available - 128) / 76) / 10));
  const more = (name: string, which: InvoiceAction, icon: React.ReactNode) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setMenu("");
        action(which);
      }}
    >
      {icon}
      {name}
    </button>
  );
  if (width === "Minimize")
    return (
      <div className="ac-fi-minimized">
        <button onClick={() => setWidth("Side drawer")}>
          <Receipt size={14} />
          {i.number}
        </button>
        <button aria-label="Close" onClick={close}>
          <X size={14} />
        </button>
      </div>
    );
  return (
    <div
      className="ac-fi-sheet-layer"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <aside
        aria-label="New invoice"
        className="ac-fi-sheet"
        data-width={width}
        data-panel={panel === null ? "auto" : panel ? "open" : "closed"}
        style={width === "Side drawer" ? { width: "min(" + drawerWidth + "px, 100%)" } : undefined}
      >
        {width === "Side drawer" && (
          <div
            role="separator"
            className="ac-fi-sheet-resize"
            tabIndex={0}
            aria-label="Resize drawer"
            aria-orientation="vertical"
            aria-valuenow={drawerWidth}
            onDoubleClick={() => setDrawerWidth(1040)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                setDrawerWidth((n) =>
                  Math.min(window.innerWidth, Math.max(720, n + (e.key === "ArrowLeft" ? 16 : -16))),
                );
              }
            }}
            onPointerDown={(e) => {
              const el = e.currentTarget,
                start = e.clientX;
              el.setPointerCapture(e.pointerId);
              const move = (p: PointerEvent) =>
                setDrawerWidth(
                  Math.min(window.innerWidth, Math.max(720, drawerWidth + start - p.clientX)),
                );
              const end = () => {
                el.removeEventListener("pointermove", move);
                el.removeEventListener("lostpointercapture", end);
              };
              el.addEventListener("pointermove", move);
              el.addEventListener("lostpointercapture", end);
            }}
          />
        )}
        <header className="ac-fi-sheet-top">
          <Receipt className="ac-fi-head-receipt" size={16} />
          <strong>{i.number || i.id}</strong>
          <span className="ac-fi-status" data-status={i.status}>
            {i.status}
          </span>
          <span className="ac-fi-sheet-total">{money(totals(i).total, i.currency, true)}</span>
          <div className="ac-fi-push" />
          {editable && (
            <>
              <button className="ac-comm-btn" onClick={() => action("save")}>
                Save draft
              </button>
              <button className="ac-comm-btn ac-comm-black" onClick={() => action("send")}>
                <Send size={13} />
                Send
              </button>
            </>
          )}
          <ChatPopover
            label="More invoice actions"
            open={menu === "more"}
            onOpenChange={(v) => setMenu(v ? "more" : "")}
            trigger={
              <button className="ac-comm-icon" aria-label="More invoice actions">
                <Ellipsis size={16} />
              </button>
            }
          >
            <div role="menu">
              {!editable && more("Copy link", "copy", <Copy size={14} />)}
              {!editable && more("Send again", "again", <Send size={14} />)}
              {editable && more("Save as PDF", "pdf", <Download size={14} />)}
              {more("Send via message", "share", <MessageCircle size={14} />)}
              {editable
                ? more("Copy link", "copy", <Copy size={14} />)
                : more("Save as PDF", "pdf", <Download size={14} />)}
              {editable && more("Delete", "delete", <Trash2 size={14} />)}
            </div>
          </ChatPopover>
          <button
            className="ac-comm-icon ac-fi-panel-key"
            aria-label={
              (panel === false ? "Show " : "Hide ") + (editable ? "customize panel" : "details")
            }
            onClick={() => setPanel((v) => (v === null ? window.innerWidth < 768 : !v))}
          >
            <PanelRight size={16} />
          </button>
          <ChatPopover
            label="Layout"
            open={menu === "layout"}
            onOpenChange={(v) => setMenu(v ? "layout" : "")}
            trigger={
              <button className="ac-comm-icon ac-fi-layout-key" aria-label="Layout">
                <Columns2 size={15} />
                <ChevronDown size={10} />
              </button>
            }
          >
            <div role="menu">
              {["Side drawer", "Full screen", "Pop-up", "Minimize"].map((w) => (
                <button
                  role="menuitem"
                  key={w}
                  onClick={() => {
                    setWidth(w);
                    setMenu("");
                  }}
                >
                  {w}
                  {width === w && <Check size={14} />}
                </button>
              ))}
              <button
                role="menuitem"
                className="ac-fi-mobile-panel-menu"
                onClick={() => {
                  setPanel((v) => !v);
                  setMenu("");
                }}
              >
                {editable ? "Customize invoice" : "Invoice details"}
              </button>
            </div>
          </ChatPopover>
          <button className="ac-comm-icon" aria-label="Close" onClick={close}>
            <X size={16} />
          </button>
        </header>
        <div className="ac-fi-sheet-content">
          <div ref={canvas} className="ac-fi-canvas">
            <div className="ac-fi-board">
              <div style={{ zoom: fit * scale }}>
                <InvoicePaper invoice={i} editable={editable} patch={patch} />
              </div>
            </div>
            <div className="ac-fi-zoom">
              <button aria-label="Zoom in" onClick={() => setScale((v) => Math.min(2.5, v + 0.15))}>
                <Plus size={14} />
              </button>
              <button aria-label="Zoom out" onClick={() => setScale((v) => Math.max(0.45, v - 0.15))}>
                <Minus size={14} />
              </button>
              <button aria-label="Fit to width" onClick={() => setScale(1)}>
                <Maximize size={14} />
              </button>
            </div>
          </div>
          <aside
            className="ac-fi-sheet-panel"
            aria-label={editable ? "Customize invoice" : "Invoice details"}
          >
            <button
              className="ac-fi-mobile-panel-close ac-comm-icon"
              aria-label="Close panel"
              onClick={() => setPanel(false)}
            >
              <Expand size={15} />
            </button>
            {editable ? <Customize invoice={i} patch={patch} /> : <Details invoice={i} />}
          </aside>
        </div>
      </aside>
    </div>
  );
}
