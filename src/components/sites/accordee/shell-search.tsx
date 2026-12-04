"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Command,
  CornerDownLeft,
  Link2,
  Trash2,
  X,
} from "lucide-react";
import { AgentMark } from "./shared";
import {
  ShellIcon,
  library,
  navSections,
  recentResults,
  searchFilters,
  settings,
  type SearchItem,
} from "./shell-data";
import sampleData from "./shell-search-index.json";

const guides = [
  [
    "CT-1012",
    "Type a contract or invoice id (INV-00006) to jump straight to it",
  ],
  ["Fusion", "Type part of a company, person, task or message"],
  [
    "Chips",
    "Narrow the search to customers, contracts, invoices, tasks and more",
  ],
  ["⌘ 1–9", "Open the numbered row without moving the highlight"],
  ["Tab", "Reach the highlighted row's actions: copy link, remove from recent"],
  ["Ask Rune", "Anything that isn't a record goes to Rune as a question"],
];
const modulePages: SearchItem[] = [
  ...navSections.flatMap((s) => s.items),
  library,
  settings,
].map((item) => ({
  title: item.name,
  group: "Pages",
  detail: "Workspace page",
  icon: item.icon,
  href: item.href,
}));
const extraData: SearchItem[] = [
  {
    title: "Ben Ruiz",
    group: "People",
    detail: "Head of Operations · Acme Robotics · Cold",
    icon: "customers",
    href: "/network",
  },
  {
    title: "Tariq Chen",
    group: "People",
    detail: "Head of Finance · Acme Robotics · Cold",
    icon: "customers",
    href: "/network",
  },
];
const groupNames: Record<string, string> = {
  "App Library": "Apps",
  Board: "Boards",
  Workflow: "Workflows",
  Page: "Pages",
  Settings: "Pages",
};
const records: SearchItem[] = [
  ...new Map(
    [
      ...modulePages,
      ...sampleData.map((r) => ({
        ...r,
        icon: searchFilters[groupNames[r.group] || r.group] ?? "notes",
      })),
      ...extraData,
      ...recentResults,
    ].map((r) => [[r.title, r.group, r.detail].join("|"), r]),
  ).values(),
];

export function ShellSearch({
  onClose,
  onAsk,
}: {
  onClose: () => void;
  onAsk: (text: string) => void;
}) {
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [index, setIndex] = useState(0);
  const [more, setMore] = useState(false);
  const [guide, setGuide] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const typed = query.trim().toLowerCase();
  const results = (!typed && !category ? recentResults : records)
    .filter(
      (r) =>
        !removed.includes(r.title) &&
        (!category || category === (groupNames[r.group] || r.group)) &&
        (!typed ||
          (r.title + " " + r.detail + " " + r.group)
            .toLowerCase()
            .includes(typed)),
    )
    .slice(0, 72);
  if (typed && !guide)
    results.push({
      title: `Ask Rune: “${query.trim()}”`,
      detail: "answers from your records",
      group: "Agent",
      icon: "agents",
      href: "",
    });
  const activeIndex = Math.min(index, Math.max(0, results.length - 1));
  const open = (r?: SearchItem) => {
    if (!r) return;
    if (!r.href) {
      onAsk(query.trim());
      return;
    }
    onClose();
    router.push(r.localHref || r.href);
  };
  const select = (i: number) => {
    if (!results.length) return;
    const next = (i + results.length) % results.length;
    setIndex(next);
    panel.current
      ?.querySelector(`[data-row="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      select(activeIndex + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      open(results[activeIndex]);
    } else if (
      e.key === "/" &&
      !query &&
      e.target instanceof HTMLInputElement
    ) {
      e.preventDefault();
      setGuide((s) => !s);
    } else if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      open(results[Number(e.key) - 1]);
    }
  };
  async function copy(r: SearchItem) {
    try {
      await navigator.clipboard.writeText(
        new URL(r.localHref || r.href, location.origin).href,
      );
      setCopied(r.title);
    } catch {
      setCopied("");
    }
  }
  return (
    <div className="ac-shell-modal-layer ac-palette-layer">
      <button
        className="ac-shell-underlay"
        aria-label="Close search"
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Search anything or enter a command"
        className="ac-palette ac-shell-dialog"
        onKeyDown={keys}
      >
        <div className="ac-palette-input">
          <Command size={18} />
          <input
            autoFocus
            aria-label="Search anything or enter a command"
            placeholder="Search anything or enter a command"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
              setGuide(false);
            }}
          />
          <kbd>RETURN</kbd>
          <button
            className="ac-palette-mobile-close"
            aria-label="Close search"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="ac-palette-filters" aria-label="Search in">
          {Object.keys(searchFilters)
            .slice(0, more ? undefined : 5)
            .map((n) => (
              <button
                key={n}
                aria-pressed={category === n}
                onClick={() => {
                  setCategory((v) => (v === n ? "" : n));
                  setIndex(0);
                  setGuide(false);
                }}
              >
                <ShellIcon name={searchFilters[n]} />
                {n}
              </button>
            ))}
          <button
            className="ac-filter-more"
            aria-label="More filters"
            aria-expanded={more}
            onClick={() => setMore((v) => !v)}
          >
            <ShellIcon name="more-actions" />
          </button>
        </div>
        <p>
          {guide
            ? "Guide"
            : typed || category
              ? "Best matches:"
              : "Recent results:"}
        </p>
        <div
          className="ac-palette-results"
          role={guide ? undefined : "listbox"}
          aria-label="Suggestions"
        >
          {guide
            ? guides.map(([name, desc]) => (
                <div key={name} className="ac-search-guide">
                  <kbd>{name}</kbd>
                  <span>{desc}</span>
                </div>
              ))
            : results.map((r, i) => (
                <div
                  key={[r.title, r.group, r.detail].join("|")}
                  role="option"
                  aria-selected={activeIndex === i}
                  data-row={i}
                  className="ac-search-result"
                  onMouseMove={() => setIndex(i)}
                  onClick={() => open(r)}
                >
                  <span className="ac-search-logo">
                    {r.image ? (
                      <i style={{ backgroundImage: `url("${r.image}")` }} />
                    ) : r.icon === "agents" ? (
                      <AgentMark />
                    ) : (
                      <ShellIcon name={r.icon} />
                    )}
                  </span>
                  <div className="ac-search-details">
                    <span>{r.title}</span>
                    <small>
                      {r.group}
                      <b>•</b>
                      {r.dot && <i style={{ background: r.dot }} />}
                      {r.detail}
                    </small>
                  </div>
                  {activeIndex === i && (
                    <div className="ac-search-row-actions">
                      {r.href && (
                        <button
                          aria-label="Copy link"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copy(r);
                          }}
                        >
                          {copied === r.title ? (
                            <Check size={14} />
                          ) : (
                            <Link2 size={14} />
                          )}
                        </button>
                      )}
                      {!typed && !category && (
                        <button
                          aria-label="Remove from recent"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRemoved((v) => [...v, r.title]);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                      <button
                        className="ac-shell-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          open(r);
                        }}
                      >
                        Select
                      </button>
                    </div>
                  )}
                  {i < 9 && <kbd>{i + 1}</kbd>}
                </div>
              ))}
          {!guide && !results.length && <p>No results found</p>}
        </div>
        <footer className="ac-search-foot">
          <span>
            <kbd>
              <ArrowUp size={11} />
            </kbd>
            <kbd>
              <ArrowDown size={11} />
            </kbd>{" "}
            Navigate
          </span>
          <span>
            <kbd>RETURN</kbd> Open
          </span>
          <span>
            <kbd>TAB</kbd> Actions
          </span>
          <button onClick={() => setGuide((v) => !v)}>
            <kbd>/</kbd> Guide
          </button>
          <button onClick={onClose}>
            <kbd>ESC</kbd> Close
          </button>
          <CornerDownLeft className="ac-search-foot-mobile" size={14} />
        </footer>
      </div>
    </div>
  );
}
