"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, Check, Eye, FileSignature, X } from "lucide-react";
import { SalesDialog } from "./SalesQuoteDetail";
import { SalesQuotePaper } from "./SalesQuotePaper";
import { acceptSaleQuote } from "./sales-actions";
import { useCustomers } from "./customer-model";
import { addEvent, billingLabel, money, pretty, quoteForToken, useSales } from "./sales-model";
import "./sales.css";

export function SalesProposal({ token }: { token: string }) {
  const { all, save } = useSales();
  const { add: addCustomer } = useCustomers();
  const id =
      quoteForToken[token] ??
      (token.startsWith("local-qt-")
        ? token
            .slice(6)
            .toUpperCase()
            .replace(/-V(\d+)$/, "-v$1")
        : ""),
    r = all[id];
  const [dialog, setDialog] = useState(""),
    [name, setName] = useState(""),
    [title, setTitle] = useState(""),
    [signature, setSignature] = useState(""),
    [mode, setMode] = useState("Type"),
    [agreed, agree] = useState(false),
    [reason, setReason] = useState("");
  const [paths, setPaths] = useState<string[]>([]),
    [declineNote, setDeclineNote] = useState(""),
    drawing = useRef(false);
  if (!r)
    return (
      <main className="ac-sales-public ac-public-missing">
        <h1>Quote unavailable</h1>
        <Link href="/quotes">Back to quotes</Link>
      </main>
    );
  const available = ["Sent", "Viewed"].includes(r.status);
  const prefix = r.company.split(" ")[0];
  function point(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return (
      (((e.clientX - box.left) * 400) / box.width).toFixed(1) +
      " " +
      (((e.clientY - box.top) * 110) / box.height).toFixed(1)
    );
  }
  function open(which: string) {
    setName(r!.contact);
    setTitle(r!.role);
    setSignature(r!.contact);
    setPaths([]);
    setMode("Type");
    agree(false);
    setReason("");
    setDeclineNote("");
    setDialog(which);
  }
  const buttons = available ? (
    <div className="ac-public-actions">
      <button onClick={() => open("decline")}>Decline</button>
      <button onClick={() => open("accept")}>Accept quote</button>
    </div>
  ) : (
    <span className="ac-public-status">
      {r.status === "Accepted" && <Check size={14} />}{" "}
      {r.status === "Draft" ? "Draft preview" : r.status}
    </span>
  );
  return (
    <main className="accordee ac-sales-public">
      <div className="ac-proposal-banner">
        <Eye size={14} /> This is the page {r.contact || prefix} sees{" "}
        <Link href={"/quotes/" + r.id}>
          <ArrowLeft size={12} />
          {r.id}
        </Link>
      </div>
      <div className="ac-proposal-container">
        <div className="ac-public-intro">
          <div className="ac-public-sender">
            <i />
            Locally inc. sent {r.company} a quote
          </div>
          <div>
            <h1>{r.title}</h1>
            <p>
              {money(r.total, true)} · {billingLabel(r.billing).toLowerCase()} · valid until{" "}
              {pretty(r.valid)}
            </p>
          </div>
          {buttons}
        </div>
        <div className="ac-public-paper">
          <SalesQuotePaper record={r} />
        </div>
        <div className="ac-public-bottom">
          <div>
            <strong>
              {r.status === "Accepted"
                ? "Quote accepted"
                : r.status === "Declined"
                  ? "Quote declined"
                  : "Questions? Reply to the email from " + r.owner + "."}
            </strong>
            {["Accepted", "Declined"].includes(r.status) && (
              <p>
                {r.status === "Accepted"
                  ? (r.document.signedName || r.signature || r.contact) +
                    " · " +
                    pretty(r.signedAt || r.created)
                  : r.reason || "Declined by the customer"}
              </p>
            )}
          </div>
          {buttons}
        </div>
      </div>
      {dialog === "accept" && (
        <SalesDialog title="Accept this quote" onClose={() => setDialog("")}>
          <p>
            {r.title} · {money(r.total, true)}
          </p>
          <div className="ac-sale-pair">
            <label className="ac-sale-field">
              Full name
              <input
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (signature === name) setSignature(e.target.value);
                }}
              />
            </label>
            <label className="ac-sale-field">
              Title
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Your job title"
              />
            </label>
          </div>
          <div className="ac-sign-options">
            <strong>Signature</strong>
            {["Type", "Draw"].map((n) => (
              <button aria-pressed={mode === n} key={n} onClick={() => setMode(n)}>
                {n}
              </button>
            ))}
          </div>
          {mode === "Type" ? (
            <input
              className="ac-sign-type"
              aria-label="Signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
            />
          ) : (
            <div className="ac-sign-drawing">
              <svg
                aria-label="Draw your signature"
                role="img"
                viewBox="0 0 400 110"
                preserveAspectRatio="none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drawing.current = true;
                  const v = point(e);
                  setPaths((p) => [...p, "M " + v + " L " + v]);
                }}
                onPointerMove={(e) => {
                  if (!drawing.current) return;
                  const v = point(e);
                  setPaths((p) => p.map((s, i) => (i === p.length - 1 ? s + " L " + v : s)));
                }}
                onPointerUp={() => {
                  drawing.current = false;
                }}
                onPointerCancel={() => {
                  drawing.current = false;
                }}
              >
                {paths.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </svg>
              <button aria-label="Clear signature" onClick={() => setPaths([])}>
                <X size={13} /> Clear
              </button>
            </div>
          )}
          <label className="ac-sign-agree">
            <input type="checkbox" checked={agreed} onChange={(e) => agree(e.target.checked)} />I agree
            to the terms in this quote and I’m allowed to accept it for {r.company}.
          </label>
          <footer>
            <button onClick={() => setDialog("")}>Cancel</button>
            <button
              disabled={!name.trim() || !agreed || !(mode === "Type" ? signature.trim() : paths.length)}
              onClick={() => {
                acceptSaleQuote(
                  r,
                  all,
                  save,
                  addCustomer,
                  name.trim(),
                  title.trim(),
                  mode === "Type" ? signature.trim() : name.trim(),
                  mode === "Draw" ? paths.join("|") : undefined,
                );
                setDialog("");
              }}
            >
              <FileSignature size={14} />
              Sign and accept
            </button>
          </footer>
        </SalesDialog>
      )}
      {dialog === "decline" && (
        <SalesDialog title="Decline this quote" onClose={() => setDialog("")}>
          <p>A reason helps them send a better one.</p>
          <div className="ac-sale-options">
            {["Price", "Timing", "Chose a competitor", "No budget", "Other"].map((n) => (
              <button key={n} aria-pressed={reason === n} onClick={() => setReason(n)}>
                {n}
              </button>
            ))}
          </div>
          <label className="ac-sale-field">
            Anything else (optional)
            <textarea value={declineNote} onChange={(e) => setDeclineNote(e.target.value)} />
          </label>
          <footer>
            <button onClick={() => setDialog("")}>Cancel</button>
            <button
              disabled={!reason}
              onClick={() => {
                save(
                  addEvent(r, "Quote declined · " + reason, {
                    status: "Declined",
                    reason,
                    note: declineNote.trim(),
                  }),
                );
                setDialog("");
              }}
            >
              Decline quote
            </button>
          </footer>
        </SalesDialog>
      )}
    </main>
  );
}
