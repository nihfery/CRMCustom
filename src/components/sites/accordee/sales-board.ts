import { partText, type ViewPart, type ViewElement, type WorkspaceView } from "./catalog-types";
import { money, pretty, salesSeed, stagePercent, type Sale, type SalesFamily } from "./sales-model";

export function salesBoard(
  view: WorkspaceView,
  family: SalesFamily,
  updates: Record<string, Sale | null>,
) {
  if (!view.elements.some((e) => String(e.props?.["aria-roledescription"]).startsWith("draggable ")))
    return view;
  const elements = [...view.elements],
    all: Record<string, Sale | null> = { ...salesSeed, ...updates };
  let sample: ViewElement | undefined;
  const stages = new Map<string, string[]>(),
    cards = new Map<string, ViewElement>();
  function scan(n: ViewPart, stage = "") {
    if (typeof n === "string") return;
    const d = elements[n[0]],
      label = String(d.props?.["aria-label"] || "");
    if (d.tag === "section" && label.endsWith(" " + family) && label.includes(",")) {
      stage = label.split(",")[0];
      stages.set(stage, []);
    }
    if (stage && String(d.props?.["aria-roledescription"]).startsWith("draggable ")) {
      const text = partText(n),
        r = Object.values(salesSeed).find(
          (s) =>
            s.family === family &&
            s.status === stage &&
            (family === "contracts"
              ? text.includes(s.id)
              : text.startsWith(s.company + " ") && text.includes(s.owner)),
        );
      if (r) {
        cards.set(r.id, n);
        stages.get(stage)?.push(r.id);
        sample ??= n;
      }
      return;
    }
    (n.slice(1) as ViewPart[]).forEach((c) => scan(c, stage));
  }
  view.body.forEach((n) => scan(n));
  const shape = (n: ViewPart, fn: (s: string) => string): ViewPart =>
    typeof n === "string" ? fn(n) : [n[0], ...(n.slice(1) as ViewPart[]).map((s) => shape(s, fn))];
  function card(r: Sale): ViewElement {
    const base = cards.get(r.id) || sample!,
      template =
        salesSeed[r.id] && cards.has(r.id)
          ? salesSeed[r.id]
          : Object.values(salesSeed).find((s) => cards.get(s.id) === sample)!;
    const idx =
      elements.push({
        ...elements[base[0]],
        props: {
          ...elements[base[0]].props,
          draggable: true,
          "data-sale-board-id": r.id,
          "aria-label": r.title + " · " + r.id,
        },
      }) - 1;
    const replacements: Record<string, string> = {
      [template.id]: r.id,
      [template.title]: r.title,
      [template.company]: r.company,
      [template.owner]: r.owner,
      [template.nextStep]: r.nextStep || "No next step",
      [money(template.annual)]: money(r.annual),
      [pretty(template.expected)]: pretty(r.expected),
      [" · " + stagePercent[template.status] + "%"]: " · " + stagePercent[r.status] + "%",
    };
    return [
      idx,
      ...(base.slice(1) as ViewPart[]).map((node) => shape(node, (s) => replacements[s] ?? s)),
    ];
  }
  function walk(n: ViewPart): ViewPart {
    if (typeof n === "string") return n;
    const design = elements[n[0]],
      label = String(design.props?.["aria-label"] || ""),
      stage = label.split(",")[0],
      ids = stages.get(stage);
    if (design.tag === "section" && ids && sample) {
      const ordered = [
        ...new Set([
          ...Object.keys(updates)
            .filter((k) => !ids.includes(k))
            .reverse(),
          ...ids,
        ]),
      ];
      const rows = ordered
        .map((id) => all[id])
        .filter((s): s is Sale => s?.family === family && s.status === stage);
      const idx =
        elements.push({
          ...design,
          props: {
            ...design.props,
            "data-sale-stage": stage,
            "aria-label": stage + ", " + rows.length + " " + family,
          },
        }) - 1;
      const head = shape(n[1] as ViewPart, (s) =>
        s === String(ids.length)
          ? String(rows.length)
          : s.startsWith("$")
            ? money(rows.reduce((v, r) => v + r.annual, 0))
            : s,
      );
      return [idx, head, ...(rows.length ? rows.map(card) : ["Drop here"])];
    }
    return [n[0], ...(n.slice(1) as ViewPart[]).map(walk)];
  }
  return { ...view, elements, body: view.body.map(walk) };
}
