export type ElementAttributes = Record<string, string | boolean | Record<string, string>>;

export type ElementDesign = {
  tag: string;
  className?: string;
  props?: ElementAttributes;
};

// One design can serve thousands of table cells with different data.
export interface ViewElement extends Array<number | ViewPart> {
  0: number;
}
export type ViewPart = string | ViewElement;

export type WorkspaceView = {
  title: string;
  elements: ElementDesign[];
  header: ViewPart[];
  body: ViewPart[];
  region?: "section" | "aside";
};

export type ViewState = { file: string; kind: string; overlay?: boolean };
export type RouteDescription = { title: string; file?: string; base?: string; states?: Record<string, ViewState> };
export type CollectionRows = Record<string, string[]>;
export type LocalRecord = { id: string; title: string; fields: Record<string, string> };

export function partText(part: ViewPart): string {
  if (typeof part === "string") return part;
  return (part.slice(1) as ViewPart[]).map(partText).join(" ").replace(/\s+/g, " ").trim();
}

export function controlKey(text: string) {
  return text.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+\d+(?:\s*\/\s*\d+)?$/, "").replace(/\s+/g, " ");
}

export function recordLocation(collection: string, id: string) {
  const key = encodeURIComponent(id);
  if (id.startsWith("local-")) return collection + "?record=" + key;
  if (collection === "/invoices" || /^(INV-|next:CT-)/.test(id)) return "/invoices?open=" + key;
  if (collection === "/notes" || /^NT-/.test(id)) return "/notes?note=" + key;
  const prefix = id.split("-")[0];
  const family: Record<string, string> = { CT: "contracts", LD: "leads", TK: "helpdesk", QT: "quotes", ct: "network", WF: "workflows", WB: "whiteboards" };
  if (family[prefix]) return "/" + family[prefix] + "/" + key;
  if (["/leads","/customers","/quotes","/contracts","/helpdesk","/network","/workflows","/whiteboards"].includes(collection)) return collection + "/" + key;
  if (collection === "/balances") return "/invoices?customer=" + key;
  return collection + "?record=" + key;
}

export function readLocalRecords(path: string): LocalRecord[] {
  try {
    const records: unknown = JSON.parse(localStorage.getItem("accordee.records:" + path) || "[]");
    return Array.isArray(records) ? records.filter((item) => typeof item?.id === "string" && typeof item?.title === "string") : [];
  } catch { return []; }
}

export function downloadCsv(title: string, rows: string[][]) {
  const value = (cell: string) => '"' + cell.replace(/"/g, '""') + '"';
  const file = new Blob(["\ufeff" + rows.map((r) => r.map(value).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url; link.download = title + ".csv"; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
