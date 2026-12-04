"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import { Check, Download, Mail, Search, X } from "lucide-react";
import { CommAvatar, CommDialog, useCommStorage } from "./CommunicationShared";
import { downloadCsv, type CollectionRows, type WorkspaceView } from "./catalog-types";
import { FinanceGrid, type FinancePage, type FinanceRow } from "./FinanceGrid";
import {
  ageLabels,
  balanceRows,
  financeColumns,
  financeMetrics,
  invoiceRows,
  lateDays,
  numeric,
  origins,
  sortFinanceRows,
} from "./FinanceLedger";
import {
  allInvoices,
  customerById,
  dateText,
  dayDiff,
  dueDate,
  exportInvoicePdf,
  financeCustomers,
  financeDate,
  financeInitial,
  money,
  newInvoice,
  nextNumber,
  readFinance,
  subscribeFinance,
  totals,
  updateFinance,
  writeInvoice,
  type Invoice,
} from "./FinanceModel";
import { shareInvoiceInMessages } from "./FinanceMessages";
import { InvoiceSheet, type InvoiceAction } from "./InvoiceSheet";
import { InvoiceWizard } from "./InvoiceWizard";
import { FinanceViewSettings, type FinancePreferences } from "./FinanceViewSettings";
import { AppDetails } from "./DiscoveryDetails";
import { applications } from "./DiscoveryShared";
import "./finance.css";

type Props = {
  page: FinancePage;
  original: WorkspaceView;
  rows: CollectionRows;
  query: Record<string, string>;
};
const defaults = { invoices: "All", transactions: "All transactions", balances: "By customer" };
const tabStatus: Record<string, string> = {
  Drafts: "Draft",
  Sent: "Sent",
  Overdue: "Overdue",
  Paid: "Paid",
  Upcoming: "Upcoming",
};
const initialPrefs: FinancePreferences = { hidden: [], compact: false, hideSummary: false };
export function FinanceWorkspace({ page, original, rows, query }: Props) {
  const router = useRouter(),
    state = useSyncExternalStore(subscribeFinance, readFinance, () => financeInitial);
  const [tab, setTab] = useState(defaults[page]),
    [search, setSearch] = useState(""),
    [filters, setFilters] = useState<string[]>(
      query.customer ? [customerById.get(query.customer)?.name || query.customer] : [],
    );
  const [menu, setMenu] = useState(""),
    [menuSearch, setMenuSearch] = useState(""),
    [sort, setSort] = useState<{ n: number; up: boolean } | null>(null),
    [column, setColumn] = useState(0),
    [columnFilter, setColumnFilter] = useState<{ index: number; value: string } | null>(null),
    [coords, setCoords] = useState({ x: 0, y: 0 });
  const [prefs, setPrefs] = useCommStorage("accordee-local:finance-view:" + page, initialPrefs),
    [calculations, setCalculations] = useState<Record<number, string>>({}),
    [selected, setSelected] = useState<string[]>([]);
  const [wizard, setWizard] = useState(false),
    [invoice, setInvoice] = useState<Invoice | null>(null),
    [confirmDelete, setConfirmDelete] = useState(false),
    [synced, setSynced] = useState(false);
  const [stripe, setStripe] = useState(false);
  const [notice, setNotice] = useState<{ text: string; href?: string } | null>(null);
  const visited = useRef("");
  const all = useMemo(
    () => allInvoices({ records: state.records, deleted: state.deleted, sequence: state.sequence }),
    [state.records, state.deleted, state.sequence],
  );
  const byId = useMemo(() => new Map(all.map((i) => [i.id, i])), [all]);
  const baseRows = useMemo(
    () =>
      Object.entries(rows)
        .map(([id, cells]) => ({ id, cells }))
        .sort((a, b) => Number(a.cells[0]) - Number(b.cells[0])),
    [rows],
  );
  const ledger = useMemo(
    () =>
      page === "invoices"
        ? invoiceRows(all, rows, state.records)
        : page === "balances" && (Object.keys(state.records).length || state.deleted.length)
          ? balanceRows(all)
          : baseRows,
    [page, all, rows, state, baseRows],
  );
  const metrics = useMemo(() => financeMetrics(all, page), [all, page]);
  const overdue = useMemo(
    () => all.filter((i) => i.status === "Overdue").sort((a, b) => lateDays(b) - lateDays(a)),
    [all],
  );
  const overdueGrid = page === "balances" && tab === "Overdue invoices";
  const counts = useMemo(() => {
    if (page === "invoices")
      return Object.fromEntries([
        ["All", all.length],
        ...Object.entries(tabStatus).map(([label, name]) => [
          label,
          all.filter((i) => i.status === name).length,
        ]),
      ]);
    if (page === "balances") return { "By customer": ledger.length, "Overdue invoices": overdue.length };
    return {
      "All transactions": ledger.length,
      Payments: ledger.filter((r) => r.cells[5] === "Payment" && r.cells[7] !== "Pending").length,
      Refunds: ledger.filter((r) => r.cells[5] === "Refund").length,
      Pending: ledger.filter((r) => r.cells[7] === "Pending").length,
    };
  }, [page, all, ledger, overdue]);
  const visible = useMemo(() => {
    let filtered = ledger.filter((row) => {
      if (
        page === "transactions" &&
        tab !== "All transactions" &&
        (tab === "Pending"
          ? row.cells[7] !== "Pending"
          : tab === "Refunds"
            ? row.cells[5] !== "Refund"
            : row.cells[5] !== "Payment" || row.cells[7] === "Pending")
      )
        return false;
      if (page === "invoices") {
        const i = byId.get(row.id)!;
        if (tab !== "All" && i.status !== tabStatus[tab]) return false;
        const source =
          i.status === "Upcoming"
            ? origins[2]
            : state.records[i.id] && !rows[i.id]
              ? origins[1]
              : origins[0];
        if (filters.some((f) => origins.includes(f)) && !filters.includes(source)) return false;
        const aged = filters.filter((f) => ageLabels.includes(f));
        if (
          aged.length &&
          (i.status !== "Overdue" ||
            !aged.includes(ageLabels[Math.max(0, Math.min(3, Math.floor((lateDays(i) - 1) / 30)))]))
        )
          return false;
        const companies = filters.filter((f) => !origins.includes(f) && !ageLabels.includes(f));
        if (companies.length && !companies.includes(row.cells[3]) && !companies.includes(i.customer))
          return false;
      }
      return (
        (!columnFilter ||
          row.cells[columnFilter.index]?.toLowerCase().includes(columnFilter.value.toLowerCase())) &&
        (!search.trim() || row.cells.join(" ").toLowerCase().includes(search.trim().toLowerCase()))
      );
    });
    filtered = sortFinanceRows(filtered, sort);
    return filtered.map((r, n) => {
      const position = page === "invoices" ? 1 : 0;
      if (r.cells[position] === String(n + 1)) return r;
      const cells = [...r.cells];
      cells[position] = String(n + 1);
      return { ...r, cells };
    });
  }, [ledger, page, tab, byId, filters, rows, search, sort, state.records, columnFilter]);
  const header = financeColumns[page];
  const columnOrder = prefs.order?.length === header.length ? prefs.order : header.map((_, n) => n);
  function prepared(i: Invoice) {
    return i.status === "Upcoming"
      ? newInvoice(nextNumber(readFinance()), i.customer, i.contract, "Contract billing")
      : structuredClone(i);
  }
  useEffect(() => {
    const id = query.open || query.record;
    if (page !== "invoices" || !id || visited.current === id) return;
    const found = all.find((i) => i.id === id || i.number === id);
    if (!found) return;
    const timer = requestAnimationFrame(() => {
      visited.current = id;
      setInvoice(prepared(found));
    });
    return () => cancelAnimationFrame(timer);
  }, [query.open, query.record, all, page]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4800);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!menu) return;
    const off = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu("");
    };
    window.addEventListener("keydown", off);
    return () => window.removeEventListener("keydown", off);
  }, [menu]);
  const closeSheet = useCallback(() => {
    setInvoice(null);
    setConfirmDelete(false);
    const url = new URL(location.href);
    if (url.searchParams.has("open") || url.searchParams.has("record")) {
      url.searchParams.delete("open");
      url.searchParams.delete("record");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);
  function choose(row: FinanceRow) {
    if (page === "invoices") {
      const i = byId.get(row.id);
      if (i) setInvoice(prepared(i));
    } else {
      const id =
        page === "balances" ? row.id : financeCustomers.find((c) => c.name === row.cells[3])?.id;
      if (id !== undefined) router.push("/customers/" + encodeURIComponent(id) + "#billing");
    }
  }
  function exportRows(onlySelection = false) {
    const set = onlySelection ? visible.filter((i) => selected.includes(i.id)) : visible;
    if (overdueGrid)
      downloadCsv("Overdue invoices", [
        ["Invoice", "Customer", "Contract", "Due", "Days late", "Amount"],
        ...overdue.map((i) => [
          i.number,
          i.bill,
          i.contract,
          dateText(dueDate(i)),
          String(lateDays(i)),
          money(totals(i).total, i.currency),
        ]),
      ]);
    else downloadCsv(page, [header, ...set.map((i) => i.cells)]);
    setMenu("");
  }
  function select(id: string, v: boolean) {
    setSelected((current) => (v ? [...new Set([...current, id])] : current.filter((i) => i !== id)));
  }
  function bulk(paid: boolean) {
    const chosen = all.filter((i) => selected.includes(i.id) && ["Sent", "Overdue"].includes(i.status));
    if (!chosen.length) {
      setNotice({ text: "Choose an unpaid invoice" });
      return;
    }
    updateFinance((s) => {
      const records = { ...s.records };
      for (const i of chosen)
        records[i.id] = paid
          ? {
              ...i,
              status: "Paid",
              paid: financeDate,
              method: i.method || "ACH via Stripe",
              activity: [...i.activity, "Marked as paid"],
            }
          : { ...i, activity: [...i.activity, "Payment reminder sent"] };
      return { ...s, records };
    });
    setSelected([]);
    setNotice({ text: paid ? "Marked as paid" : "Reminder sent" });
  }
  function changeInvoice(which: InvoiceAction) {
    if (!invoice) return;
    const latest = readFinance(),
      collision = invoice.status === "Unsaved draft" && latest.records[invoice.id],
      number = collision ? nextNumber(latest) : invoice.id;
    const i = collision
      ? { ...invoice, id: number, number: invoice.number === invoice.id ? number : invoice.number }
      : invoice;
    if (which === "delete") {
      setConfirmDelete(true);
      return;
    }
    if (which === "pdf") {
      exportInvoicePdf(i);
      return;
    }
    if (which === "copy") {
      if (i.status === "Unsaved draft") {
        const draft = { ...i, status: "Draft" as const };
        writeInvoice(draft);
        setInvoice(draft);
      }
      void navigator.clipboard
        ?.writeText(location.origin + "/invoices?open=" + encodeURIComponent(i.id))
        .then(() => setNotice({ text: "Link copied" }));
      return;
    }
    if (which === "share") {
      if (i.status === "Unsaved draft") {
        const draft = { ...i, status: "Draft" as const };
        writeInvoice(draft);
        setInvoice(draft);
      }
      void shareInvoiceInMessages(i).then((result) =>
        setNotice({ text: "Sent to " + result.name + " in Messages", href: result.href }),
      );
      return;
    }
    if (!i.number.trim()) {
      setNotice({ text: "Enter an invoice number" });
      return;
    }
    if (all.some((other) => other.id !== i.id && other.number === i.number)) {
      setNotice({ text: "This invoice number is already in use" });
      return;
    }
    const updated: Invoice = {
      ...i,
      status:
        which === "save"
          ? "Draft"
          : which === "send"
            ? dayDiff(dueDate(i)) < 0
              ? "Overdue"
              : "Sent"
            : i.status,
      activity:
        which === "again" ? [...i.activity, "Sent again to " + (i.billEmail || i.bill)] : i.activity,
    };
    writeInvoice(updated);
    setInvoice(updated);
    setNotice({
      text: which === "save" ? "Draft saved" : which === "again" ? "Invoice sent again" : "Invoice sent",
    });
  }
  function openMenu(name: string, el: Element) {
    const at = el.getBoundingClientRect();
    setCoords({
      x: Math.min(Math.max(8, window.innerWidth - 300), Math.max(8, at.left)),
      y: Math.max(8, Math.min(window.innerHeight - 300, at.bottom + 6)),
    });
    setMenu(name);
    setMenuSearch("");
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const button = el.closest<HTMLElement>("button,th[data-col],a[href]");
    if (button) {
      if (button.matches("a[href]")) return;
      const name = (button.getAttribute("aria-label") || button.innerText || button.title || "").trim(),
        key = name.toLowerCase();
      if (button.getAttribute("role") === "tab") {
        setTab(button.querySelector("span")?.textContent || name.replace(/\s*\d+$/, "").trim());
        setSelected([]);
        setMenu("");
        return;
      }
      if (key === "new invoice") {
        setWizard(true);
        return;
      }
      if (key === "filter" || key.startsWith("filter by")) {
        openMenu("filter", button);
        return;
      }
      if (key === "edit view") {
        setMenu("edit");
        return;
      }
      if (key.startsWith("export")) {
        exportRows();
        return;
      }
      if (key.startsWith("sync now")) {
        setSynced(true);
        setNotice({ text: "Transactions are up to date" });
        return;
      }
      if (button.title === "Stripe settings") {
        setStripe(true);
        return;
      }
      const th = button.closest<HTMLTableCellElement>("th[data-col]");
      if (th) {
        const idx = header.indexOf(th.querySelector("span")?.textContent?.trim() || th.innerText.trim());
        if (idx >= 0) {
          setColumn(idx);
          openMenu("column", th);
        }
        return;
      }
      if (button.closest(".crm-table-foot")) {
        const idx = button.closest<HTMLTableCellElement>("td")?.cellIndex ?? 0;
        setColumn(columnOrder.filter((i) => !prefs.hidden.includes(i))[idx]);
        openMenu("calc", button);
        return;
      }
    }
    if (el.closest("input,label")) return;
    const id = el.closest<HTMLElement>("tr[data-record-id]")?.dataset.recordId,
      row = visible.find((r) => r.id === id);
    if (row) choose(row);
  }
  function toggleFilter(name: string) {
    setFilters((list) => (list.includes(name) ? list.filter((s) => s !== name) : [...list, name]));
    setSelected([]);
  }
  const customers = useMemo(() => {
    const groups: Record<string, number> = {};
    for (const i of all) groups[i.bill] = (groups[i.bill] || 0) + 1;
    return Object.keys(groups)
      .sort()
      .map((name) => ({ name, count: groups[name] }));
  }, [all]);
  function calc(kind: string) {
    const values = visible.map((r) => numeric(r.cells[column] || ""));
    let text = String(visible.length);
    if (kind === "Sum") text = money(values.reduce((a, b) => a + b, 0));
    if (kind === "Average") text = money(values.reduce((a, b) => a + b, 0) / Math.max(values.length, 1));
    setCalculations((prev) => ({ ...prev, [column]: kind === "None" ? "" : kind + " " + text }));
    setMenu("");
  }
  function reorderColumn(move: string) {
    const arranged = [...columnOrder],
      from = arranged.indexOf(column),
      first = page === "invoices" ? 3 : 2;
    if (from < first) return;
    const target =
      move === "Move left"
        ? from - 1
        : move === "Move right"
          ? from + 1
          : move === "Move to left end"
            ? first
            : arranged.length - 1;
    arranged.splice(from, 1);
    arranged.splice(Math.max(first, Math.min(arranged.length, target)), 0, column);
    setPrefs((p) => ({ ...p, order: arranged }));
  }
  return (
    <div
      className="ac-finance"
      data-compact={prefs.compact}
      data-height={prefs.height}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="ac-fi-grid"
        data-ac-rendered=""
        data-overdue={overdueGrid}
        onClick={click}
        onInput={(e) => {
          if (e.target instanceof HTMLInputElement && e.target.type !== "checkbox") {
            setSearch(e.target.value);
            setSelected([]);
          }
        }}
        onChange={(e) => {
          const el = e.target;
          if (el instanceof HTMLInputElement && el.type === "checkbox" && el.closest("thead"))
            setSelected(el.checked ? visible.map((r) => r.id) : []);
        }}
        onKeyDown={(e) => {
          const target = e.target;
          if (
            e.key === "Enter" &&
            target instanceof HTMLElement &&
            target.matches("tr[data-record-id]")
          ) {
            const hit = visible.find((r) => r.id === target.dataset.recordId);
            if (hit) choose(hit);
          }
        }}
      >
        <FinanceGrid
          original={original}
          page={page}
          rows={visible}
          tab={tab}
          counts={counts}
          metrics={metrics}
          hidden={prefs.hidden}
          selected={selected}
          select={select}
          calculations={calculations}
          synced={synced}
          hideSummary={prefs.hideSummary}
          width={prefs.width}
          order={prefs.order}
        />
      </div>
      {overdueGrid && (
        <div className="ac-fi-overdue-table">
          <table className="crm-table" aria-label="Overdue invoices">
            <thead>
              <tr>
                {[
                  "Row number",
                  "Invoice",
                  "Customer",
                  "Contract",
                  "Due",
                  "Days Late",
                  "Amount",
                  "Owner",
                  "Follow Up",
                ].map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {overdue.map((i, n) => (
                <tr
                  key={i.id}
                  tabIndex={0}
                  onClick={() =>
                    router.push("/contracts/" + encodeURIComponent(i.contract) + "#invoices")
                  }
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && e.key === "Enter") e.currentTarget.click();
                  }}
                >
                  <td>{n + 1}</td>
                  <td>{i.number}</td>
                  <td>
                    <span>
                      <CommAvatar value={customerById.get(i.customer)?.mesh || "mesh-g1"} size={16} />
                      {i.bill}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={"/contracts/" + encodeURIComponent(i.contract)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {i.contract}
                    </Link>
                  </td>
                  <td>{dateText(dueDate(i))}</td>
                  <td>{lateDays(i)} days</td>
                  <td>{money(totals(i).total, i.currency)}</td>
                  <td>{customerById.get(i.customer)?.owner || "Jane Moore"}</td>
                  <td>
                    <button
                      className="ac-comm-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(
                          "/?ask=" +
                            encodeURIComponent(
                              "Draft a reminder for " +
                                i.number +
                                " for " +
                                i.bill +
                                ", overdue by " +
                                lateDays(i) +
                                " days.",
                            ),
                        );
                      }}
                    >
                      Draft reminder
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page === "invoices" && !visible.length && (
        <div className="ac-fi-empty">
          <strong>
            {tab === "Drafts" && !search && !filters.length ? "No drafts" : "No invoices found"}
          </strong>
          <p>
            {tab === "Drafts"
              ? "Invoices you save as drafts will show here."
              : "Try clearing the search or filters."}
          </p>
        </div>
      )}
      {!!filters.length && (
        <div className="ac-fi-filters-used">
          {filters.map((f) => (
            <button key={f} onClick={() => toggleFilter(f)}>
              {f}
              <X size={12} />
            </button>
          ))}
          <button onClick={() => setFilters([])}>Clear filters</button>
        </div>
      )}
      {!!selected.length && (
        <div className="ac-fi-bulk">
          <button aria-label="Clear selection" onClick={() => setSelected([])}>
            <X size={14} />
          </button>
          {selected.length} invoice{selected.length > 1 ? "s" : ""} selected{" "}
          <button onClick={() => bulk(false)}>
            <Mail size={13} />
            Send reminder
          </button>
          <button onClick={() => bulk(true)}>
            <Check size={13} />
            Mark as paid
          </button>
          <button onClick={() => exportRows(true)}>
            <Download size={13} />
            Export
          </button>
        </div>
      )}
      {menu && (
        <>
          <div className="ac-fi-dismiss" onClick={() => setMenu("")} />
          {menu === "edit" ? (
            <FinanceViewSettings
              page={page}
              tab={tab}
              counts={counts}
              columns={header}
              prefs={prefs}
              setPrefs={(change) => setPrefs((p) => ({ ...p, ...change }))}
              sort={sort}
              setSort={setSort}
              pickTab={(name) => {
                setTab(name);
                setSelected([]);
              }}
              close={() => setMenu("")}
              copy={() =>
                void navigator.clipboard
                  ?.writeText(location.href)
                  .then(() => setNotice({ text: "Link copied" }))
              }
              exportRows={() => exportRows()}
            />
          ) : (
            <div
              role="dialog"
              aria-label={
                menu === "filter" ? "Filter invoices" : menu === "calc" ? "Calculate" : header[column]
              }
              className="ac-fi-menu"
              style={{ left: coords.x, top: coords.y }}
            >
              {menu === "filter" ? (
                <>
                  <label>
                    <Search size={14} />
                    <input
                      autoFocus
                      placeholder="Search filters"
                      aria-label="Search filters"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                    />
                  </label>
                  {[
                    ["Where it came from", origins],
                    ["How late", ageLabels],
                    ["Customer", customers.map((c) => c.name)],
                  ].map(([title, options]) => (
                    <section key={String(title)}>
                      <h3>{title}</h3>
                      {(options as string[])
                        .filter((x) => x.toLowerCase().includes(menuSearch.toLowerCase()))
                        .map((x) => (
                          <button
                            key={x}
                            aria-pressed={filters.includes(x)}
                            onClick={() => toggleFilter(x)}
                          >
                            {x}
                            <span>
                              {filters.includes(x) ? (
                                <Check size={13} />
                              ) : (
                                customers.find((c) => c.name === x)?.count
                              )}
                            </span>
                          </button>
                        ))}
                    </section>
                  ))}
                </>
              ) : menu === "columnFilter" ? (
                <>
                  <label>
                    <Search size={14} />
                    <input
                      autoFocus
                      aria-label={"Filter " + header[column]}
                      placeholder={"Filter " + header[column]}
                      value={columnFilter?.index === column ? columnFilter.value : ""}
                      onChange={(e) =>
                        setColumnFilter(e.target.value ? { index: column, value: e.target.value } : null)
                      }
                    />
                  </label>
                  <button
                    onClick={() => {
                      setColumnFilter(null);
                      setMenu("");
                    }}
                  >
                    Clear
                  </button>
                  <button onClick={() => setMenu("")}>Done</button>
                </>
              ) : menu === "column" ? (
                <>
                  {[
                    "Ascending",
                    "Descending",
                    "No sorting",
                    "Filter column",
                    ...(column > (page === "invoices" ? 2 : 1)
                      ? [
                          "Move right",
                          "Move left",
                          "Move to right end",
                          "Move to left end",
                          "Hide column",
                        ]
                      : []),
                  ].map((x, n) => (
                    <button
                      key={x}
                      onClick={() => {
                        if (x === "Filter column") {
                          setMenu("columnFilter");
                          return;
                        }
                        if (x.startsWith("Move")) reorderColumn(x);
                        else if (x === "Hide column")
                          setPrefs((p) => ({ ...p, hidden: [...new Set([...p.hidden, column])] }));
                        else if (x === "No sorting") setSort(null);
                        else setSort({ n: column, up: n === 0 });
                        setMenu("");
                      }}
                    >
                      {x}
                    </button>
                  ))}
                </>
              ) : (
                ["None", "Count", "Sum", "Average"].map((x) => (
                  <button key={x} onClick={() => calc(x)}>
                    {x}
                  </button>
                ))
              )}
            </div>
          )}
        </>
      )}
      {wizard && (
        <InvoiceWizard
          number={nextNumber(state)}
          initialCustomer={query.customer}
          close={() => setWizard(false)}
          write={(i) => {
            setWizard(false);
            setInvoice(i);
          }}
        />
      )}
      {invoice && (
        <InvoiceSheet
          key={invoice.id}
          invoice={invoice}
          patch={(changes) => setInvoice((i) => (i ? { ...i, ...changes } : null))}
          close={closeSheet}
          action={changeInvoice}
        />
      )}
      {stripe && (
        <AppDetails
          app={applications.find((a) => a.name === "Stripe MCP")!}
          initialConnect={false}
          onClose={() => setStripe(false)}
          onOpenChat={(title) => router.push("/?ask=" + encodeURIComponent(title))}
        />
      )}
      {confirmDelete && invoice && (
        <CommDialog title="Delete invoice?" onClose={() => setConfirmDelete(false)}>
          <p className="ac-fi-confirm">Delete {invoice.number}?</p>
          <footer>
            <button className="ac-comm-btn" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
            <button
              className="ac-comm-btn ac-comm-black"
              onClick={() => {
                updateFinance((s) => ({ ...s, deleted: [...new Set([...s.deleted, invoice.id])] }));
                closeSheet();
                setNotice({ text: "Invoice deleted" });
              }}
            >
              Delete
            </button>
          </footer>
        </CommDialog>
      )}
      {notice && (
        <div role="status" className="ac-fi-toast">
          <Check size={15} />
          {notice.text}
          {notice.href && <Link href={notice.href}>Open</Link>}
          <button aria-label="Dismiss" onClick={() => setNotice(null)}>
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
