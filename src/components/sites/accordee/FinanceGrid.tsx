"use client";

import { useMemo } from "react";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import {
  partText,
  type ElementDesign,
  type WorkspaceView,
  type ViewElement,
  type ViewPart,
} from "./catalog-types";

export type FinancePage = "invoices" | "transactions" | "balances";
export type FinanceRow = { id: string; cells: string[]; mesh?: string; status?: string };
type GridProps = {
  original: WorkspaceView;
  page: FinancePage;
  rows: FinanceRow[];
  tab: string;
  counts: Record<string, number>;
  metrics: Record<string, string>;
  hidden: number[];
  selected: string[];
  select: (id: string, value: boolean) => void;
  calculations: Record<number, string>;
  synced: boolean;
  hideSummary: boolean;
  width?: string;
  order?: number[];
};
const children = (node: ViewElement) => node.slice(1) as ViewPart[];
function lastText(node: ViewPart, value: string): ViewPart {
  if (typeof node === "string") return value;
  const list = children(node);
  if (!list.length) return [node[0], value];
  return [node[0], ...list.slice(0, -1), lastText(list.at(-1)!, value)];
}
function buildView(props: Omit<GridProps, "selected" | "select" | "hidden">) {
  const { original, rows, tab, counts, metrics, page, calculations, synced, hideSummary, width, order } =
    props;
  const scale = width === "Wide" ? 1.22 : width === "Compact" ? 0.82 : 1;
  const elements = original.elements.map((d) => {
      const style = d.props?.style;
      if (scale === 1 || typeof style !== "object") return d;
      const prop = d.tag === "col" ? "width" : d.tag === "table" ? "minWidth" : "";
      if (!prop || !style[prop]) return d;
      const pixels = parseFloat(style[prop]);
      if (pixels <= 44) return d;
      return {
        ...d,
        props: { ...d.props, style: { ...style, [prop]: Math.round(pixels * scale) + "px" } },
      };
    }),
    root = original.body[0] as ViewElement;
  const reorder = (items: ViewPart[]) =>
    order?.length === items.length ? order.map((i) => items[i]) : items;
  const design = (item: ElementDesign) => elements.push(item) - 1;
  const find = (node: ViewPart, target: (item: ElementDesign) => boolean): ViewElement | null => {
    if (typeof node === "string") return null;
    if (target(elements[node[0]])) return node;
    for (const child of children(node)) {
      const hit = find(child, target);
      if (hit) return hit;
    }
    return null;
  };
  const seedBody = find(root, (d) => d.tag === "tbody");
  const seedRows = new Map<string, ViewElement>();
  for (const n of seedBody ? children(seedBody) : [])
    if (typeof n !== "string") seedRows.set(String(elements[n[0]].props?.["data-record-id"]), n);
  const statuses = new Map<string, ViewElement>();
  if (page === "invoices")
    for (const n of seedRows.values()) statuses.set(partText(n[5] as ViewPart), n);
  const samples = [...seedRows.values()];
  function renderRow(row: FinanceRow, index: number): ViewElement {
    const originalRow = seedRows.get(row.id);
    const source = originalRow || statuses.get(row.status || "") || statuses.get("Sent") || samples[0];
    const base = elements[source[0]];
    const head = originalRow
      ? source[0]
      : design({ ...base, props: { ...base.props, "data-record-id": row.id } });
    const cells = children(source).map((cell, n) => {
      let content = cell;
      if (typeof content === "string") return content;
      if (page === "invoices" && n === 0) {
        const check = content[1] as ViewElement,
          button = elements[check[0]];
        return [
          content[0],
          [design({ ...button, props: { ...button.props, "aria-label": "Select row " + (index + 1) } })],
        ] as ViewElement;
      }
      if (page === "invoices" && n === 4 && row.status && row.status !== partText(content)) {
        const matched = statuses.get(row.status);
        if (matched) content = matched[5] as ViewElement;
        else
          return [
            content[0],
            [design({ tag: "span", className: "ac-fi-status" }), row.status],
          ] as ViewElement;
      }
      if (page === "invoices" && n === 3 && row.mesh) {
        const wrap = content[1] as ViewElement,
          avatar = wrap?.[1] as ViewElement | undefined;
        if (avatar && elements[avatar[0]].className?.includes("mesh-"))
          content = [
            content[0],
            [
              wrap[0],
              [
                design({
                  ...elements[avatar[0]],
                  className: elements[avatar[0]].className!.replace(/mesh-g\d+/, row.mesh),
                }),
              ],
              ...children(wrap).slice(1),
            ],
          ];
      }
      const str = row.cells[n] ?? "—";
      return partText(content) === str ? content : lastText(content, str);
    });
    return [head, ...reorder(cells)];
  }
  const active = find(root, (d) => d.props?.role === "tab" && d.props?.["aria-selected"] === "true");
  const idle = find(root, (d) => d.props?.role === "tab" && d.props?.["aria-selected"] === "false");
  let calcIndex = page === "invoices" ? 2 : 1;
  function walk(node: ViewPart, summary = false): ViewPart {
    if (typeof node === "string")
      return (
        (summary ? metrics[node] : undefined) ??
        (synced && node === "Synced 12 min ago" ? "Synced just now" : node)
      );
    const props = elements[node[0]],
      items = children(node);
    if (node === seedBody) return [node[0], ...rows.map(renderRow)];
    if (props.props?.role === "tab" && active && idle) {
      const name = partText(items[0]),
        chosen = name === tab,
        base = elements[(chosen ? active : idle)[0]];
      return [
        design({
          ...props,
          className: base.className,
          props: { ...props.props, "aria-selected": String(chosen) },
        }),
        items[0],
        lastText(items[1], String(counts[name] ?? partText(items[1]))),
      ];
    }
    if (props.tag === "button" && partText(node) === "Calculate") {
      const v = calculations[calcIndex++];
      return v ? lastText(node, v) : node;
    }
    if (node === root[root.length - 2] && hideSummary)
      return [design({ tag: "div", className: "hidden" })];
    const displayed = items.map((n) => walk(n, summary || node === root[root.length - 2]));
    return [
      node[0],
      ...(props.tag === "tr" || props.tag === "colgroup" ? reorder(displayed) : displayed),
    ];
  }
  return { ...original, elements, body: [walk(root)] };
}
export function FinanceGrid({ selected, select, hidden, ...props }: GridProps) {
  const { original, page, rows, tab, counts, metrics, calculations, synced, hideSummary, width, order } =
    props;
  const view = useMemo(
    () =>
      buildView({
        original,
        page,
        rows,
        tab,
        counts,
        metrics,
        calculations,
        synced,
        hideSummary,
        width,
        order,
      }),
    [original, page, rows, tab, counts, metrics, calculations, synced, hideSummary, width, order],
  );
  const hiddenPositions = order ? order.flatMap((n, pos) => (hidden.includes(n) ? [pos] : [])) : hidden;
  return (
    <WorkspaceBlocks
      view={view}
      table={{ filter: "", sort: null, extras: [], hidden: hiddenPositions, selected, onSelect: select }}
    />
  );
}
