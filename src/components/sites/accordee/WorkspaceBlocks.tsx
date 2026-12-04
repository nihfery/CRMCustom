"use client";

import { createElement, Fragment, type ReactNode } from "react";
import { partText, type ElementDesign, type LocalRecord, type ViewPart, type WorkspaceView } from "./catalog-types";

export type TableControls = {
  filter: string;
  selected: string[];
  sort: { index: number; direction: number } | null;
  extras: LocalRecord[];
  extraCells?: Record<string,string[]>;
  hidden: number[];
  order?: Set<string>;
  onSelect: (key: string, checked: boolean) => void;
};

type RendererProps = {
  view: WorkspaceView;
  parts?: ViewPart[];
  table?: TableControls;
  cards?: Record<string, WorkspaceView>;
  replacements?: Partial<Record<"section" | "aside", WorkspaceView>>;
  detailSection?: { content: ReactNode; replace?: boolean };
  inlineField?: { label: string; input: ReactNode };
};

function cellValue(text: string) {
  const plain = text.replace(/[$,€£%]/g, "").trim();
  if (/^-?\d+(?:\.\d+)?$/.test(plain)) return Number(plain);
  if (/^[A-Z][a-z]{2,8} \d{1,2}, \d{4}/.test(plain)) return Date.parse(plain.replace(/(\d{4}).*$/, "$1"));
  return text.toLocaleLowerCase();
}

export function WorkspaceBlocks({ view, parts = view.body, table, replacements, cards, detailSection, inlineField }: RendererProps) {
  const replaced = new Set<string>();
  function walk(node: ViewPart, key: number, recordId?: string, grid = false): ReactNode {
    if (typeof node === "string") return node;
    const type = node[0];
    const children = node.slice(1) as ViewPart[];
    const design: ElementDesign | undefined = view.elements[type];
    if (!design) return null;
    const { tag, className } = design;
    const card = design.props?.["data-card"];
    if (typeof card === "string" && cards?.[card]) {
      return <WorkspaceBlocks key={key} view={cards[card]} table={table} />;
    }
    const props: Record<string, unknown> = { ...design.props, key };
    if (className) props.className = className;
    if (tag === "icon") {
      const symbol = String(props.symbol);
      delete props.symbol;
      return createElement("svg", props, <use href={`/sites/accordee/symbols.svg#${symbol}`} />);
    }
    if ((tag === "section" || tag === "aside") && replacements?.[tag] && !replaced.has(tag)) {
      const replacement = replacements[tag]!;
      const first = replacement.body[0];
      if (first && typeof first !== "string" && replacement.elements[first[0]].className === className) {
        replaced.add(tag);
        return <WorkspaceBlocks key={key} view={replacement} table={table} detailSection={detailSection} inlineField={inlineField} />;
      }
    }
    if (tag === "img" || tag === "input" || tag === "textarea" || tag === "select") {
      if (props.value !== undefined) { props.defaultValue = props.value; delete props.value; }
      if (props.checked !== undefined) { props.defaultChecked = props.checked; delete props.checked; }
      if (tag === "input" && props.type === "checkbox" && table && recordId) {
        const id = recordId;
        delete props.defaultChecked; props.checked = table.selected.includes(id);
        props.onChange = (e: React.ChangeEvent<HTMLInputElement>) => table.onSelect(id, e.target.checked);
      }
      if (props.contentEditable) props.suppressContentEditableWarning = true;
    }
    if (tag === "option") delete props.selected;
    if (tag === "select" && props.defaultValue === undefined) {
      const selected = children.find((child) => Array.isArray(child) && view.elements[child[0]].props?.selected);
      if (selected && Array.isArray(selected)) props.defaultValue = view.elements[selected[0]].props?.value ?? partText(selected);
    }
    if (props.contentEditable) props.suppressContentEditableWarning = true;
    if (props.popover) delete props.popover;
    if (tag === "table" && className?.includes("crm-table")) grid = true;
    let nodes = children;
    if (grid && table && (tag === "tr" || tag === "colgroup") && table.hidden.length) nodes = nodes.filter((_cell, index) => !table.hidden.includes(index));
    if (grid && table && tag === "tbody") {
      const query = table.filter.toLocaleLowerCase();
      nodes = children.filter((row) => {
        if (!Array.isArray(row)) return false;
        const id = String(view.elements[row[0]].props?.["data-record-id"] ?? "");
        if (id && table.extras.some(item=>item.id===id)) return false;
        return (!query || partText(row).toLocaleLowerCase().includes(query)) && (!table.order || table.order.has(id));
      });
      const sort = table.sort;
      if (sort) nodes = [...nodes].sort((a, b) => {
        const cell = (row: ViewPart) => Array.isArray(row) ? cellValue(partText(row[sort.index + 1] as ViewPart || "")) : "";
        const left = cell(a), right = cell(b);
        return (typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true })) * sort.direction;
      });
    }
    if (tag === "tr" && props["data-record-id"]) {
      recordId = String(props["data-record-id"]);
      if (table?.selected.includes(recordId)) props["data-selected"] = "true";
    }
    if (!nodes.length && ["img", "input", "br", "hr", "col", "source", "wbr"].includes(tag)) return createElement(tag, props);
    const contents = nodes.map((child, index) => walk(child, index, recordId, grid));
    if(inlineField && className?.startsWith("group flex min-h-9") && nodes[0] && partText(nodes[0])===inlineField.label){
      contents[1]=<Fragment key="field-editor">{inlineField.input}</Fragment>;
    }
    if(detailSection && tag==="section" && className?.includes("lg:overflow-y-auto") && className.includes("min-w-0")){
      if(detailSection.replace)contents.splice(1);
      contents.splice(1,0,<Fragment key="profile-records">{detailSection.content}</Fragment>);
    }
    if (grid && tag === "tbody" && table?.extras.length) {
      const count = Array.isArray(nodes[0]) ? nodes[0].length - 1 : 6;
      for (const item of [...table.extras].reverse()) {
        if (table.filter && !JSON.stringify(item).toLowerCase().includes(table.filter.toLowerCase())) continue;
        const cells=table.extraCells?.[item.id];
        if(cells){
          const checked=table.selected.includes(item.id);
          contents.unshift(<tr key={item.id} tabIndex={0} data-record-id={item.id} data-selected={checked||undefined}>{cells.map((value,i)=>table.hidden.includes(i)?null:<td key={i}>{i===0?<input type="checkbox" className="crm-check" checked={checked} aria-label={"Select "+item.title} onChange={e=>table.onSelect(item.id,e.target.checked)}/>:value}</td>)}</tr>);
          continue;
        }
        const fields = Object.values(item.fields);
        contents.unshift(<tr key={item.id} tabIndex={0} data-record-id={item.id}>{Array.from({ length: count }, (_, i) => <td key={i}>{i === 0 ? "" : i === 1 ? "+" : i === 2 ? item.title : fields[i - 2] ?? "—"}</td>)}</tr>);
      }
    }
    return createElement(tag, props, ...contents);
  }
  return <>{parts.map((part, i) => <Fragment key={i}>{walk(part, i)}</Fragment>)}</>;
}
