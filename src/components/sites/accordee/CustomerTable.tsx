"use client";

import { useMemo, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Filter } from "lucide-react";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import {
  columns,
  valuesFor,
  type Customer,
  type CustomerView,
} from "./customer-model";
import type { WorkspaceView, ViewPart, ViewElement } from "./catalog-types";
import seeds from "./customer-records.json";
import { CustomerRating, CustomerTags } from "./CustomerModes";

export function partsWith(
  view: WorkspaceView,
  condition: (part: ViewElement) => boolean,
) {
  const output: ViewElement[] = [];
  const walk = (part: ViewPart) => {
    if (typeof part === "string") return;
    if (condition(part)) output.push(part);
    else (part.slice(1) as ViewPart[]).forEach(walk);
  };
  view.body.forEach(walk);
  return output;
}
const widths = [
  266, 293, 221, 195, 217, 296, 195, 260, 210, 180, 180, 220, 230, 250,
];
const seedById = new Map(seeds.map((c) => [c.id, c]));
type Props = {
  original: WorkspaceView;
  view: CustomerView;
  customers: Customer[];
  selected: string[];
  select: (ids: string[]) => void;
  open: (id: string) => void;
  change: (p: Partial<CustomerView>) => void;
  filterColumn: (key: keyof Customer) => void;
};
function modifiedValue(c: Customer, key: keyof Customer) {
  if (key === "name")
    return (
      <span className="ac-cust-cell-name">
        <i className={"ac-customer-logo mesh-" + c.mesh} />
        {c.name}
      </span>
    );
  if (key === "tags") return <CustomerTags tags={c.tags} />;
  if (key === "growth") return <CustomerRating customer={c} />;
  if (key === "email" && c.email)
    return <a href={"mailto:" + c.email}>{c.email}</a>;
  if (key === "website" && c.website)
    return (
      <a
        target="_blank"
        rel="noreferrer"
        href={
          /^https?:\/\//i.test(c.website) ? c.website : "https://" + c.website
        }
      >
        {c.website}
      </a>
    );
  const value = c[key];
  return Array.isArray(value) ? value.join(", ") : value || "—";
}
export function CustomerTable({
  original,
  view,
  customers,
  selected,
  select,
  open,
  change,
  filterColumn,
}: Props) {
  const byId = useMemo(
    () =>
      new Map(
        partsWith(
          original,
          (n) =>
            original.elements[n[0]].tag === "tr" &&
            !!original.elements[n[0]].props?.["data-record-id"],
        ).map((n) => [
          String(original.elements[n[0]].props?.["data-record-id"]),
          n,
        ]),
      ),
    [original],
  );
  const headings = useMemo(
    () =>
      partsWith(original, (n) => original.elements[n[0]].tag === "th").slice(2),
    [original],
  );
  const [menu, setMenu] = useState<{
    key: keyof Customer;
    x: number;
    y: number;
  } | null>(null);
  const [calc, setCalc] = useState<Record<string, number>>({});
  const [hiddenGroup, setHiddenGroup] = useState<string[]>([]);
  const visible = columns.filter((c) => !view.hidden.includes(c.key));
  const ids = customers.map((c) => c.id);
  const all = ids.length > 0 && ids.every((id) => selected.includes(id));
  function width(key: keyof Customer) {
    const i = columns.findIndex((c) => c.key === key);
    return (
      view.widths?.[key] ??
      Math.round(
        widths[i] *
          (view.width === "Compact" ? 0.79 : view.width === "Wide" ? 1.24 : 1),
      )
    );
  }
  function resize(e: PointerEvent<HTMLElement>, key: keyof Customer) {
    e.stopPropagation();
    e.preventDefault();
    const start = e.clientX,
      w = width(key);
    const col = e.currentTarget
      .closest("table")
      ?.querySelector<HTMLElement>(`col[data-key="${key}"]`);
    let last = w;
    const move = (ev: globalThis.PointerEvent) => {
      last = Math.max(76, Math.min(680, w + ev.clientX - start));
      if (col) col.style.width = last + "px";
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      change({ widths: { ...view.widths, [key]: last } });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }
  const cell = (c: Customer, key: keyof Customer, i: number) => {
    const src = byId.get(c.id),
      td = src?.[columns.findIndex((col) => col.key === key) + 3],
      seed = seedById.get(c.id);
    const same =
      seed &&
      JSON.stringify(c[key]) === JSON.stringify(seed[key]) &&
      (key !== "growth" || c.rating === seed.rating) &&
      (key !== "name" || c.mesh === seed.mesh);
    return (
      <td
        key={key}
        data-col={key === "name" ? "company" : key}
        className={i === 0 ? "stick stick-edge" : undefined}
        style={i === 0 ? { left: 84 } : undefined}
      >
        {same && Array.isArray(td) ? (
          <WorkspaceBlocks view={original} parts={td.slice(1) as ViewPart[]} />
        ) : (
          modifiedValue(c, key)
        )}
      </td>
    );
  };
  const row = (c: Customer, index: number) => (
    <tr
      key={c.id}
      data-record-id={c.id}
      tabIndex={0}
      data-selected={selected.includes(c.id) || undefined}
      onClick={(e) => {
        if (e.target instanceof Element && !e.target.closest("button,input,a"))
          open(c.id);
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && e.key === "Enter") open(c.id);
      }}
    >
      <td className="stick" style={{ left: 0 }}>
        <input
          type="checkbox"
          className="crm-check"
          aria-label={"Select row " + (index + 1)}
          checked={selected.includes(c.id)}
          onChange={() =>
            select(
              selected.includes(c.id)
                ? selected.filter((id) => id !== c.id)
                : [...selected, c.id],
            )
          }
        />
      </td>
      <td
        className="stick text-center text-label font-light text-textMuted tabular-nums"
        style={{ left: 40 }}
      >
        {index + 1}
      </td>
      {visible.map((col, i) => cell(c, col.key, i))}
    </tr>
  );
  function calculation(key: keyof Customer) {
    const mode = calc[key] || 0;
    if (!mode) return "Calculate";
    const values = customers.map((c) => String(c[key] || "")).filter(Boolean);
    if (mode === 1) return "Count " + values.length;
    if (key !== "amount" && key !== "growth")
      return "Unique " + new Set(values).size;
    const numbers = values
        .map((v) => Number.parseFloat(v.replace(/[^\d.-]/g, "")))
        .filter(Number.isFinite),
      sum = numbers.reduce((a, b) => a + b, 0);
    const value = mode === 2 ? sum : sum / Math.max(numbers.length, 1);
    return (
      (mode === 2 ? "Sum " : "Average ") +
      (key === "amount" ? "$" : "") +
      value.toLocaleString("en-US", { maximumFractionDigits: 2 }) +
      (key === "growth" ? "%" : "")
    );
  }
  const groups =
    view.group === "None"
      ? []
      : [...new Set(customers.flatMap((c) => valuesFor(c, view.group)))];
  return (
    <div className="crm-scroll ac-customer-grid" data-row-height={view.height}>
      <div className="flex min-h-full flex-col">
        <table
          className="crm-table w-full"
          aria-label="Customers"
          data-compact-mobile=""
        >
          <colgroup>
            <col style={{ width: 40 }} />
            <col style={{ width: 44 }} />
            {visible.map((c) => (
              <col
                key={c.key}
                data-key={c.key}
                style={{ width: width(c.key) }}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="stick" style={{ left: 0 }}>
                <input
                  className="crm-check"
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={all}
                  ref={(el) => {
                    if (el)
                      el.indeterminate =
                        !all && ids.some((id) => selected.includes(id));
                  }}
                  onChange={() =>
                    select(
                      all
                        ? selected.filter((id) => !ids.includes(id))
                        : [...new Set([...selected, ...ids])],
                    )
                  }
                />
              </th>
              <th
                className="stick"
                style={{ left: 40 }}
                aria-label="Row number"
              >
                #
              </th>
              {visible.map((c, i) => (
                <th
                  key={c.key}
                  scope="col"
                  className={i === 0 ? "stick stick-edge" : ""}
                  style={i === 0 ? { left: 84 } : undefined}
                  aria-sort={
                    view.sort === c.key
                      ? view.asc
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  <button
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setMenu({
                        key: c.key,
                        x: Math.max(5, Math.min(innerWidth - 180, r.left)),
                        y: r.bottom + 3,
                      });
                    }}
                  >
                    {Array.isArray(headings[columns.indexOf(c)]?.[1]) ? (
                      <WorkspaceBlocks
                        view={original}
                        parts={[headings[columns.indexOf(c)][1] as ViewPart]}
                      />
                    ) : (
                      c.name
                    )}
                    {view.sort === c.key &&
                      (view.asc ? (
                        <ArrowUp size={12} />
                      ) : (
                        <ArrowDown size={12} />
                      ))}
                  </button>
                  <span
                    role="separator"
                    aria-label={"Resize " + c.name}
                    className="ac-column-edge"
                    onDoubleClick={() =>
                      change({
                        widths: {
                          ...view.widths,
                          [c.key]: widths[columns.indexOf(c)],
                        },
                      })
                    }
                    onPointerDown={(e) => resize(e, c.key)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.length
              ? groups.map((g) => (
                  <CustomerGroup
                    key={g}
                    name={g}
                    count={
                      customers.filter((c) =>
                        valuesFor(c, view.group).includes(g),
                      ).length
                    }
                    span={visible.length + 2}
                    closed={hiddenGroup.includes(g)}
                    toggle={() =>
                      setHiddenGroup((old) =>
                        old.includes(g)
                          ? old.filter((x) => x !== g)
                          : [...old, g],
                      )
                    }
                  >
                    {customers
                      .filter((c) => valuesFor(c, view.group).includes(g))
                      .map(row)}
                  </CustomerGroup>
                ))
              : customers.map(row)}
            {!customers.length && (
              <tr data-empty="">
                <td colSpan={visible.length + 2}>
                  No customers match this view.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td />
              <td />
              {visible.map((c) => (
                <td key={c.key}>
                  <button
                    onClick={() =>
                      setCalc((old) => ({
                        ...old,
                        [c.key]:
                          ((old[c.key] || 0) + 1) %
                          (["amount", "growth"].includes(c.key) ? 4 : 3),
                      }))
                    }
                  >
                    {calculation(c.key)}
                  </button>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {menu && (
        <>
          <div
            className="ac-board-menu-cover"
            onPointerDown={() => setMenu(null)}
          />
          <div
            role="menu"
            className="ac-board-menu"
            style={{ left: menu.x, top: menu.y }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setMenu(null);
            }}
          >
            {[
              ["Ascending", true],
              ["Descending", false],
              ["No sorting", null],
            ].map(([name, asc]) => (
              <button
                role="menuitem"
                key={String(name)}
                onClick={() => {
                  change({
                    sort: asc === null ? "" : menu.key,
                    asc: asc === true,
                  });
                  setMenu(null);
                }}
              >
                {String(name)}
              </button>
            ))}
            <button
              role="menuitem"
              onClick={() => {
                filterColumn(menu.key);
                setMenu(null);
              }}
            >
              <Filter />
              Filter column
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function CustomerGroup({
  name,
  count,
  span,
  closed,
  toggle,
  children,
}: {
  name: string;
  count: number;
  span: number;
  closed: boolean;
  toggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <tr className="ac-table-group">
        <td colSpan={span}>
          <button onClick={toggle} aria-expanded={!closed}>
            <ChevronDown size={14} />
            {name} · {count}
          </button>
        </td>
      </tr>
      {!closed && children}
    </>
  );
}
