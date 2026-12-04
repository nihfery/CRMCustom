import { controlKey, type CollectionRows } from "./catalog-types";

export type RecordFilter = { label: string; group: string };

export function filterGroup(label: string, group?: string) {
  if (group) return group;
  if (/days late/i.test(label)) return "Age";
  if (/billed from a contract|created in this workspace|^upcoming$/i.test(label)) return "Source";
  return "Items";
}

function matches(id: string, cells: string[], choice: string) {
  const key = controlKey(choice);
  if (key === "upcoming") return id.startsWith("next:") || cells.some(cell => /^upcoming$/i.test(cell));
  if (key === "billed from a contract") return cells.some(cell => /^CT-\d+/i.test(cell));
  if (key === "created in this workspace") return !id.startsWith("next:") && !cells.some(cell => /^CT-\d+/i.test(cell));
  if (key.includes("days late")) {
    const late = cells.map(cell => cell.match(/(\d+)\s+days? late/i)).find(Boolean);
    if (!late) return false;
    const age = Number(late[1]);
    const [low, high] = key.match(/\d+/g)?.map(Number) ?? [];
    return high === undefined ? age > low : age >= low && age <= high;
  }
  return cells.some(cell => controlKey(cell).includes(key));
}

export function matchingRecords(rows: CollectionRows, choices: RecordFilter[], allowed?: Set<string>) {
  if (!choices.length) return allowed;
  const groups = new Map<string, string[]>();
  for (const choice of choices) groups.set(choice.group, [...(groups.get(choice.group) ?? []), choice.label]);
  return new Set(Object.entries(rows).filter(([id, cells]) =>
    (!allowed || allowed.has(id)) && [...groups.values()].every(labels => labels.some(label => matches(id, cells, label)))
  ).map(([id]) => id));
}
