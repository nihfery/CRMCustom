"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readLocalRecords, type CollectionRows } from "./catalog-types";
import directory from "./support-directory.json";
import noteSamples from "./note-samples.json";
import type { TicketFile } from "./HelpdeskFiles";

export type LinkedRecord = { label: string; href: string; detail?: string };
export type Contact = {
  name: string;
  role: string;
  href: string;
  email: string;
  avatar: string;
};
export type Company = {
  id: string;
  name: string;
  mesh: string;
  contacts: Contact[];
  contract: { title: string; href: string } | null;
  items: Partial<Record<string, LinkedRecord[]>>;
};
export const companies: Company[] = directory.companies;
export const queues = ["Support", "Billing", "Technical"];
export const priorities = ["Urgent", "High", "Normal", "Low"];
export const statuses = [
  "New",
  "Open",
  "Pending",
  "On hold",
  "Solved",
  "Closed",
];
export const assignees = [
  "Unassigned",
  "Jane Moore",
  "Veronica Han",
  "John Harry",
  "Lily Sinh Katty",
];
export const ticketAvatars: Record<string, string> = {
  "Jane Moore": "a26",
  "Veronica Han": "a17",
  "John Harry": "a12",
  "Lily Sinh Katty": "a19",
};
export const channels = ["Phone", "Email", "Message", "Form"];
export const savedReplies = directory.replies;
export const isClosed = (status: string) =>
  status === "Solved" || status === "Closed";
function companyDirectory(): Company[] {
  if (typeof window === "undefined") return companies;
  const profiles = readLocalRecords("/customers");
  const contacts = readLocalRecords("/network");
  const local = profiles.map((p) => {
    const name = p.fields.Company || p.fields.Name || p.title;
    return {
      id: p.id,
      name,
      mesh: p.fields.Logo || "g1",
      contacts: contacts
        .filter(
          (person) =>
            person.fields.Company === name || person.fields.Company === p.id,
        )
        .map((person) => ({
          name: person.title,
          role: person.fields.Role || person.fields.Title || "",
          href: "/network/" + encodeURIComponent(person.id),
          email: person.fields.Email || "",
          avatar: "",
        })),
      contract: null,
      items: {},
    } satisfies Company;
  });
  return [
    ...companies,
    ...local.filter((c) => !companies.some((seed) => seed.id === c.id)),
  ].sort((a, b) => a.name.localeCompare(b.name));
}
export const findCompany = (value: string) =>
  companyDirectory().find((c) => c.name === value || c.id === value);
export function useCompanies() {
  const current = useSyncExternalStore(
    subscribe,
    () =>
      (localStorage.getItem("accordee.records:/customers") || "") +
      (localStorage.getItem("accordee.records:/network") || ""),
    () => "",
  );
  return useMemo(() => (current ? companyDirectory() : companies), [current]);
}

export type TicketEvent = {
  id: string;
  kind: "Reply" | "Internal note" | "Change" | "Request";
  text: string;
  files?: (TicketFile | string)[];
  time: string;
};
export type Ticket = {
  id: string;
  subject: string;
  customer: string;
  requester: string;
  status: string;
  priority: string;
  target: string;
  assignee: string;
  queue: string;
  updated: string;
  channel?: string;
  description?: string;
  tags?: string[];
  events?: TicketEvent[];
  merged?: string[];
  mergedInto?: string;
  created?: string;
  deleted?: boolean;
};
export type BlockKind =
  "body" | "h1" | "h2" | "h3" | "bullet" | "number" | "image";
export type NoteBlock = { kind: BlockKind; text: string };
export type NoteLink = { kind: string; label: string; href: string };
export type Note = {
  id: string;
  title: string;
  company: string;
  author: string;
  updated: string;
  stamp: string;
  blocks: NoteBlock[];
  links: NoteLink[];
  ai: boolean;
  favorite: boolean;
  changed?: number;
  deleted?: boolean;
};
export const seededNotes = noteSamples as Record<string, Note>;
export const noteTemplates = directory.templates as Record<string, NoteBlock[]>;
export const recordKinds = [
  "Meeting",
  "Contract",
  "Transaction",
  "Message",
  "Task",
  "App",
  "Workflow",
];
export function linkChoices(
  company: Company | undefined,
  kind: string,
): LinkedRecord[] {
  if (kind === "App") return directory.apps;
  if (kind === "Workflow") return directory.workflows;
  return company?.items[kind] ?? [];
}
const noteKey = "accordee-local:notes";
const ticketKey = "accordee-local:helpdesk";
const eventName = "accordee:support-update";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}
function raw(key: string) {
  return window.localStorage.getItem(key) || "{}";
}
function parse<T>(value: string): Record<string, T> {
  try {
    return JSON.parse(value) ?? {};
  } catch {
    return {};
  }
}
function write<T>(key: string, id: string, value: T) {
  const existing = parse<T>(raw(key));
  window.localStorage.setItem(
    key,
    JSON.stringify({ ...existing, [id]: value }),
  );
  window.dispatchEvent(new Event(eventName));
}
function useChanges<T>(key: string) {
  const serialized = useSyncExternalStore(
    subscribe,
    () => raw(key),
    () => "{}",
  );
  return useMemo(() => parse<T>(serialized), [serialized]);
}
export function ticketFromRow(id: string, r: string[]): Ticket {
  return {
    id,
    subject: r[3],
    customer: r[4],
    requester: r[5],
    status: r[6],
    priority: r[7],
    target: r[8],
    assignee: r[9] || "Unassigned",
    queue: r[10],
    updated: r[11],
  };
}
export function useTickets(rows: CollectionRows) {
  const changes = useChanges<Ticket>(ticketKey);
  return useMemo(() => {
    const tickets = Object.fromEntries(
      Object.entries(rows).map(([id, row]) => [id, ticketFromRow(id, row)]),
    );
    return { ...tickets, ...changes };
  }, [rows, changes]);
}
export function saveTicket(ticket: Ticket) {
  write(ticketKey, ticket.id, ticket);
}
export function saveTickets(tickets: Ticket[]) {
  const existing = parse<Ticket>(raw(ticketKey));
  tickets.forEach((ticket) => {
    existing[ticket.id] = ticket;
  });
  localStorage.setItem(ticketKey, JSON.stringify(existing));
  window.dispatchEvent(new Event(eventName));
}
export function newTicket(ticket: Omit<Ticket, "id">, known: string[]) {
  const ids = [...known, ...Object.keys(parse<Ticket>(raw(ticketKey)))];
  const max = Math.max(
    1159,
    ...ids.map((id) => Number(id.replace("TK-", ""))).filter(Number.isFinite),
  );
  const created = {
    ...ticket,
    id: "TK-" + (max + 1),
    created: new Date().toISOString(),
  };
  saveTicket(created);
  return created;
}
export function noteStamp() {
  return (
    "Today at " +
    new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    })
  );
}
export function useNotes() {
  const changes = useChanges<Note>(noteKey);
  return useMemo(() => ({ ...seededNotes, ...changes }), [changes]);
}
export function useReadyNote(note: Note): Note | null {
  const stored = useSyncExternalStore<string | null>(
    subscribe,
    () => raw(noteKey),
    () => null,
  );
  return useMemo(
    () => (stored === null ? null : (parse<Note>(stored)[note.id] ?? note)),
    [stored, note],
  );
}
export function saveNote(note: Note) {
  write(noteKey, note.id, note);
}
export function newNote(customer?: string) {
  const note: Note = {
    id: "NT-" + crypto.randomUUID().slice(0, 12),
    title: "",
    company: findCompany(customer || "")?.name ?? "Aegean Technologies",
    author: "Jane Moore",
    updated: "Today",
    stamp: noteStamp(),
    blocks: [{ kind: "body", text: "" }],
    links: [],
    ai: false,
    favorite: false,
  };
  saveNote(note);
  return note;
}
export function freshEvent(
  kind: TicketEvent["kind"],
  text: string,
  files?: TicketFile[],
): TicketEvent {
  return {
    id: crypto.randomUUID(),
    kind,
    text,
    files,
    time: new Date().toISOString(),
  };
}
