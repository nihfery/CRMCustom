"use client";

import { useMemo, useSyncExternalStore } from "react";
import { assetRoot } from "./shared";

export const shellRoot = `${assetRoot}/shell`;

export type NavItem = {
  name: string;
  href: string;
  icon: string;
  badge?: number;
};
type Section = { name: string; items: NavItem[] };
const item = (name: string, href: string, badge?: number): NavItem => ({
  name,
  href,
  icon: name.toLowerCase().replaceAll(" ", "-"),
  badge,
});
export const navSections: Section[] = [
  {
    name: "Main",
    items: [
      item("Agents", "/"),
      item("Dashboard", "/home"),
      item("Inbox", "/inbox", 39),
      item("Messages", "/messages", 17),
    ],
  },
  {
    name: "Your Space",
    items: [
      item("Emails", "/emails", 6),
      item("Meetings", "/meetings"),
      item("Tasks", "/tasks", 15),
      item("Notes", "/notes"),
      item("Whiteboards", "/whiteboards"),
    ],
  },
  {
    name: "Company",
    items: [
      item("Leads", "/leads", 8),
      item("Customers", "/customers"),
      item("Quotes", "/quotes"),
      item("Contracts", "/contracts"),
      item("Network", "/network"),
      item("Helpdesk", "/helpdesk"),
      item("Documents", "/documents"),
      item("Workflows", "/workflows"),
    ],
  },
  {
    name: "Finance",
    items: [
      item("Invoices", "/invoices", 17),
      item("Balances", "/balances"),
      item("Transactions", "/transactions"),
    ],
  },
];
export const library = item("App Library", "/apps");
export const settings = item("Settings", "/settings/general");
export const countries =
  "Argentina|Australia|Austria|Belgium|Brazil|Canada|Chile|China|Colombia|Czechia|Denmark|Egypt|Finland|France|Germany|Greece|India|Indonesia|Ireland|Israel|Italy|Japan|Kenya|Malaysia|Mexico|Morocco|Netherlands|New Zealand|Nigeria|Norway|Peru|Philippines|Poland|Portugal|Russia|Saudi Arabia|Singapore|South Africa|South Korea|Spain|Sweden|Switzerland|Taiwan|Thailand|Turkey|United Kingdom|United States|Vietnam".split(
    "|",
  );
export const staff = [
  { name: "Jane Moore", role: "Owner", avatar: "a03" },
  { name: "Veronica Han", role: "Admin", avatar: "a08" },
  { name: "John Harry", role: "Member", avatar: "a12" },
  { name: "Lily Sinh Katty", role: "Member", avatar: "a17" },
  { name: "James Karen Baker", role: "Member", avatar: "a21" },
];
export const workspaces = [
  "Locally inc.",
  "Horizon Sol.",
  "Innovative Tech",
  "Pinnacle",
  "Frontier Corp.",
];
export const workspaceAvatars = ["a01", "a08", "a12", "a17", "a21"];
export const agentRoles: Record<string, string> = {
  rune: "CRM assistant",
  aether: "Research & market intel",
  syntax: "Data & reporting",
  theo: "Finance & billing",
  clara: "Customer success",
};

export function ShellIcon({
  name,
  size = 16,
}: {
  name: string;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      className="ac-shell-icon"
    >
      <use href={`${shellRoot}/icons.svg#${name}`} />
    </svg>
  );
}

export function Avatar({
  file,
  square = false,
  status,
}: {
  file: string;
  square?: boolean;
  status?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-square={square || undefined}
      className="ac-shell-avatar"
      style={{ backgroundImage: `url("${avatarSrc(file)}")` }}
    >
      {status && <i data-status={status} />}
    </span>
  );
}
const communicationAvatars = new Set([
  "a02",
  "a05",
  "a06",
  "a10",
  "a15",
  "a18",
  "a22",
  "a23",
  "a26",
  "a29",
]);
export function avatarSrc(file: string) {
  if (/^data:image\/(png|jpeg|gif|webp);base64,/.test(file)) return file;
  return (
    (communicationAvatars.has(file)
      ? assetRoot + "/communications"
      : shellRoot) +
    "/" +
    file +
    ".jpg"
  );
}

export async function readWorkspaceLogo(file: File) {
  if (
    file.size > 10 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/gif"].includes(file.type)
  )
    return "";
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const size = Math.min(picture.naturalWidth, picture.naturalHeight),
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = 240;
    canvas
      .getContext("2d")
      ?.drawImage(
        picture,
        (picture.naturalWidth - size) / 2,
        (picture.naturalHeight - size) / 2,
        size,
        size,
        0,
        0,
        240,
        240,
      );
    return canvas.toDataURL("image/webp", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type WorkspaceProfile = {
  handle: string;
  country: string;
  focus: string[];
  invites: { name: string; role: string }[];
  apps: string[];
};

export type Theme = {
  appearance: string;
  color: string;
  density: string;
  layout: string;
  font: string;
};
export const defaultTheme: Theme = {
  appearance: "Light",
  color: "Neutral",
  density: "Comfortable",
  layout: "Modern",
  font: "Inter",
};

export type ShellPrefs = {
  width: number;
  collapsed: boolean;
  workspace: string;
  user: string;
  status: string;
  hidden: string[];
  folded: string[];
  groupNames: Record<string, string>;
  order: Record<string, string[]>;
  logos: Record<string, string>;
  profiles: Record<string, WorkspaceProfile>;
  counts: boolean;
  shortcuts: boolean;
  reduceMotion: boolean;
  formats: Record<string, string>;
  workspaces: string[];
  theme: Theme;
};
const defaults: ShellPrefs = {
  width: 204,
  collapsed: false,
  workspace: workspaces[0],
  user: "Jane Moore",
  status: "Online",
  hidden: [],
  folded: [],
  groupNames: {},
  order: {},
  logos: {},
  profiles: {},
  counts: true,
  shortcuts: true,
  reduceMotion: false,
  formats: {},
  workspaces,
  theme: defaultTheme,
};
const key = "accordee.shell.preferences.v1";
const signal = "accordee-shell-change";
let memory: string | null = null;
function stored() {
  try {
    return localStorage.getItem(key) ?? memory;
  } catch {
    return memory;
  }
}
function decoded(raw: string | null): ShellPrefs {
  try {
    const data = JSON.parse(raw || "{}") as Partial<ShellPrefs>;
    return { ...defaults, ...data, theme: { ...defaultTheme, ...data.theme } };
  } catch {
    return defaults;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(signal, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(signal, notify);
  };
}
export function useShellPrefs(): [
  ShellPrefs,
  (patch: Partial<ShellPrefs>) => void,
] {
  const raw = useSyncExternalStore(subscribe, stored, () => null);
  const value = useMemo(() => decoded(raw), [raw]);
  return [value, updateShellPrefs];
}
export function updateShellPrefs(patch: Partial<ShellPrefs>) {
  memory = JSON.stringify({ ...decoded(stored()), ...patch });
  try {
    localStorage.setItem(key, memory);
  } catch {
    /* in-memory fallback */
  }
  window.dispatchEvent(new Event(signal));
}
export function setWorkspaceLogo(workspace: string, logo: string) {
  const { logos } = decoded(stored());
  updateShellPrefs({ logos: { ...logos, [workspace]: logo } });
}
export function openSharedWorkspace(name: string) {
  const { workspace, workspaces } = decoded(stored());
  if (name !== workspace && workspaces.includes(name)) {
    updateShellPrefs({ workspace: name });
  }
}
export function orderedNav(section: string, prefs: ShellPrefs) {
  const items = navSections.find((s) => s.name === section)?.items ?? [];
  const order = [
    "Agents",
    ...(prefs.order[section] ?? []),
    ...items.map((i) => i.name),
  ];
  return [...items].sort(
    (a, b) => order.indexOf(a.name) - order.indexOf(b.name),
  );
}
export function workspaceLogo(prefs: ShellPrefs, name: string) {
  return (
    prefs.logos[name] ||
    workspaceAvatars[
      Math.max(0, prefs.workspaces.indexOf(name)) % workspaceAvatars.length
    ]
  );
}

export type SearchItem = {
  title: string;
  group: string;
  detail: string;
  icon: string;
  href: string;
  localHref?: string;
  dot?: string;
  image?: string;
};
export const recentResults: SearchItem[] = [
  {
    title: "CT-1012 · Growth plan subscription",
    group: "Contracts",
    detail: "Expiring · Cortex Technologies",
    icon: "quotes",
    href: "/contracts/CT-1012",
    dot: "#f59e0b",
  },
  {
    title: "Global Dynamics Corp",
    group: "Customers",
    detail: "San Francisco, California, United States of America",
    icon: "customers",
    href: "/customers/0",
    image: `${shellRoot}/g1.jpg`,
  },
  {
    title: "Stripe MCP integration",
    group: "App Library",
    detail: "stripe.com/apps/mcp",
    icon: "app-library",
    href: "/apps",
    dot: "#3b82f6",
    image: `${assetRoot}/apps/stripe.png`,
  },
  {
    title: "Chase payment for INV-00006",
    group: "Tasks",
    detail: "2 days late · Summit Software Systems",
    icon: "tasks",
    href: "/customers/2#tasks",
    dot: "#ef4444",
  },
  {
    title: "Fusion Networks",
    group: "Customers",
    detail: "Toronto, Canada",
    icon: "customers",
    href: "/customers/7",
    image: `${shellRoot}/g2.jpg`,
  },
  {
    title: "INV-00006 · $420",
    group: "Invoices",
    detail: "Overdue · Summit Software Systems · due Jul 1, 2026",
    icon: "invoices",
    href: "/invoices?open=INV-00006",
    dot: "#ef4444",
  },
];
export const searchFilters: Record<string, string> = {
  Customers: "customers",
  Leads: "leads",
  Quotes: "quotes",
  Tickets: "helpdesk",
  Contracts: "quotes",
  Documents: "documents",
  Messages: "messages",
  Emails: "emails",
  Apps: "app-library",
  Workflows: "workflows",
  Boards: "whiteboards",
  Transactions: "transactions",
  Invoices: "invoices",
  Tasks: "tasks",
  People: "customers",
  Pages: "notes",
};
