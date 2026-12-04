"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { FinancePage } from "./FinanceGrid";
export type FinancePreferences = {
  hidden: number[];
  compact: boolean;
  hideSummary: boolean;
  height?: string;
  width?: string;
  order?: number[];
};
type Props = {
  page: FinancePage;
  tab: string;
  counts: Record<string, number>;
  columns: string[];
  prefs: FinancePreferences;
  setPrefs: (v: Partial<FinancePreferences>) => void;
  sort: { n: number; up: boolean } | null;
  setSort: (sort: { n: number; up: boolean } | null) => void;
  pickTab: (name: string) => void;
  close: () => void;
  copy: () => void;
  exportRows: () => void;
};
const tabNotes: Record<string, string> = {
  All: "Every invoice",
  Drafts: "Written, not sent yet",
  Sent: "Waiting for payment, not due yet",
  Overdue: "Past the due date",
  Paid: "Paid in full",
  Upcoming: "The next bill of each live contract",
};
const sizes = {
  height: [
    ["Compact", "More rows on screen"],
    ["Default", "Balanced for reading"],
    ["Comfortable", "Extra room around each row"],
  ],
  width: [
    ["Compact", "Narrower columns, fewer scrolls"],
    ["Default", "Each column’s standard width"],
    ["Wide", "Roomier columns for long values"],
  ],
};
export function FinanceViewSettings({
  page,
  tab,
  counts,
  columns,
  prefs,
  setPrefs,
  sort,
  setSort,
  pickTab,
  close,
  copy,
  exportRows,
}: Props) {
  const [panel, setPanel] = useState("");
  const first = page === "invoices" ? 2 : 1;
  const chosenSort = sort
    ? columns[sort.n]
    : page === "invoices"
      ? "Needs attention"
      : page === "transactions"
        ? "Date"
        : "Outstanding";
  const cols = columns.map((label, index) => ({ label, index })).slice(first);
  const row = (key: string, value = "", act = () => setPanel(key)) => (
    <button type="button" key={key} className="ac-fi-setting" onClick={act}>
      <span>{key}</span>
      <small>
        {value}
        <ChevronRight size={14} />
      </small>
    </button>
  );
  const options = (entries: string[][], current: string, apply: (v: string) => void) =>
    entries.map(([label, detail]) => (
      <button
        className="ac-fi-setting"
        aria-pressed={current === label}
        key={label}
        onClick={() => apply(label)}
      >
        <span>
          {label}
          {detail && <small>{detail}</small>}
        </span>
        {current === label && <Check size={14} />}
      </button>
    ));
  const assign = (patch: Partial<FinancePreferences>) => {
    setPrefs(patch);
    setPanel("");
  };
  const sortLabels: Record<string, string> =
    page === "invoices"
      ? {
          Default: "",
          "Issue date": "Issued",
          "Due date": "Due",
          Amount: "Amount",
          Customer: "Customer",
          "Needs attention": "",
        }
      : Object.fromEntries([["Default", ""], ...cols.map((c) => [c.label, c.label])]);
  return (
    <aside className="ac-fi-manage" role="dialog" aria-label="Manage View">
      <header>
        {panel && (
          <button aria-label="Back" onClick={() => setPanel("")}>
            <ChevronLeft size={15} />
            Back
          </button>
        )}
        <b>{panel ? "Edit " + panel : "Manage View"}:</b>
        <button className="ac-comm-icon" aria-label="Close" onClick={close}>
          <X size={15} />
        </button>
      </header>
      <section>
        {!panel ? (
          <>
            {row("Copy Link", "", copy)}
            <hr />
            {row("Overview Cards", prefs.hideSummary ? "Hide" : "Show")}
            {row("Row Height", prefs.height || (prefs.compact ? "Compact" : "Default"))}
            {row("Column Width", prefs.width || "Default")}
            {row("Reset Column Width", "", () => setPrefs({ width: "Default" }))}
            {row(
              "Columns",
              prefs.hidden.length ? cols.length - prefs.hidden.length + " shown" : "Show All",
            )}
            <hr />
            {row("Filter", tab)}
            {row("Sort", chosenSort + (sort && !sort.up ? " ↓" : " ↑"))}
            <hr />
            {row("Export Table", "", exportRows)}
          </>
        ) : panel === "Row Height" ? (
          options(sizes.height, prefs.height || (prefs.compact ? "Compact" : "Default"), (height) =>
            assign({ height, compact: height === "Compact" }),
          )
        ) : panel === "Column Width" ? (
          options(sizes.width, prefs.width || "Default", (width) => assign({ width }))
        ) : panel === "Overview Cards" ? (
          options(
            [
              ["Show", "Key numbers above the list"],
              ["Hide", "More room for the list"],
            ],
            prefs.hideSummary ? "Hide" : "Show",
            (v) => assign({ hideSummary: v === "Hide" }),
          )
        ) : panel === "Filter" ? (
          options(
            Object.entries(counts).map(([name, count]) => [
              name,
              String(count) + (tabNotes[name] ? " · " + tabNotes[name] : ""),
            ]),
            tab,
            (v) => {
              pickTab(v);
              setPanel("");
            },
          )
        ) : panel === "Columns" ? (
          <>
            <button
              className="ac-fi-setting"
              onClick={() =>
                setPrefs({ hidden: prefs.hidden.length ? [] : cols.slice(1).map((c) => c.index) })
              }
            >
              <span>
                {prefs.hidden.length
                  ? cols.length - prefs.hidden.length + " columns shown"
                  : "All columns shown"}
              </span>
              <small>{prefs.hidden.length ? "Select all" : "Deselect all"}</small>
            </button>
            {cols.map((c) => (
              <label key={c.index}>
                {c.label}
                <input
                  aria-label={c.label}
                  type="checkbox"
                  disabled={c.index === first}
                  checked={!prefs.hidden.includes(c.index)}
                  onChange={() =>
                    setPrefs({
                      hidden: prefs.hidden.includes(c.index)
                        ? prefs.hidden.filter((n) => n !== c.index)
                        : [...prefs.hidden, c.index],
                    })
                  }
                />
              </label>
            ))}
          </>
        ) : (
          <>
            <h3>Sort by</h3>
            {options(
              Object.keys(sortLabels).map((label) => [label]),
              Object.keys(sortLabels).find((n) => sortLabels[n] === chosenSort) || chosenSort,
              (v) => {
                const col = columns.indexOf(sortLabels[v]);
                setSort(sortLabels[v] && col >= 0 ? { n: col, up: sort?.up ?? true } : null);
              },
            )}
            <h3>Direction</h3>
            <button
              className="ac-fi-setting"
              onClick={() =>
                setSort({
                  n:
                    sort?.n ??
                    columns.indexOf(
                      page === "invoices" ? "Issued" : page === "transactions" ? "Date" : "Outstanding",
                    ),
                  up: !(sort?.up ?? true),
                })
              }
            >
              <span>
                {sort?.up === false ? "Descending" : "Ascending"}
                <small>
                  {sort?.up === false ? "Largest or latest first" : "Smallest or earliest first"}
                </small>
              </span>
            </button>
          </>
        )}
      </section>
    </aside>
  );
}
