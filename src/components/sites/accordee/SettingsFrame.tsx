"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Bell,
  Blocks,
  Bot,
  Braces,
  Check,
  ChevronLeft,
  CreditCard,
  FileClock,
  FilePenLine,
  Gauge,
  Import,
  Kanban,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Mail,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SquarePen,
  Tag,
  Target,
  Trash2,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { SettingsBindings } from "./SettingsBindings";
import { ShellDialog } from "./shell-panels";
import { useShellPrefs } from "./shell-data";
import searchRows from "./shell-search-index.json";
import "./workspace-shell.css";
import "./settings-shell.css";

type Setting = { name: string; href: string; Icon: LucideIcon };
const option = (name: string, slug: string, Icon: LucideIcon): Setting => ({
  name,
  href: slug.startsWith("/") ? slug : "/settings/" + slug,
  Icon,
});
const groups = [
  {
    name: "My Settings",
    rows: [
      option("Profile", "profile", UserRound),
      option("Preferences", "preferences", SlidersHorizontal),
      option("Notifications", "notifications", Bell),
    ],
  },
  {
    name: "Admin",
    rows: [
      option("General", "general", Settings),
      option("People", "people", Users),
      option("Billing", "billing", CreditCard),
      option("AI Usage", "ai-usage", Gauge),
      option("Security & Permissions", "security", ShieldCheck),
      option("Audit Log", "audit-log", FileClock),
      option("Trash", "trash", Trash2),
    ],
  },
  {
    name: "Features",
    rows: [
      option("Sidebar", "sidebar", PanelLeft),
      option("Custom Fields", "custom-fields", SquarePen),
      option("Tags", "tags", Tag),
      option("Pipeline", "pipeline", Target),
      option("Quotes", "quotes", FilePenLine),
      option("Helpdesk", "helpdesk", LifeBuoy),
      option("Contract Stages", "contract-stages", Kanban),
      option("Workflows", "/workflows", Blocks),
      option("AI Agents", "ai-agents", Bot),
    ],
  },
  {
    name: "Integrations",
    rows: [
      option("App Library", "/apps", LayoutGrid),
      option("Imports / Exports", "imports", Import),
      option("API", "api", Braces),
      option("Email", "email", Mail),
    ],
  },
];
const sections = groups.flatMap((g) => g.rows);
const fields = searchRows.filter((r) => r.group === "Settings");

export function SettingsFrame({
  children,
  pageTitle,
}: {
  children: ReactNode;
  pageTitle: string;
}) {
  const pathname = usePathname();
  const content = useRef<HTMLElement>(null);
  const [prefs, update] = useShellPrefs();
  const [query, setQuery] = useState("");
  const [logout, setLogout] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const active = sections.find((row) => row.href === pathname);
  useEffect(() => {
    const scrollToField = () => {
      const fragment = window.location.hash.slice(1);
      if (!fragment) return;
      const field = content.current?.querySelector(`[data-setting="${CSS.escape(fragment)}"]`);
      field?.scrollIntoView({ block: "center" });
    };
    const frame = requestAnimationFrame(scrollToField);
    window.addEventListener("hashchange", scrollToField);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scrollToField);
    };
  }, [pathname]);
  const needle = query.trim().toLowerCase();
  const filtered = sections
    .map((section) => {
      const matches = fields.filter(
        (f) =>
          f.href.split("#")[0] === section.href &&
          (f.title + " " + f.detail).toLowerCase().includes(needle),
      );
      return {
        section,
        matches,
        show: section.name.toLowerCase().includes(needle),
      };
    })
    .filter((r) => r.show || r.matches.length);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLInputElement
        )
      ) {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") {
        setQuery("");
        setLogout(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const row = ({ name, href, Icon }: Setting) => (
    <Link
      key={href}
      prefetch={false}
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      onClick={() => setQuery("")}
    >
      <Icon size={16} />
      <span>{name}</span>
    </Link>
  );
  return (
    <div
      className="ac-workspace ac-settings-frame"
      data-index={pathname === "/settings" || undefined}
      data-appearance={prefs.theme.appearance}
      data-reduce-motion={prefs.reduceMotion || undefined}
      data-theme-color={prefs.theme.color}
      data-density={prefs.theme.density}
      data-layout={prefs.theme.layout}
      data-font={prefs.theme.font}
    >
      <div className="ac-workspace-frame">
        <aside aria-label="Settings" className="ac-settings-sidebar">
          <div className="ac-settings-nav-top">
            <Link href="/home" prefetch={false}>
              <ArrowLeft size={16} />
              Back to app
            </Link>
            <h1>All settings</h1>
            <label>
              <Search size={16} />
              <input
                ref={input}
                value={query}
                aria-label="Search settings"
                placeholder="Quick search"
                onChange={(e) => setQuery(e.target.value)}
              />
              {query ? (
                <button
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    input.current?.focus();
                  }}
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd>/</kbd>
              )}
            </label>
          </div>
          <div className="ac-settings-scroll">
            <nav aria-label="Settings sections">
              {needle ? (
                filtered.length ? (
                  filtered.map(({ section, matches, show }) => (
                    <div key={section.href}>
                      <span>{section.name}</span>
                      {show &&
                        row({ ...section, name: "Open " + section.name })}
                      {matches.map((f) => (
                        <Link
                          key={f.href}
                          href={f.href}
                          prefetch={false}
                          onClick={() => setQuery("")}
                        >
                          <section.Icon size={16} />
                          <span>{f.title}</span>
                        </Link>
                      ))}
                    </div>
                  ))
                ) : (
                  <p className="ac-settings-empty">No settings found</p>
                )
              ) : (
                groups.map((g) => (
                  <div key={g.name}>
                    <span>{g.name}</span>
                    {g.rows.map(row)}
                  </div>
                ))
              )}
            </nav>
          </div>
          <div className="ac-settings-logout">
            <button onClick={() => setLogout(true)}>
              <LogOut size={16} />
              Log out
            </button>
          </div>
        </aside>
        <main className="ac-workspace-main ac-settings-main" ref={content}>
          <div className="ac-settings-mobile-bar">
            <Link href="/settings" aria-label="All settings">
              <ChevronLeft size={16} />
            </Link>
            <span>{active?.name || pageTitle}</span>
          </div>
          {children}
        </main>
      </div>
      <SettingsBindings root={content} path={pathname} prefs={prefs} />
      {logout && (
        <ShellDialog
          title="Log out"
          subtitle="Log out of this workspace?"
          onClose={() => setLogout(false)}
          footer={
            <>
              <button onClick={() => setLogout(false)}>Cancel</button>
              <Link
                className="ac-shell-primary"
                href="/home"
                onClick={() => {
                  update({ user: "Jane Moore", workspace: "Locally inc." });
                  setLogout(false);
                }}
              >
                <Check size={14} />
                Log out
              </Link>
            </>
          }
        >
          {null}
        </ShellDialog>
      )}
    </div>
  );
}
