"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  Download,
  FileSignature,
  FileText,
  Mail,
  MessageSquare,
  PenLine,
  Plus,
  Send,
  Sparkles,
  SquareCheck,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import {
  readLocalRecords,
  recordLocation,
  type ViewPart,
  type ViewState,
  type WorkspaceView,
} from "./catalog-types";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { customerUrl } from "./sales-actions";
import {
  billingLabel,
  leadStages,
  money,
  pretty,
  salesDate,
  salesTeam,
  stagePercent,
  type Sale,
} from "./sales-model";

interface Props {
  record: Sale;
  all: Record<string, Sale | null>;
  act: (name: string) => void;
  update: (patch: Partial<Sale>, activity: string) => void;
  states?: Record<string, ViewState>;
}
function HistoricalPanel({ file }: { file: string }) {
  const [panel, setPanel] = useState<WorkspaceView | null>(null);
  useEffect(() => {
    const ctrl = new AbortController(),
      [source, entry] = file.split("#");
    fetch("/sites/accordee/views/" + encodeURIComponent(source), { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setPanel(entry ? data[entry] : data);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [file]);
  const wrap = panel?.body[0];
  if (!panel || !Array.isArray(wrap)) return null;
  return (
    <WorkspaceBlocks view={panel} parts={wrap.slice(panel.region === "aside" ? 3 : 2) as ViewPart[]} />
  );
}
export function SalesRecordDetail({ record: r, all, act, update, states }: Props) {
  const lead = r.family === "leads",
    closed = ["Won", "Lost"].includes(r.status),
    [left, setLeft] = useState("Details"),
    [tab, setTab] = useState("Overview"),
    [activities, showActivities] = useState(false);
  const quotes = Object.values(all).filter(
    (s): s is Sale => s?.family === "quotes" && s.leadId === r.id,
  );
  const tasks =
      typeof window === "undefined"
        ? []
        : readLocalRecords("/tasks").filter((t) => t.fields.Link === "/" + r.family + "/" + r.id),
    history = [
      ...r.events,
      ...(!r.events.some((e) => /created/i.test(e.text))
        ? [{ text: lead ? "Created in New" : "Contract created", owner: r.owner, when: r.created }]
        : []),
    ];
  const pct = stagePercent[r.status] ?? 0,
    invoice = r.document.invoiceHref;
  const today = salesDate(),
    days = Math.max(0, Math.round((Date.parse(today) - Date.parse(r.created || today)) / 86400000)),
    until = Math.round((Date.parse(r.end || today) - Date.parse(today)) / 86400000);
  const stages = leadStages.slice(0, 5),
    fav = r.document.favorite === "true";
  const matching = (key: string) =>
    Object.entries(states || {}).find(([s]) => s.replace(/\s+\d+$/, "") === key);
  const source = (key: string) => {
    const hit = matching(key);
    return hit ? <HistoricalPanel key={hit[1].file} file={hit[1].file} /> : null;
  };
  const sourceCount = (key: string) => (matching(key)?.[0] || "").match(/\d+$/)?.[0] || "";
  const action = (name: string, Icon = FileText, main = false) => (
    <button
      className={"ac-sales-btn" + (main ? " primary" : "")}
      aria-pressed={name === "Favorite" ? fav : undefined}
      onClick={() => act(name)}
    >
      <Icon size={13} />
      {name}
    </button>
  );
  const pills = (rows: [string, ReactNode][]) => (
    <dl className="ac-sales-info">
      {rows.map(([l, v]) =>
        v ? (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{v}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
  const customer = r.customerId ? <Link href={customerUrl(r.customerId)}>{r.company}</Link> : r.company;
  const owner = (
    <select
      aria-label="Owner"
      value={r.owner}
      onChange={(e) => update({ owner: e.target.value }, "Owner changed to " + e.target.value)}
    >
      {salesTeam.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const info: [string, ReactNode][] = lead
    ? [
        ["Customer", customer],
        ["Value", money(r.annual) + " / yr"],
        ["Plan", r.plan + " · " + r.seats + " seats"],
        ["Probability", pct + "%"],
        [
          "Expected close",
          <input
            key="date"
            type="date"
            aria-label="Expected close"
            value={r.expected}
            onChange={(e) => update({ expected: e.target.value }, "Updated expected close")}
          />,
        ],
        ["Source", r.source],
        ["Owner", owner],
        ["Created", pretty(r.created)],
        ["Contract", r.contractId && <Link href={"/contracts/" + r.contractId}>{r.contractId}</Link>],
      ]
    : [
        ["Customer", customer],
        ["From lead", r.leadId && <Link href={"/leads/" + r.leadId}>{r.company}</Link>],
        ["From quote", r.quoteId && <Link href={"/quotes/" + r.quoteId}>{r.quoteId}</Link>],
        ["Status", r.status],
        [
          "Support targets",
          r.plan === "Enterprise"
            ? "Reply in 1h · solve in 8h"
            : r.plan === "Scale"
              ? "Reply in 4h · solve in 24h"
              : "Reply in 8h · solve in 40h",
        ],
        ["Plan", r.plan],
        ["Seats", r.seats],
        ["Annual value", money(r.annual)],
        ["Billing", r.billing],
        ["Start", pretty(r.start)],
        [r.autoRenew ? "Renews" : "Ends", pretty(r.end)],
        ["Owner", owner],
        ["Signer", r.contact],
      ];
  const stats = (items: string[][]) => (
    <div className="ac-sale-stat-grid">
      {items.map(([label, value, detail]) => (
        <article key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
          <span>{detail}</span>
        </article>
      ))}
    </div>
  );
  const items = (
    <div className="ac-sale-record-list">
      <h3>
        {r.items.length} line item{r.items.length === 1 ? "" : "s"}
      </h3>
      <table>
        <thead>
          <tr>
            {["Description", "Qty", "Unit price", "Amount"].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.items.map((line, i) => (
            <tr key={i}>
              <td>
                {line.description}
                <small>{line.detail}</small>
              </td>
              <td>{line.quantity}</td>
              <td>{money(line.price)}</td>
              <td>{money(line.quantity * line.price)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3}>Total per year</th>
            <td>{money(r.annual)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
  const timeline = (
    <div className="ac-sale-record-list">
      {history
        .filter(
          (e) =>
            activities ||
            tab === "Activities" ||
            /created|moved|won|lost|reopened|signed|signature/i.test(e.text),
        )
        .map((e, i) => (
          <div className="ac-sale-timeline" key={i}>
            <Activity size={13} />
            <strong>{e.text}</strong>
            <span>{e.owner}</span>
            <small>{pretty(e.when)}</small>
          </div>
        ))}
    </div>
  );
  const tabs = lead
    ? [
        ["Overview", ""],
        ["Quotes", quotes.length],
        ["Activities", ""],
        ["Emails", sourceCount("Emails")],
        ["Tasks", tasks.length + Number(sourceCount("Tasks"))],
        ["Meetings", sourceCount("Meetings")],
        ["Notes", sourceCount("Notes")],
      ]
    : [
        ["Overview", ""],
        ["Activities", ""],
        ["Line items", ""],
        ["Invoices", invoice ? 1 : Number(sourceCount("Invoices"))],
        ["Signers", ""],
        ["Tickets", sourceCount("Tickets")],
        ["Tasks", tasks.length + Number(sourceCount("Tasks"))],
        ["Documents", sourceCount("Documents")],
        ["Boards", sourceCount("Boards")],
      ];
  const tabsBar = (list: (string | number)[][], current: string, pick: (s: string) => void) => (
    <div className="ac-sales-tabs">
      {list.map(([s, n]) => (
        <button key={s} aria-pressed={current === s} onClick={() => pick(String(s))}>
          {s}
          {n !== "" && <small>{n}</small>}
        </button>
      ))}
    </div>
  );
  return (
    <div className="ac-sale-record-detail">
      <aside>
        <section className="intro">
          <i className="ac-sale-company-mark" />
          <h2>{r.title}</h2>
          <p>
            {r.id} {lead && " · " + r.status}
          </p>
          <div>
            {lead ? (
              <>
                {action("Email", Mail)}
                {action("Quote", FileSignature)}
                {action("Task", SquareCheck)}
              </>
            ) : (
              <>
                {r.status === "Draft" && action("Send for signature", Send, true)}
                {r.status === "Awaiting signature" && action("Mark as signed", Check, true)}
              </>
            )}
            {action("Summarise", Sparkles)}
            {!lead && (
              <>
                {action("Email signer", Mail)}
                {action("Download", Download)}
              </>
            )}
            {action("Favorite", Star)}
          </div>
        </section>
        {tabsBar(
          [
            ["Details", ""],
            [lead ? "Contacts" : "Terms", ""],
          ],
          left,
          setLeft,
        )}
        {left === "Details" ? (
          <>
            {pills(info)}
            {lead && (
              <button className="ac-sale-linkbtn" onClick={() => act("Delete lead")}>
                <Trash2 size={13} />
                Delete lead
              </button>
            )}
          </>
        ) : left === "Contacts" ? (
          source(left) ||
          pills([
            ["Primary contact", r.contact],
            ["Role", r.role],
            ["Email", r.email],
          ])
        ) : (
          source(left) ||
          pills([
            ["Term", r.term + " months"],
            ["Billing", billingLabel(r.billing)],
            ["Renewal", r.autoRenew ? "Auto-renew" : "Manual renewal"],
            ["Start", pretty(r.start)],
            ["Ends", pretty(r.end)],
            ["Terms", r.terms],
          ])
        )}
      </aside>
      <section className="ac-sale-record-main">
        {tabsBar(tabs, tab, setTab)}
        <div className="ac-sale-record-body">
          {tab === "Overview" &&
            (lead ? (
              <>
                <article className="ac-sale-stage-card">
                  <ol aria-label="Pipeline stage">
                    {stages.map((s, i) => (
                      <li key={s} data-done={r.status !== "Lost" && i <= stages.indexOf(r.status)}>
                        <i />
                        <button
                          aria-label={"Move to " + s}
                          disabled={closed || r.status === s}
                          onClick={() => act(s === "Won" ? "Mark won" : "Move to " + s)}
                        >
                          {s}
                        </button>
                      </li>
                    ))}
                  </ol>
                  <div>
                    {closed ? (
                      <>
                        {r.status === "Lost" ? (
                          <>
                            <strong>Lost · {r.reason || ""}</strong>
                            <button className="ac-sales-btn" onClick={() => act("Reopen lead")}>
                              Reopen lead
                            </button>
                          </>
                        ) : (
                          <>
                            <strong>Won</strong>
                            {r.contractId && (
                              <Link href={"/contracts/" + r.contractId}>
                                Open contract <ArrowRight size={13} />
                              </Link>
                            )}
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        {action("Mark won", Check)}
                        {action("Mark lost", ClipboardList)}
                        <small>Click a stage to move the lead there</small>
                      </>
                    )}
                  </div>
                  {r.note && <p>{r.note}</p>}
                </article>
                {stats([
                  ["Value", money(r.annual), r.plan + " · " + r.seats + " seats"],
                  ["Weighted", money((r.annual * pct) / 100), pct + "% probability"],
                  ["Days open", String(days), "Since " + pretty(r.created)],
                  ["Last activity", "Today", r.events[0]?.owner || r.owner],
                ])}
                <article className="ac-sale-record-card">
                  <header>
                    <CalendarDays size={15} />
                    <h3>Next step</h3>
                    <button aria-label="Edit next step" onClick={() => act("Edit next step")}>
                      <PenLine size={14} />
                    </button>
                  </header>
                  <div>
                    <span>{r.nextStep || "No next step yet"}</span>
                    {r.due && <small>Due {pretty(r.due)}</small>}
                    {r.taskId ? (
                      <Link href={"/tasks?open=" + r.taskId}>
                        Open task <ArrowRight size={13} />
                      </Link>
                    ) : (
                      r.nextStep && action("Make it a task", SquareCheck)
                    )}
                  </div>
                </article>
                <div className="ac-sales-tabs">
                  <button aria-pressed={!activities} onClick={() => showActivities(false)}>
                    Stage history
                  </button>
                  <button aria-pressed={activities} onClick={() => showActivities(true)}>
                    All activity
                  </button>
                </div>
                {timeline}
              </>
            ) : (
              <>
                <h3>Overview</h3>
                {stats([
                  [
                    "Annual Value",
                    money(r.annual),
                    r.seats +
                      " seats on the " +
                      r.plan +
                      " plan, billed " +
                      r.billing.toLowerCase() +
                      ".",
                  ],
                  [
                    "Renewal",
                    r.end ? until + " days" : "Not started",
                    r.autoRenew ? "Auto-renew" : "Manual renewal",
                  ],
                  [
                    "Invoiced to Date",
                    invoice ? "1 invoice" : "$0",
                    "Total of every invoice issued under this contract so far.",
                  ],
                  [
                    "Outstanding",
                    invoice ? "1 open invoice" : "$0",
                    "Open and overdue invoices the customer still owes under this contract.",
                  ],
                ])}
                <article className="ac-sale-record-card">
                  <header>
                    <h3>Invoices</h3>
                    <button onClick={() => setTab("Invoices")}>View all</button>
                  </header>
                  {invoice ? (
                    <Link href={invoice}>
                      First invoice <ArrowRight size={13} />
                    </Link>
                  ) : (
                    <>
                      <strong>No invoices yet</strong>
                      <small>Invoices appear once the contract starts billing.</small>
                    </>
                  )}
                </article>
                {items}
              </>
            ))}
          {tab === "Activities" && (
            <>
              {timeline}
              {source(tab)}
            </>
          )}
          {tab === "Line items" && (source(tab) || items)}
          {tab === "Quotes" && (
            <div className="ac-sale-record-list">
              <header>
                <h3>Quotes</h3>
                {action("New quote", Plus)}
              </header>
              {quotes.map((q) => (
                <Link key={q.id} href={"/quotes/" + q.id}>
                  <FileSignature size={16} />
                  <span>
                    <strong>{q.title}</strong>
                    <small>
                      {q.id} · {q.status}
                    </small>
                  </span>
                  <b>{money(q.total)}</b>
                </Link>
              ))}
            </div>
          )}
          {tab === "Tasks" && (
            <div className="ac-sale-record-list">
              <header>
                <h3>Tasks</h3>
                {action("Task", Plus)}
              </header>
              {tasks.map((t) => (
                <Link key={t.id} href={"/tasks?open=" + t.id}>
                  <SquareCheck size={16} />
                  <strong>{t.title}</strong>
                  <small>{pretty(t.fields["Due date"])}</small>
                </Link>
              ))}
            </div>
          )}
          {tab === "Tasks" && Number(sourceCount(tab)) > 0 && source(tab)}
          {tab === "Invoices" &&
            ((!invoice && source(tab)) || (
              <div className="ac-sale-record-list">
                <h3>Invoices</h3>
                {invoice ? (
                  <Link href={invoice}>
                    <FileText size={16} /> First invoice <ArrowRight size={14} />
                  </Link>
                ) : (
                  <p>No invoices yet</p>
                )}
              </div>
            ))}
          {tab === "Signers" &&
            pills([
              ["Signer", r.contact],
              ["Title", r.role],
              ["Email", r.email],
              ["Status", r.signedAt ? "Signed " + pretty(r.signedAt) : r.status],
            ])}
          {tab === "Emails" &&
            (source(tab) || (
              <div className="ac-sale-record-list">
                <header>
                  <h3>Emails</h3>
                  {action("Email", Mail)}
                </header>
                <Link href={"/emails?to=" + encodeURIComponent(r.email)}>
                  <Mail size={16} />
                  Email {r.contact}
                </Link>
              </div>
            ))}
          {tab === "Notes" && (
            <>
              <div className="ac-sale-record-list">
                <header>
                  <h3>Notes</h3>
                  {action("Add note", MessageSquare)}
                </header>
                {r.note && <p>{r.note}</p>}
              </div>
              {source(tab)}
            </>
          )}
          {["Meetings", "Tickets", "Documents", "Boards"].includes(tab) &&
            (source(tab) || (
              <div className="ac-sale-record-list">
                <h3>{tab}</h3>
                <p>No {tab.toLowerCase()} yet</p>
                {tab === "Boards" && (
                  <Link href="/whiteboards">
                    <Users size={14} />
                    Whiteboards
                  </Link>
                )}
                {tab === "Tickets" && <Link href="/helpdesk">Open Helpdesk</Link>}
                {tab === "Meetings" && <Link href="/meetings">Open meetings</Link>}
                {tab === "Documents" && r.quoteId && (
                  <Link href={recordLocation("/quotes", r.quoteId)}>{r.quoteId}</Link>
                )}
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
