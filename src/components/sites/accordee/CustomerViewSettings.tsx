"use client";

import { useEffect, useState } from "react";
import { ArrowDown, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  columns,
  emptyFilter,
  ratingOptions,
  type Customer,
  type CustomerFilters,
  type CustomerView,
} from "./customer-model";

type SettingsProps = {
  view: CustomerView;
  customers: Customer[];
  visibleCount: number;
  onChange: (changes: Partial<CustomerView>) => void;
  onClose: () => void;
  duplicate: () => void;
  remove: () => void;
  copy: () => void;
  exportRows: () => void;
};
export const groupingOptions = [
  "None",
  "Tags",
  "Country",
  "Rating",
  "Employees",
  "Account owner",
  "Founder",
  "Founded year",
];
const rowSizes = [
  ["Compact", "More rows on screen"],
  ["Default", "Balanced for reading"],
  ["Comfortable", "Extra room around each row"],
];
const colSizes = [
  ["Compact", "Narrower columns, fewer scrolls"],
  ["Default", "Each column’s standard width"],
  ["Wide", "Roomier columns for long values"],
];

export function CustomerFiltersPanel({
  view,
  customers,
  visibleCount,
  onChange,
  done,
  compact = false,
}: Pick<SettingsProps, "view" | "customers" | "visibleCount" | "onChange"> & {
  done: () => void;
  compact?: boolean;
}) {
  const f = view.filter;
  const set = (value: Partial<CustomerFilters>) =>
    onChange({ filter: { ...f, ...value } });
  const choices = (
    label: string,
    key: "rating" | "tags" | "employees" | "founder",
    options: string[],
  ) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="ac-cust-pills">
        {options.map((option) => (
          <button
            key={option}
            aria-pressed={f[key].includes(option)}
            onClick={() =>
              set({
                [key]: f[key].includes(option)
                  ? f[key].filter((v) => v !== option)
                  : [...f[key], option],
              })
            }
          >
            {key === "rating" && (
              <i
                className="ac-filter-rating-dot"
                data-rating={option}
                aria-hidden="true"
              />
            )}
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const active =
    f.search ||
    f.rating.length ||
    f.tags.length ||
    f.founder.length ||
    f.employees.length ||
    f.growth !== "All" ||
    f.value;
  return (
    <div className="ac-cust-filter-body">
      {!compact && (
        <fieldset>
          <legend>Sort by</legend>
          <div className="ac-cust-sort">
            <select
              aria-label="Sort by"
              value={view.sort}
              onChange={(e) =>
                onChange({ sort: e.target.value as CustomerView["sort"] })
              }
            >
              <option value="">Default order</option>
              {columns.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
            {["A → Z", "Z → A"].map((s, i) => (
              <button
                key={s}
                aria-pressed={view.asc === (i === 0)}
                onClick={() =>
                  onChange({ sort: view.sort || "name", asc: i === 0 })
                }
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>Search</legend>
        <label className="ac-cust-search">
          <input
            aria-label="Search customers"
            type="search"
            placeholder="Company, founder, city or website"
            value={f.search}
            onChange={(e) => set({ search: e.target.value })}
          />
        </label>
      </fieldset>
      <fieldset>
        <legend>Growth</legend>
        <div className="ac-cust-pills">
          {["All", "Growing", "Declining"].map((v) => (
            <button
              key={v}
              aria-pressed={f.growth === v}
              onClick={() => set({ growth: v })}
            >
              {v}
            </button>
          ))}
        </div>
      </fieldset>
      {choices("Rating", "rating", ratingOptions)}
      {choices("Tags", "tags", [...new Set(customers.flatMap((c) => c.tags))])}
      {choices("Employees", "employees", [
        "1-10",
        "11-100",
        "100-199",
        "200-500",
        "500-1000",
      ])}
      {choices("Founder", "founder", [
        ...new Set(customers.map((c) => c.founder).filter(Boolean)),
      ])}
      {f.column && (
        <fieldset>
          <legend>{columns.find((c) => c.key === f.column)?.name}</legend>
          <input
            aria-label="Filter column"
            className="ac-cust-input"
            value={f.value || ""}
            onChange={(e) => set({ value: e.target.value })}
          />
        </fieldset>
      )}
      <footer>
        <span>
          Showing {visibleCount} of {customers.length}
        </span>
        {!!active && (
          <button onClick={() => onChange({ filter: { ...emptyFilter } })}>
            Clear
          </button>
        )}
        <button className="ac-cust-primary" onClick={done}>
          Done
        </button>
      </footer>
    </div>
  );
}

export function CustomerViewSettings(props: SettingsProps) {
  const { view, onChange, onClose } = props;
  const [page, setPage] = useState(""),
    [name, setName] = useState(view.name);
  const [width, setWidth] = useState(400);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (page) setPage("");
        else onClose();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [page, onClose]);
  const row = (label: string, value?: string, click = () => setPage(label)) => (
    <button key={label} onClick={click} className="ac-setting-option">
      <span>{label}</span>
      <span>
        {value}
        <ChevronRight size={14} />
      </span>
    </button>
  );
  const options = (
    pairs: string[][],
    value: string,
    choose: (value: string) => void,
  ) => (
    <div>
      {pairs.map(([label, description]) => (
        <button
          key={label}
          className="ac-cust-option"
          aria-pressed={label === value}
          onClick={() => choose(label)}
        >
          <span>
            {label}
            {description && <small>{description}</small>}
          </span>
          {label === value && <Check size={15} />}
        </button>
      ))}
    </div>
  );
  const change = (value: Partial<CustomerView>) => {
    onChange(value);
    setPage("");
  };
  return (
    <aside
      role="dialog"
      aria-label="Manage View"
      className="ac-customer-drawer"
      style={{ width }}
    >
      <span
        className="ac-drawer-edge"
        role="separator"
        aria-label="Resize drawer"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onDoubleClick={() => setWidth(400)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            setWidth(Math.min(740, Math.max(320, innerWidth - e.clientX)));
        }}
      />
      <header>
        {page && (
          <button onClick={() => setPage("")}>
            <ChevronLeft size={15} />
            Back
          </button>
        )}
        <strong>{page ? "Edit " + page : "Manage View"}:</strong>
        <button aria-label="Close" onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="ac-cust-settings-body">
        {!page ? (
          <>
            {row("Name", view.name, () => {
              setName(view.name);
              setPage("Name");
            })}
            {row("Share View", view.share)}
            {row("Copy Link", undefined, props.copy)}
            <hr />
            {row("Overview Cards", view.overview ? "Show" : "Hide")}
            {row("Row Height", view.height)}
            {row("Column Width", view.width)}
            {row("Reset Column Width", undefined, () =>
              onChange({ width: "Default", widths: {} }),
            )}
            {row(
              "Columns",
              view.hidden.length
                ? String(columns.length - view.hidden.length) + " shown"
                : "Show All",
            )}
            <hr />
            {row(
              "Filter",
              JSON.stringify(view.filter) === JSON.stringify(emptyFilter)
                ? "None"
                : "Active",
            )}
            {row(
              "Sort",
              columns.find((v) => v.key === view.sort)?.name || "None",
            )}
            {row("Group", view.group)}
            <hr />
            {row("Duplicate View", undefined, props.duplicate)}
            {row("Export Table", undefined, props.exportRows)}
            {row("Remove View", undefined, () => setPage("Remove View"))}
          </>
        ) : page === "Name" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) change({ name: name.trim() });
            }}
          >
            <label>
              View name
              <input
                className="ac-cust-input"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <footer>
              <button type="button" onClick={() => setPage("")}>
                Cancel
              </button>
              <button disabled={!name.trim()} className="ac-cust-primary">
                Save
              </button>
            </footer>
          </form>
        ) : page === "Columns" ? (
          <>
            <div className="ac-cust-columns-summary">
              <span>
                {view.hidden.length
                  ? columns.length - view.hidden.length + " columns shown"
                  : "All columns shown"}
              </span>
              <button
                onClick={() =>
                  onChange({
                    hidden: view.hidden.length
                      ? []
                      : columns.map((c) => c.key).filter((k) => k !== "name"),
                  })
                }
              >
                {view.hidden.length ? "Select all" : "Deselect all"}
              </button>
            </div>
            {columns.map((c) => (
              <label className="ac-cust-column-toggle" key={c.key}>
                <span>{c.name}</span>
                <input
                  type="checkbox"
                  checked={!view.hidden.includes(c.key)}
                  disabled={c.key === "name"}
                  onChange={() =>
                    onChange({
                      hidden: view.hidden.includes(c.key)
                        ? view.hidden.filter((k) => k !== c.key)
                        : [...view.hidden, c.key],
                    })
                  }
                />
              </label>
            ))}
          </>
        ) : page === "Filter" ? (
          <CustomerFiltersPanel {...props} done={() => setPage("")} compact />
        ) : page === "Sort" ? (
          <>
            <h3>Sort by</h3>
            {options(
              [
                ["Default"],
                ...columns
                  .filter(
                    (c) =>
                      !["tags", "social", "email", "website"].includes(c.key),
                  )
                  .map((c) => [c.name]),
              ],
              columns.find((c) => c.key === view.sort)?.name || "Default",
              (name) =>
                onChange({
                  sort: columns.find((c) => c.name === name)?.key || "",
                }),
            )}
            <h3>Direction</h3>
            <button
              className="ac-cust-option"
              disabled={!view.sort}
              onClick={() => onChange({ asc: !view.asc })}
            >
              <ArrowDown size={14} />
              {view.asc ? "Ascending" : "Descending"}
            </button>
          </>
        ) : page === "Group" ? (
          options(
            groupingOptions.map((v) => [v]),
            view.group,
            (group) => change({ group }),
          )
        ) : page === "Share View" ? (
          options(
            [
              ["Private", "Only you can see this view"],
              ["Workspace", "Everyone in the workspace can use it"],
            ],
            view.share,
            (share) => change({ share }),
          )
        ) : page === "Row Height" ? (
          options(rowSizes, view.height, (height) => change({ height }))
        ) : page === "Column Width" ? (
          options(colSizes, view.width, (width) =>
            change({ width, widths: {} }),
          )
        ) : page === "Overview Cards" ? (
          options(
            [["Show"], ["Hide"]],
            view.overview ? "Show" : "Hide",
            (value) => change({ overview: value === "Show" }),
          )
        ) : page === "Remove View" ? (
          <>
            <p>Remove {view.name}?</p>
            <footer>
              <button onClick={() => setPage("")}>Cancel</button>
              <button onClick={props.remove}>Remove View</button>
            </footer>
          </>
        ) : null}
      </div>
    </aside>
  );
}

export async function copyCustomerText(value: string) {
  if (navigator.clipboard) await navigator.clipboard.writeText(value);
}
