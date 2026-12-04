"use client";

import { useMemo, useSyncExternalStore } from "react";
import seeds from "./customer-records.json";
import { readLocalRecords } from "./catalog-types";
import { useLocalRecord } from "./DiscoveryShared";

export type Customer = (typeof seeds)[number];
export type CustomerType =
  | "Table"
  | "List"
  | "Kanban"
  | "Grouped"
  | "Gallery"
  | "Folders"
  | "Map"
  | "Timeline";
export const viewKinds: [CustomerType, string][] = [
  ["Table", "Rows and columns, like a spreadsheet"],
  ["List", "A compact list to scan quickly"],
  ["Kanban", "Columns by rating or owner"],
  ["Grouped", "Sections by tag, country or rating"],
  ["Gallery", "Cards with logo, tags and growth"],
  ["Folders", "Customers filed into folders"],
  ["Map", "Where your customers are"],
  ["Timeline", "By the year each company was founded"],
];
export const ratingOptions = ["Excellent", "Good", "Normal", "Bad", "Very Bad"];
export const columns: { key: keyof Customer; name: string; width: number }[] = [
  { key: "name", name: "Company", width: 240 },
  { key: "location", name: "Location", width: 235 },
  { key: "founder", name: "Founder", width: 170 },
  { key: "employees", name: "Employees", width: 110 },
  { key: "website", name: "Website", width: 145 },
  { key: "tags", name: "Tags", width: 250 },
  { key: "founded", name: "Founded", width: 110 },
  { key: "growth", name: "Growth Rate", width: 155 },
  { key: "owner", name: "Lead", width: 165 },
  { key: "amount", name: "Amount", width: 140 },
  { key: "start", name: "Start Date", width: 170 },
  { key: "social", name: "Online Presence", width: 200 },
  { key: "email", name: "Email", width: 210 },
  { key: "last", name: "Last Interaction", width: 230 },
];
export type CustomerFilters = {
  search: string;
  growth: string;
  rating: string[];
  tags: string[];
  employees: string[];
  founder: string[];
  column?: keyof Customer;
  value?: string;
};
export const emptyFilter: CustomerFilters = {
  search: "",
  growth: "All",
  rating: [],
  tags: [],
  employees: [],
  founder: [],
};
export type CustomerView = {
  id: string;
  name: string;
  type: CustomerType;
  overview: boolean;
  hidden: string[];
  height: string;
  width: string;
  share: string;
  group: string;
  sort: keyof Customer | "";
  asc: boolean;
  filter: CustomerFilters;
  widths?: Record<string, number>;
};
export function makeView(
  type: CustomerType,
  id: string,
  name: string,
): CustomerView {
  return {
    id,
    name,
    type,
    overview: true,
    hidden: [],
    height: "Default",
    width: "Default",
    share: "Private",
    group:
      type === "Grouped" ? "Tags" : type === "Folders" ? "Country" : "None",
    sort: "",
    asc: true,
    filter: { ...emptyFilter },
  };
}
export const defaultViews = [
  makeView("Table", "table", "Table View"),
  makeView("List", "list", "List View"),
  makeView("Kanban", "kanban", "Kanban"),
];
const baseKey = "accordee.records:/customers",
  changed = "accordee:customers-changed";
const labels: Record<string, keyof Customer> = {
  Company: "name",
  Location: "location",
  Founder: "founder",
  Employees: "employees",
  Website: "website",
  Tags: "tags",
  Rating: "rating",
  Owner: "accountOwner",
  Lead: "owner",
  Logo: "mesh",
  Email: "email",
  Founded: "founded",
};
function existing() {
  try {
    return localStorage.getItem(baseKey) ?? "[]";
  } catch {
    return "[]";
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(changed, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(changed, fn);
    window.removeEventListener("storage", fn);
  };
}
function fromFields(
  id: string,
  title: string,
  fields: Record<string, string>,
): Customer {
  const result: Customer = {
    id,
    name: title,
    location: "",
    founder: "",
    employees: "",
    website: "",
    tags: [],
    founded: "",
    growth: "New",
    rating: "Good",
    owner: "Jane Moore",
    accountOwner: fields.Owner || "Jane Moore",
    amount: "",
    start: "",
    social: [],
    email: "",
    last: "",
    mesh: "g1",
    avatar: "03",
    flag: "",
  };
  for (const [label, key] of Object.entries(labels)) {
    const value = fields[label];
    if (!value) continue;
    if (key === "tags" || key === "social")
      result[key] = value.split(/,\s*/).filter(Boolean);
    else result[key] = key === "mesh" ? value.replace("mesh-", "") : value;
  }
  return result;
}
export function useCustomers() {
  const raw = useSyncExternalStore(subscribe, existing, () => "[]");
  const [edits, write] = useLocalRecord<
    Partial<Customer> & { removed?: boolean }
  >("accordee.customer-fields.v2");
  const customers = useMemo(() => {
    let added: Customer[] = [];
    try {
      const list = JSON.parse(raw) as ReturnType<typeof readLocalRecords>;
      added = list.map((r) => fromFields(r.id, r.title, r.fields));
    } catch {}
    const byId = new Map(
      [...seeds, ...added].map((customer) => [customer.id, customer]),
    );
    return [...byId.values()]
      .filter((c) => !edits[c.id]?.removed)
      .map((c) => ({ ...c, ...edits[c.id] }));
  }, [raw, edits]);
  function update(
    id: string,
    fields: Partial<Customer> & { removed?: boolean },
  ) {
    write(id, { ...edits[id], ...fields });
  }
  function add(fields: Record<string, string>) {
    const extras = readLocalRecords("/customers");
    const id = String(
      Math.max(
        50,
        ...[...seeds, ...extras]
          .map((c) => Number(c.id))
          .filter(Number.isFinite),
      ) + 1,
    );
    const rec = { id, title: fields.Company, fields };
    localStorage.setItem(baseKey, JSON.stringify([rec, ...extras]));
    window.dispatchEvent(new Event(changed));
    return id;
  }
  return { customers, update, add };
}
export function valuesFor(c: Customer, group: string): string[] {
  if (group === "Country")
    return [c.location.split(",").at(-1)?.trim() || "Unknown"];
  if (group === "Founded year")
    return [c.founded.match(/\d{4}/)?.[0] || "Unknown"];
  if (group === "Tags") return c.tags.length ? c.tags : ["No tags"];
  const columns: Record<string, keyof Customer> = {
    Rating: "rating",
    "Account owner": "accountOwner",
    Owner: "accountOwner",
    Founder: "founder",
    Employees: "employees",
  };
  return [String(c[columns[group]] || "Unknown")];
}
export function visibleCustomers(customers: Customer[], view: CustomerView) {
  const f = view.filter,
    search = f.search.toLowerCase();
  const filtered = customers.filter((c) => {
    if (
      search &&
      ![
        c.name,
        c.location,
        c.owner,
        c.accountOwner,
        c.founder,
        c.website,
        c.email,
        ...c.tags,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search)
    )
      return false;
    if (
      (f.growth === "Growing" && !(parseFloat(c.growth) > 0)) ||
      (f.growth === "Declining" && !(parseFloat(c.growth) < 0))
    )
      return false;
    if (
      f.column &&
      f.value &&
      !String(c[f.column]).toLowerCase().includes(f.value.toLowerCase())
    )
      return false;
    return (
      (!f.rating.length || f.rating.includes(c.rating)) &&
      (!f.tags.length || f.tags.some((t) => c.tags.includes(t))) &&
      (!f.employees.length || f.employees.includes(c.employees)) &&
      (!f.founder.length || f.founder.includes(c.founder))
    );
  });
  const key = view.sort;
  if (!key) return filtered;
  const number = (s: string) => parseFloat(s.replace(/[^.\d-]/g, "")) || 0;
  const date = (s: string) =>
    Date.parse(s.replace(/(\d+)(st|nd|rd|th)/g, "$1")) || 0;
  return filtered.sort((a, b) => {
    const l = String(a[key]),
      r = String(b[key]);
    const result = ["amount", "growth", "employees"].includes(key)
      ? number(l) - number(r)
      : ["founded", "start", "last"].includes(key)
        ? date(l) - date(r)
        : l.localeCompare(r, undefined, { numeric: true });
    return view.asc ? result : -result;
  });
}
