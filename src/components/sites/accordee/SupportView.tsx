"use client";

import {
  createElement,
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Check, ChevronRight, Search } from "lucide-react";
import {
  partText,
  type ElementDesign,
  type ViewPart,
  type WorkspaceView,
} from "./catalog-types";
import "./support.css";

export const childParts = (part: ViewPart) =>
  Array.isArray(part) ? (part.slice(1) as ViewPart[]) : [];
export function findParts(
  view: WorkspaceView,
  parts: ViewPart[],
  predicate: (el: ElementDesign, part: ViewPart) => boolean,
): ViewPart[] {
  return parts.flatMap((part) =>
    typeof part === "string"
      ? []
      : [
          ...(predicate(view.elements[part[0]], part) ? [part] : []),
          ...findParts(view, childParts(part), predicate),
        ],
  );
}
export function replaceText(
  part: ViewPart,
  from: string,
  to: string,
): ViewPart {
  if (typeof part === "string") return part === from ? to : part;
  return [
    part[0],
    ...childParts(part).map((child) => replaceText(child, from, to)),
  ];
}
export type ViewOverride = (
  node: ViewPart,
  design: ElementDesign,
  children: () => ReactNode,
  props: Record<string, unknown>,
) => ReactNode | undefined;
const voidTags = new Set(["img", "input", "br", "col", "hr", "source", "wbr"]);
export function SupportView({
  view,
  parts = view.body,
  override,
}: {
  view: WorkspaceView;
  parts?: ViewPart[];
  override?: ViewOverride;
}) {
  function render(part: ViewPart, key: number): ReactNode {
    if (typeof part === "string") return part;
    const d = view.elements[part[0]];
    if (!d) return null;
    const props: Record<string, unknown> = { ...d.props };
    if (d.className) props.className = d.className;
    if (d.tag === "input" || d.tag === "textarea") {
      if (props.value !== undefined) {
        props.defaultValue = props.value;
        delete props.value;
      }
      if (props.checked !== undefined) {
        props.defaultChecked = props.checked;
        delete props.checked;
      }
    }
    if (props.contentEditable) props.suppressContentEditableWarning = true;
    const children = () => childParts(part).map(render);
    const node = override?.(part, d, children, props);
    if (node !== undefined) return <Fragment key={key}>{node}</Fragment>;
    if (d.tag === "icon") {
      const symbol = props.symbol;
      delete props.symbol;
      return createElement(
        "svg",
        { ...props, key },
        <use href={"/sites/accordee/symbols.svg#" + symbol} />,
      );
    }
    return createElement(
      d.tag,
      { ...props, key },
      ...(voidTags.has(d.tag) ? [] : [children()]),
    );
  }
  return <>{parts.map(render)}</>;
}
export type MenuPosition = { key: string; left: number; top: number };
export function positionMenu(
  key: string,
  target: Element,
  width = 240,
): MenuPosition {
  const r = target.getBoundingClientRect();
  return {
    key,
    left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
    top: Math.min(r.bottom + 4, window.innerHeight - 120),
  };
}
export type MenuItem = {
  label: string;
  detail?: string;
  active?: boolean;
  arrow?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  onClick: () => void;
  onHover?: () => void;
};
export function SupportMenu({
  id,
  menu,
  title,
  items,
  onClose,
  search,
  children,
  width = 240,
}: {
  id?: string;
  menu: MenuPosition;
  title?: string;
  items?: MenuItem[];
  onClose: () => void;
  search?: string;
  children?: ReactNode;
  width?: number;
}) {
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const selected = items?.filter((i) =>
    (i.label + " " + (i.detail || ""))
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <button
        className="ac-support-under"
        aria-label="Close menu"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />
      <div
        id={id}
        ref={ref}
        className="ac-support-menu"
        role="menu"
        style={{
          left: menu.left,
          top: menu.top,
          width,
          maxHeight: "min(360px, calc(100dvh - " + (menu.top + 8) + "px))",
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {title && <small>{title}</small>}
        {search && (
          <label>
            <Search size={14} />
            <input
              autoFocus
              placeholder={search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
        {children}
        {selected?.map((item) => (
          <button
            key={item.label}
            role="menuitem"
            disabled={item.disabled}
            data-danger={item.danger || undefined}
            onMouseEnter={item.onHover}
            onClick={item.onClick}
          >
            {item.icon}
            <span>
              {item.label}
              {item.detail && <em>{item.detail}</em>}
            </span>
            {item.active && <Check size={14} />}{" "}
            {item.arrow && <ChevronRight size={14} />}
          </button>
        ))}
        {search && selected?.length === 0 && <em>No results</em>}
      </div>
    </>
  );
}
export type GridItem = { id: string; cells: string[] };
export function CollectionView({
  view,
  items,
  onOpen,
  onButton,
  onSearch,
  search,
  override,
  hidden = [],
  selected = [],
  onSelect,
  onSort,
  alternate,
}: {
  view: WorkspaceView;
  items: GridItem[];
  onOpen: (id: string) => void;
  onButton: (label: string, button: HTMLElement, event: MouseEvent) => void;
  onSearch: (value: string) => void;
  search: string;
  override?: ViewOverride;
  hidden?: number[];
  selected?: string[];
  onSelect?: (id: string) => void;
  onSort?: (index: number) => void;
  alternate?: ReactNode;
}) {
  const [countedColumns, setCountedColumns] = useState<number[]>([]);
  const tableRows = findParts(
    view,
    view.body,
    (d) => d.tag === "tr" && !!d.props?.["data-record-id"],
  );
  const mapped = new Map(
    tableRows.map((r) => [
      Array.isArray(r)
        ? String(view.elements[r[0]].props?.["data-record-id"])
        : "",
      r,
    ]),
  );
  const pool = new Map<string, ViewPart>();
  for (const row of tableRows)
    childParts(row).forEach((cell, i) =>
      pool.set(i + "|" + partText(cell), cell),
    );
  const first = tableRows[0];
  const header = findParts(view, view.body, (d) => d.tag === "thead")[0];
  const headings = header ? childParts(childParts(header)[0]) : [];
  const footRows = findParts(
    view,
    view.body,
    (d) => d.tag === "tr" && !d.props?.["data-record-id"],
  );
  const draw: ViewOverride = (part, d, children, props) => {
    if (d.tag === "tbody" && first) {
      return (
        <tbody>
          {items.map((item, idx) => {
            const src = mapped.get(item.id) || first;
            const cells = childParts(src);
            return (
              <tr
                key={item.id}
                tabIndex={0}
                data-record-id={item.id}
                data-selected={selected.includes(item.id)}
                onClick={() => onOpen(item.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget)
                    onOpen(item.id);
                }}
              >
                {item.cells.map((value, i) => {
                  if (hidden.includes(i)) return null;
                  const old = cells[i];
                  if (!old) return null;
                  const v = i === (onSelect ? 1 : 0) ? String(idx + 1) : value;
                  let cell = pool.get(i + "|" + v) ?? old;
                  if (partText(cell) !== v)
                    cell = replaceText(cell, partText(cell), v);
                  if (onSelect && i === 0) {
                    const design = Array.isArray(old)
                      ? view.elements[old[0]]
                      : undefined;
                    return (
                      <td
                        key={i}
                        className={design?.className}
                        style={design?.props?.style as CSSProperties}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          className="crm-check"
                          type="checkbox"
                          aria-label={"Select " + item.id}
                          checked={selected.includes(item.id)}
                          onChange={() => onSelect(item.id)}
                        />
                      </td>
                    );
                  }
                  return <SupportView key={i} view={view} parts={[cell]} />;
                })}
              </tr>
            );
          })}
        </tbody>
      );
    }
    if (d.tag === "colgroup" || (d.tag === "tr" && footRows.includes(part))) {
      return createElement(
        d.tag,
        props,
        childParts(part).map((c, i) =>
          hidden.includes(i) ? null : (
            <SupportView
              key={i}
              view={view}
              parts={[c]}
              override={(p, e, k, a) => {
                if (e.tag === "th") {
                  a.onClick = () => onSort?.(i);
                  if (i === 0 && onSelect) delete a.onClick;
                }
                if (
                  e.tag === "input" &&
                  e.props?.type === "checkbox" &&
                  onSelect
                ) {
                  const allChecked =
                    items.length > 0 &&
                    items.every((item) => selected.includes(item.id));
                  delete a.defaultChecked;
                  a.checked = allChecked;
                  a.onChange = () => {
                    for (const item of items)
                      if (selected.includes(item.id) === allChecked)
                        onSelect(item.id);
                  };
                }
                if (e.tag === "button" && partText(p) === "Calculate") {
                  const enabled = countedColumns.includes(i);
                  a.onClick = () =>
                    setCountedColumns((old) =>
                      old.includes(i)
                        ? old.filter((col) => col !== i)
                        : [...old, i],
                    );
                  if (enabled) {
                    return (
                      <button {...a}>
                        <ChevronRight
                          size={12}
                          style={{ transform: "rotate(90deg)" }}
                        />
                        Count {items.length}
                      </button>
                    );
                  }
                }
                return override?.(p, e, k, a);
              }}
            />
          ),
        ),
      );
    }
    if (
      d.tag === "div" &&
      (d.className || "").startsWith("crm-scroll ") &&
      alternate
    )
      return alternate;
    if (d.tag === "table" && d.props?.["aria-label"] && alternate) return null;
    if (d.tag === "button") {
      props.onClick = (event: MouseEvent<HTMLElement>) => {
        event.stopPropagation();
        onButton(
          String(
            d.props?.["aria-label"] ?? (partText(part) || d.props?.title || ""),
          ),
          event.currentTarget,
          event,
        );
      };
    }
    if (
      d.tag === "input" &&
      String(d.props?.placeholder ?? "")
        .toLowerCase()
        .includes("search")
    ) {
      delete props.defaultValue;
      props.value = search;
      props.onChange = (e: React.ChangeEvent<HTMLInputElement>) =>
        onSearch(e.target.value);
    }
    if (d.tag === "th" && onSort)
      props.onClick = () => onSort(headings.indexOf(part));
    return override?.(part, d, children, props);
  };
  return <SupportView view={view} override={draw} />;
}
export function cssText(label: string) {
  return label.replace(/\s*\d+\s*$/, "").trim();
}
