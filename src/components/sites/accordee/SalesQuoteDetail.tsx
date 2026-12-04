"use client";

import Link from "next/link";
import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlignCenter,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  FilePenLine,
  FileText,
  LayoutPanelLeft,
  Link2,
  Minus,
  PanelRight,
  PenLine,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { SalesQuotePaper } from "./SalesQuotePaper";
import { MailComposer, type MailDraft } from "./MailComposer";
import { applyMailDraft, mailSeed, type MailState } from "./mail-model";
import { useCommStorage } from "./CommunicationShared";
import { customerUrl } from "./sales-actions";
import {
  addEvent,
  billingLabel,
  dayOffset,
  latestSales,
  money,
  pretty,
  publicToken,
  type Sale,
} from "./sales-model";

const widePanel = "(min-width: 768px)";
function subscribeViewport(update: () => void) {
  const media = window.matchMedia(widePanel);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

export function SalesDialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      className="ac-sales-dialog"
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div>
        <header className="ac-sale-dialog-title"><h2>{title}</h2><button type="button" aria-label="Close" onClick={onClose}><X size={15}/></button></header>
        {children}
      </div>
    </dialog>
  );
}
export function SalesQuoteDetail({
  record: r,
  all,
  save,
  remove,
}: {
  record: Sale;
  all: Record<string, Sale | null>;
  save: (row: Sale) => void;
  remove: (id: string) => void;
}) {
  const router = useRouter(),
    draft = r.status === "Draft";
  const wide = useSyncExternalStore(
    subscribeViewport,
    () => window.matchMedia(widePanel).matches,
    () => true,
  );
  const [sideOverride, setSide] = useState<boolean | null>(null),
    [editing, setEditing] = useState(true),
    [tab, setTab] = useState("Details"),
    [zoom, scale] = useState(1),
    [modal, setModal] = useState(""),
    [notice, setNotice] = useState("");
  const [subject, setSubject] = useState(""),
    [body, setBody] = useState("");
  const [, updateMailbox] = useCommStorage<MailState>("accordee-local:mailbox:v1", mailSeed);
  const side = sideOverride ?? wide;
  const paperArea = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const el = paperArea.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const inset = window.innerWidth < 640 ? 48 : 128;
      const atWidth = Math.floor(((el.clientWidth - inset) / 760) * 20) / 20;
      setFit(Math.max(0.55, Math.min(1, atWidth)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2000);
    return () => clearTimeout(t);
  }, [notice]);
  const set = (v: Partial<Sale>) => save({ ...r, ...v });
  const href = "/q/" + publicToken(r);
  const history = r.events.length
      ? r.events
      : [{ text: "Quote created", when: r.created, owner: r.owner }],
    outstanding = ["Sent", "Viewed"].includes(r.status);
  const style = (field: string, value: string) => set({ document: { ...r.document, [field]: value } });
  function compose(reminder = false) {
    if (!reminder) {
      save(addEvent(r, "Sent quote", { status: "Sent", token: publicToken(r) }));
      if (r.leadId) {
        const lead = all[r.leadId];
        if (lead?.family === "leads" && ["New", "Qualified"].includes(lead.status))
          save(addEvent(lead, "Moved to Proposal", { status: "Proposal" }));
      }
    }
    setSubject((reminder ? "Reminder: " : "") + r.title + " (" + r.id + ")");
    setBody(
      "Hi " +
        r.contact +
        ",\n\n" +
        (reminder ? "A reminder about your quote." : "Here is your quote for " + r.company + ".") +
        "\n\n" +
        location.origin +
        href,
    );
    setModal("mail");
  }
  function revise() {
    const base = r.id.split("-v")[0],
      version =
        Math.max(
          1,
          ...Object.keys(latestSales())
            .filter((k) => k.startsWith(base + "-v"))
            .map((k) => Number(k.split("-v")[1]) || 1),
        ) + 1,
      id = base + "-v" + version;
    const next = addEvent(
      {
        ...r,
        id,
        token: "local-" + id.toLowerCase(),
        origin: r.id,
        signature: "",
        contractId: "",
        status: "Draft",
        created: dayOffset(0),
        events: [],
      },
      "Draft created",
    );
    save(next);
    router.push("/quotes/" + id);
  }
  function mail(draft: MailDraft, sent: boolean) {
    updateMailbox((current) => applyMailDraft(current, draft, sent, r.company));
    save(addEvent(r, sent ? "Email sent to " + r.contact : "Email draft saved"));
    setModal("");
    setNotice(sent ? "Email sent" : "Draft saved");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + href);
      setNotice("Link copied");
    } catch {
      setNotice(location.origin + href);
    }
  }
  const action = (name: string, fn: () => void, Icon = FileText, primary = false) => (
    <button className={"ac-sales-btn" + (primary ? " primary" : "")} onClick={fn}>
      <Icon size={13} />
      {name}
    </button>
  );
  const details = [
    ["Lead", r.leadId ? [all[r.leadId]?.company || r.company, "/leads/" + r.leadId] : null],
    ["Customer", r.customerId ? [r.company, customerUrl(r.customerId)] : null],
    ["Send to", r.contact + "\n" + r.email],
    ["Plan", r.plan + " · " + r.seats + " seats"],
    ["Total", money(r.total) + " · " + money(r.annual) + " a year"],
    ["Billing", billingLabel(r.billing)],
    [draft ? "Written" : "Sent", pretty(r.created)],
    ["Valid until", pretty(r.valid)],
    ["Owner", r.owner],
    [
      "Contract",
      r.contractId ? [all[r.contractId]?.title || r.contractId, "/contracts/" + r.contractId] : null,
    ],
  ] as const;
  const publicPage = () => router.push(href);
  return (
    <div className="ac-sales-quote-detail">
      <aside>
        <section className="intro">
          <FilePenLine size={32} />
          <h2>{r.title}</h2>
          <p>
            {r.id} · {r.status}
          </p>
          <div>
            {draft ? (
              <>
                {action("Send quote", () => compose(), Send, true)}
                {action("Preview", publicPage, Eye)}
              </>
            ) : (
              <>
                {r.status === "Accepted" && r.contractId ? (
                  <>
                    {action(
                      "Open contract",
                      () => router.push("/contracts/" + r.contractId),
                      ArrowUpRight,
                      true,
                    )}
                    {action("First invoice", () =>
                      router.push(r.document.invoiceHref || "/invoices?customer=" + r.customerId),
                    )}
                  </>
                ) : (
                  <>
                    {outstanding && action("Remind", () => compose(true), Send, true)}
                    {action("New version", revise, Copy)}
                  </>
                )}
                {action("Proposal page", publicPage, ArrowUpRight)}
                {action("Copy link", () => void copy(), Link2)}
              </>
            )}
          </div>
        </section>
        <div className="ac-sales-tabs">
          {["Details", "History"].map((v) => (
            <button key={v} aria-pressed={v === tab} onClick={() => setTab(v)}>
              {v}
              {v === "History" && " " + history.length}
            </button>
          ))}
        </div>
        {tab === "Details" ? (
          <>
            <dl className="ac-sales-info">
              {details.map(
                ([label, value]) =>
                  value && (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        {Array.isArray(value) ? (
                          <Link href={value[1] as string}>{value[0]}</Link>
                        ) : (
                          String(value)
                        )}
                      </dd>
                    </div>
                  ),
              )}
              {r.signedAt && (
                <div>
                  <dt>Signed by</dt>
                  <dd>
                    {r.document.signedName || r.contact}
                    <br />
                    {r.signedTitle || r.role} · {r.document.drawing ? "Drawn" : "Typed"} ·{" "}
                    {pretty(r.signedAt)}
                  </dd>
                </div>
              )}
            </dl>
            {outstanding && (
              <button className="ac-sale-linkbtn" onClick={() => setModal("expire")}>
                Mark expired
              </button>
            )}
            {r.status !== "Accepted" && (
              <button className="ac-sale-linkbtn" onClick={() => setModal("delete")}>
                <Trash2 size={13} />
                Delete quote
              </button>
            )}
          </>
        ) : (
          <div className="ac-sales-history">
            {history.map((ev, i) => (
              <p key={i}>
                <strong>{ev.text}</strong>
                <small>
                  {pretty(ev.when)} · {ev.owner}
                </small>
              </p>
            ))}
          </div>
        )}
      </aside>
      <section className="ac-quote-editor">
        <div className="ac-paper-toolbar">
          {draft ? (
            <>
              <button aria-pressed={editing} onClick={() => setEditing(true)}>
                <PenLine size={14} />
                Edit
              </button>
              <button aria-pressed={!editing} onClick={() => setEditing(false)}>
                <Eye size={14} />
                Preview
              </button>
              <span />
              Changes save as you type
            </>
          ) : (
            <>
              {r.status}
              {r.created && " · " + pretty(r.created)}
              <span />
              {r.status !== "Accepted" && action("New version", revise, Copy)}
            </>
          )}
          <button
            aria-label={side ? "Hide customize panel" : "Show customize panel"}
            onClick={() => setSide(!side)}
          >
            <PanelRight size={15} />
          </button>
        </div>
        <div className="ac-paper-area">
          <div className="ac-paper-scroll" ref={paperArea}>
            <div className="ac-sale-zoom">
              <button aria-label="Zoom in" onClick={() => scale((v) => Math.min(2, v + 0.15))}>
                <Plus size={14} />
              </button>
              <button aria-label="Zoom out" onClick={() => scale((v) => Math.max(0.4, v - 0.15))}>
                <Minus size={14} />
              </button>
              <button aria-label="Fit to width" onClick={() => scale(1)}>
                <AlignCenter size={14} />
              </button>
            </div>
            <div className="ac-paper-sheet" style={{ zoom: fit * zoom }}>
              <SalesQuotePaper record={r} edit={draft && editing} change={set} />
            </div>
          </div>
          {side && draft && editing && (
            <aside className="ac-sale-customize">
              <div>
                <h3>Layout</h3>
                <div>
                  {["Classic", "Split", "Ledger"].map((v) => (
                    <button
                      key={v}
                      aria-pressed={(r.document.Layout || "Classic") === v}
                      onClick={() => style("Layout", v)}
                    >
                      <LayoutPanelLeft size={26} />
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3>Accent</h3>
                <div>
                  {Object.entries({
                    Ink: "#242424",
                    Blue: "#2684ff",
                    Violet: "#8c52f5",
                    Green: "#00b76b",
                    Orange: "#fa7800",
                  }).map(([n, col]) => (
                    <button
                      className="swatch"
                      aria-label={n}
                      key={n}
                      style={{ background: col }}
                      onClick={() => style("Accent", col)}
                    >
                      {(r.document.Accent || "#242424") === col && <Check size={12} />}
                    </button>
                  ))}
                </div>
              </div>
              {Object.entries({ Typeface: ["Sans", "Mono"], Spacing: ["Roomy", "Compact"] }).map(
                ([key, opts]) => (
                  <div key={key}>
                    <h3>{key}</h3>
                    <div>
                      {opts.map((v) => (
                        <button
                          aria-pressed={(r.document[key] || opts[0]) === v}
                          key={v}
                          onClick={() => style(key, v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                ),
              )}
              <div>
                <h3>Show</h3>
                {["Logo", "Line details", "Discount", "Tax", "Terms"].map((v) => (
                  <button
                    role="switch"
                    aria-checked={r.document[v] !== "false"}
                    key={v}
                    onClick={() => style(v, r.document[v] === "false" ? "true" : "false")}
                  >
                    {v}
                    <i />
                  </button>
                ))}
              </div>
              <div>
                <h3>Valid for</h3>
                <div>
                  {[14, 30, 45, 60].map((days) => (
                    <button
                      key={days}
                      aria-pressed={r.valid === dayOffset(days, r.created)}
                      onClick={() => set({ valid: dayOffset(days, r.created) })}
                    >
                      {days} days
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      </section>
      {modal === "mail" && (
        <MailComposer
          initial={{ to: r.email || r.contact, subject, body, attachments: [] }}
          addresses={[r.email].filter(Boolean)}
          save={(d) => mail(d, false)}
          send={(d) => mail(d, true)}
          discard={() => setModal("")}
        />
      )}
      {modal === "expire" && (
        <SalesDialog title="Mark quote expired?" onClose={() => setModal("")}>
          <p>{r.title}</p>
          <footer>
            <button onClick={() => setModal("")}>Cancel</button>
            <button
              onClick={() => {
                save(addEvent(r, "Quote expired", { status: "Expired" }));
                setModal("");
              }}
            >
              Mark expired
            </button>
          </footer>
        </SalesDialog>
      )}
      {modal === "delete" && (
        <SalesDialog title="Delete quote?" onClose={() => setModal("")}>
          <p>{r.title}</p>
          <footer>
            <button onClick={() => setModal("")}>Cancel</button>
            <button
              onClick={() => {
                remove(r.id);
                router.push("/quotes");
              }}
            >
              Delete quote
            </button>
          </footer>
        </SalesDialog>
      )}
      {notice && (
        <div className="ac-sales-notice" role="status">
          {notice}
          <button aria-label="Close" onClick={() => setNotice("")}>
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
