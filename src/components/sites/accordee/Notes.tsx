"use client";

import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  FileText,
  Link2,
  Sparkles,
} from "lucide-react";
import {
  partText,
  type CollectionRows,
  type RouteDescription,
  type WorkspaceView,
} from "./catalog-types";
import Link from "next/link";
import { Avatar, staff } from "./shell-data";
import { AgentMark } from "./shared";
import {
  CollectionView,
  cssText,
  positionMenu,
  SupportMenu,
  type MenuItem,
  type MenuPosition,
  type ViewOverride,
} from "./SupportView";
import {
  useCompanies,
  findCompany,
  newNote,
  saveNote,
  seededNotes,
  useNotes,
  type Note,
} from "./support-model";
import { NoteEditor } from "./NoteEditor";

const tabs = ["All notes", "Written by me", "AI notes", "From meetings"];
const titles = [
  "Row number",
  "Note",
  "Customer",
  "Linked to",
  "Content",
  "Written by",
  "Updated",
];
const plain = (n: Note) =>
  n.blocks
    .filter((b) => b.kind !== "image")
    .map((b) => b.text)
    .filter(Boolean)
    .join(" ");
function includesNote(note: Note, tab: string) {
  return tab === "Written by me"
    ? note.author === "Jane Moore"
    : tab === "AI notes"
      ? note.ai
      : tab === "From meetings"
        ? note.links.some((l) => l.kind === "Meeting")
        : true;
}
function cells(n: Note) {
  return [
    "",
    n.title || "Untitled note",
    n.company,
    n.links.map((l) => l.label).join(", ") || "Customer",
    plain(n) || "—",
    n.author,
    n.updated,
  ];
}
export function Notes({
  original,
  query,
}: {
  original: WorkspaceView;
  route: RouteDescription;
  rows: CollectionRows;
  query: Record<string, string>;
}) {
  const companies = useCompanies();
  const notes = useNotes(),
    [active, setActive] = useState<string | null>(query.note || null),
    [tab, setTab] = useState("All notes"),
    [search, setSearch] = useState(""),
    [customer, setCustomer] = useState(
      query.new ? "" : findCompany(query.customer || "")?.name || "",
    ),
    [cards, setCards] = useState(false),
    [menu, setMenu] = useState<MenuPosition | null>(null),
    [hidden, setHidden] = useState<number[]>([]),
    [sort, setSort] = useState({ col: -1, dir: 1 });
  const entered = useRef(false);
  useEffect(() => {
    if (query.new === "1" && !entered.current) {
      entered.current = true;
      const n = newNote(query.customer);
      setActive(n.id);
      window.history.replaceState(
        window.history.state,
        "",
        "/notes?note=" + encodeURIComponent(n.id),
      );
    }
    const pop = () =>
      setActive(new URLSearchParams(window.location.search).get("note"));
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [query.new, query.customer]);
  function open(id: string, push = true) {
    setActive(id);
    if (push)
      window.history.pushState(
        window.history.state,
        "",
        "/notes?note=" + encodeURIComponent(id),
      );
  }
  function close() {
    setActive(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("note") || url.searchParams.has("new")) {
      url.searchParams.delete("note");
      url.searchParams.delete("new");
      window.history.replaceState(
        window.history.state,
        "",
        url.pathname + url.search,
      );
    }
  }
  const records = Object.values(notes)
    .filter((n) => !n.deleted)
    .sort(
      (a, b) =>
        (b.changed ?? (!seededNotes[b.id] ? 1 : 0)) -
        (a.changed ?? (!seededNotes[a.id] ? 1 : 0)),
    );
  const filtered = records.filter(
    (n) =>
      (!customer || n.company === customer) &&
      cells(n).join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  const counts = Object.fromEntries(
    tabs.map((t) => [t, filtered.filter((n) => includesNote(n, t)).length]),
  );
  const visible = filtered.filter((n) => includesNote(n, tab));
  if (sort.col >= 0)
    visible.sort(
      (a, b) =>
        cells(a)[sort.col].localeCompare(cells(b)[sort.col], undefined, {
          numeric: true,
        }) * sort.dir,
    );
  const draw: ViewOverride = (part, d, children, props) => {
    if (d.tag !== "button") return undefined;
    const name = cssText(partText(part)),
      aria = d.props?.["aria-label"];
    if (d.props?.role === "tab" && tabs.includes(name)) {
      props["aria-selected"] = tab === name;
      props.className =
        (d.className ?? "").replace(/bg-panelBg|bg-card/g, "") +
        " ac-support-tab";
      return (
        <button {...props}>
          {name}
          <small>{counts[name]}</small>
        </button>
      );
    }
    if (aria === "Table" || aria === "Cards")
      props["aria-selected"] = aria === (cards ? "Cards" : "Table");
    if (name === "Filter by Customer" && customer)
      return (
        <button {...props}>
          <Building2 size={14} />
          {customer}
          <ChevronDown size={12} />
        </button>
      );
    return undefined;
  };
  function action(value: string, button: HTMLElement) {
    const name = cssText(value);
    if (tabs.includes(name)) {
      setTab(name);
      return;
    }
    if (name === "New note") {
      open(newNote(customer).id, false);
      return;
    }
    if (name === "Cards" || name === "Table") {
      setCards(name === "Cards");
      return;
    }
    setMenu(positionMenu(name.toLowerCase(), button, 250));
  }
  let items: MenuItem[] = [];
  if (menu?.key === "filter by customer")
    items = [
      {
        label: "All customers",
        active: !customer,
        onClick: () => {
          setCustomer("");
          setMenu(null);
        },
      },
      ...companies.map((c) => ({
        label: c.name,
        active: customer === c.name,
        icon: <Avatar file={c.mesh} square />,
        onClick: () => {
          setCustomer(c.name);
          setMenu(null);
        },
      })),
    ];
  if (menu?.key === "edit view")
    items = titles.slice(1).map((label, i) => ({
      label,
      active: !hidden.includes(i + 1),
      onClick: () =>
        setHidden(
          hidden.includes(i + 1)
            ? hidden.filter((n) => n !== i + 1)
            : [...hidden, i + 1],
        ),
    }));
  function bucket(n: Note) {
    if (n.updated === "Today" || n.updated === "Yesterday") return n.updated;
    const parsed = new Date(n.updated);
    if (parsed.getFullYear() === 2026 && parsed.getMonth() === 9)
      return parsed.getDate() >= 21
        ? "Earlier this week"
        : "Earlier this month";
    return Number.isNaN(parsed.valueOf())
      ? n.updated
      : parsed.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  const groups = visible.reduce<Record<string, Note[]>>((byDate, n) => {
    (byDate[bucket(n)] ??= []).push(n);
    return byDate;
  }, {});
  const grid = cards ? (
    <div className="ac-notes-grid">
      {Object.entries(groups).map(([name, group]) => (
        <section key={name}>
          <h2>
            {name}
            <small>{group?.length}</small>
          </h2>
          <div>
            {group?.map((n) => {
              const c = findCompany(n.company),
                owner = staff.find((p) => p.name === n.author);
              return (
                <div
                  role="button"
                  tabIndex={0}
                  className="ac-note-card"
                  key={n.id}
                  onClick={() => open(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget)
                      open(n.id);
                  }}
                >
                  <header>
                    <Link
                      href={"/customers/" + c?.id}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Avatar file={c?.mesh || "g1"} square />
                      {n.company}
                    </Link>
                    <small>
                      {n.ai ? <Sparkles size={15} /> : <FileText size={15} />}{" "}
                      {n.ai ? "AI" : "Note"}
                    </small>
                  </header>
                  <strong>{n.title || "Untitled note"}</strong>
                  <p>{plain(n)}</p>
                  <footer>
                    <span>
                      {owner ? (
                        <Avatar file={owner.avatar} />
                      ) : (
                        <AgentMark agent={n.author} size={16} />
                      )}{" "}
                      {n.author}
                    </span>
                    {n.links[0] && (
                      <Link
                        href={n.links[0].href}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link2 size={13} />
                        {n.links[0].label}
                      </Link>
                    )}
                  </footer>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  ) : undefined;
  return (
    <div
      data-ac-rendered=""
      className="ac-support-root"
      onClick={(e) => e.stopPropagation()}
    >
      <CollectionView
        view={original}
        items={visible.map((n) => ({ id: n.id, cells: cells(n) }))}
        onOpen={open}
        onButton={action}
        onSearch={setSearch}
        search={search}
        override={draw}
        alternate={
          visible.length ? (
            grid
          ) : (
            <div className="ac-support-no-results">
              <FileText size={26} />
              <strong>No matching notes</strong>
              <p>
                Notes you write on customers, meetings, messages and contracts
                all collect here.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setCustomer("");
                  setTab("All notes");
                }}
              >
                Clear filters
              </button>
            </div>
          )
        }
        selected={active ? [active] : []}
        hidden={hidden}
        onSort={(col) =>
          setSort({ col, dir: sort.col === col ? -sort.dir : 1 })
        }
      />
      {menu && (
        <SupportMenu
          key={menu.key}
          menu={menu}
          width={250}
          title={menu.key === "edit view" ? "Edit view" : undefined}
          search={
            menu.key === "filter by customer" ? "Search customers" : undefined
          }
          items={items}
          onClose={() => setMenu(null)}
        />
      )}
      {active && notes[active] && !notes[active].deleted && (
        <NoteEditor
          key={active}
          note={notes[active]}
          onChange={(n) => saveNote({ ...n, changed: Date.now() })}
          onClose={close}
        />
      )}
    </div>
  );
}
