import { partText, type WorkspaceView, type ViewPart, type ViewElement } from "./catalog-types";
import { money, pretty, salesSeed, stagePercent, type Sale, type SalesFamily } from "./sales-model";

function matches(row: Sale, label: string) {
  const s = row.status.toLowerCase(),
    key = label.toLowerCase();
  if (key.startsWith("all")) return true;
  if (key === "open" || key === "my leads")
    return !["won", "lost"].includes(s) && (key !== "my leads" || row.owner === "Jane Moore");
  return key === "drafts" ? s === "draft" : key === "sent" ? s === "sent" || s === "viewed" : key === s;
}
function cells(s: Sale, n: number) {
  if (s.family === "leads")
    return [
      "",
      String(n),
      [s.company, ...(s.document.tags || "").split(",").filter(Boolean)].join(" · "),
      s.status,
      money(s.annual) + " / yr",
      (stagePercent[s.status] ?? 0) + "%",
      pretty(s.expected),
      [s.contact, s.role].filter(Boolean).join(" · "),
      s.nextStep || "—",
      s.source,
      s.owner,
      "Today",
    ];
  if (s.family === "quotes")
    return [
      "",
      String(n),
      s.id.replace(/-v(\d+)$/, " · v$1"),
      s.title,
      s.company,
      s.status,
      money(s.total),
      s.status === "Draft" ? "Not sent" : pretty(s.created),
      pretty(s.valid),
      s.owner,
    ];
  return [
    "",
    String(n),
    s.title + " · " + s.id,
    s.company,
    s.status,
    money(s.annual),
    pretty(s.start),
    pretty(s.end),
    s.billing.toLowerCase(),
    s.owner,
  ];
}
export function salesCollection(
  view: WorkspaceView,
  original: WorkspaceView,
  family: SalesFamily,
  updates: Record<string, Sale | null>,
): WorkspaceView {
  const touches = Object.keys(updates).filter((id) => (updates[id] || salesSeed[id])?.family === family);
  if (!touches.length) return view;
  const records = Object.values({ ...salesSeed, ...updates }).filter(
    (s): s is Sale => s?.family === family,
  );
  const countDelta = (test: (r: Sale) => boolean) =>
    touches.reduce(
      (n, k) =>
        n + Number(!!updates[k] && test(updates[k]!)) - Number(!!salesSeed[k] && test(salesSeed[k])),
      0,
    );
  const total = (rows: Sale[], value: (r: Sale) => number) => rows.reduce((n, row) => n + value(row), 0);
  const summaries: Record<string, [string, string]> = {};
  if (family === "leads") {
    const open = records.filter((r) => !["Won", "Lost"].includes(r.status)),
      wins = 6 + countDelta((r) => r.status === "Won"),
      closed = 10 + countDelta((r) => ["Won", "Lost"].includes(r.status));
    summaries["Open pipeline"] = [money(total(open, (r) => r.annual)), open.length + " open leads"];
    summaries.Weighted = [
      money(total(open, (r) => (r.annual * (stagePercent[r.status] || 0)) / 100)),
      "Value × probability",
    ];
    summaries["Win rate"] = [
      (closed ? Math.round((wins / closed) * 100) : 0) + "%",
      wins + " of " + closed + " closed in 90 days",
    ];
  } else if (family === "contracts") {
    const live = records.filter((r) => ["Active", "Expiring"].includes(r.status)),
      renewing = live.filter((r) => r.status === "Expiring"),
      pending = records.filter((r) => r.status === "Awaiting signature"),
      annual = total(live, (r) => r.annual);
    summaries["Live contracts"] = [String(live.length), money(annual) + " a year"];
    summaries["Renewing in 60 days"] = [
      money(total(renewing, (r) => r.annual)),
      renewing.length + " contracts",
    ];
    summaries["Awaiting signature"] = [
      String(pending.length),
      money(total(pending, (r) => r.annual)) + " a year",
    ];
    summaries["Average contract"] = [
      money(live.length ? annual / live.length : 0),
      "Per year, live contracts",
    ];
  } else {
    const pending = records.filter((r) => ["Sent", "Viewed"].includes(r.status)),
      accepted = 5 + countDelta((r) => r.status === "Accepted"),
      answered = 6 + countDelta((r) => ["Accepted", "Declined"].includes(r.status));
    const amountDelta = touches.reduce(
      (n, k) =>
        n +
        (updates[k]?.status === "Accepted" ? updates[k]!.total : 0) -
        (salesSeed[k]?.status === "Accepted" ? salesSeed[k].total : 0),
      0,
    );
    summaries["Open quotes"] = [
      money(total(pending, (r) => r.total)),
      pending.length + " waiting for an answer",
    ];
    summaries["Accepted, 90 days"] = [money(302880 + amountDelta), accepted + " signed"];
    summaries["Acceptance rate"] = [
      (answered ? Math.round((accepted / answered) * 100) : 0) + "%",
      "Accepted out of answered, 90 days",
    ];
  }
  const elements = [...view.elements];
  let tab = "All",
    template: ViewElement | undefined;
  function find(n: ViewPart) {
    if (typeof n === "string") return;
    const d = elements[n[0]];
    if (d.props?.role === "tab" && String(d.props["aria-selected"]) === "true")
      tab = partText(n).replace(/\s+\d+$/, "");
    if (d.tag === "tr" && d.props?.["data-record-id"] && !template) template = n;
    (n.slice(1) as ViewPart[]).forEach(find);
  }
  view.body.forEach(find);
  if (!template) {
    const importPart = (n: ViewPart): ViewPart =>
      typeof n === "string"
        ? n
        : [elements.push(original.elements[n[0]]) - 1, ...(n.slice(1) as ViewPart[]).map(importPart)];
    const sample = (n: ViewPart): void => {
      if (typeof n === "string" || template) return;
      const d = original.elements[n[0]];
      if (d.tag === "tr" && d.props?.["data-record-id"]) template = importPart(n) as ViewElement;
      else (n.slice(1) as ViewPart[]).forEach(sample);
    };
    original.body.forEach(sample);
  }
  function make(row: Sale, base: ViewElement, n: number): ViewElement {
    const design = elements[base[0]];
    const idx = elements.push({ ...design, props: { ...design.props, "data-record-id": row.id } }) - 1,
      values = cells(row, n);
    return [
      idx,
      ...(base.slice(1) as ViewPart[]).map((cell, i) =>
        typeof cell === "string" || i === 0 ? cell : ([cell[0], values[i] ?? ""] as ViewElement),
      ),
    ];
  }
  function walk(n: ViewPart): ViewPart {
    if (typeof n === "string") return n;
    const d = elements[n[0]],
      children = n.slice(1) as ViewPart[];
    const summary =
      children.length === 3 && Array.isArray(children[0]) ? summaries[partText(children[0])] : undefined;
    if (
      summary &&
      Array.isArray(children[1]) &&
      Array.isArray(children[1][1]) &&
      Array.isArray(children[2])
    ) {
      return [
        n[0],
        children[0],
        [children[1][0], [children[1][1][0], summary[0]]],
        [children[2][0], summary[1]],
      ];
    }
    if (d.props?.role === "tab") {
      const label = partText(n).replace(/\s+\d+$/, ""),
        delta = touches.reduce(
          (sum, id) =>
            sum +
            Number(!!updates[id] && matches(updates[id]!, label)) -
            Number(!!salesSeed[id] && matches(salesSeed[id], label)),
          0,
        );
      return [
        n[0],
        ...children.map((c) =>
          typeof c !== "string" && /^\d+$/.test(partText(c))
            ? ([c[0], String(Number(partText(c)) + delta)] as ViewElement)
            : c,
        ),
      ];
    }
    if (d.tag === "tbody" && template) {
      const origRows = children.filter(
        (el): el is ViewElement => typeof el !== "string" && !!elements[el[0]].props?.["data-record-id"],
      );
      if (
        !origRows.length &&
        children.some((el) => typeof el !== "string" && elements[el[0]].tag !== "tr")
      )
        return n;
      const present = new Set(origRows.map((el) => String(elements[el[0]].props?.["data-record-id"]))),
        extra = touches
          .filter((id) => !present.has(id) && updates[id] && matches(updates[id]!, tab))
          .reverse();
      const result: ViewPart[] = extra.map((id, i) => make(updates[id]!, template!, i + 1));
      for (const row of origRows) {
        const id = String(elements[row[0]].props?.["data-record-id"]);
        if (!touches.includes(id)) result.push(row);
        else if (updates[id] && matches(updates[id]!, tab))
          result.push(make(updates[id]!, row, result.length + 1));
      }
      return [n[0], ...result];
    }
    return [n[0], ...children.map(walk)];
  }
  return { ...view, elements, body: view.body.map(walk) };
}
