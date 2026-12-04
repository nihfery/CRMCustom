"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutList,
  Ticket as TicketIcon,
  UserRound,
} from "lucide-react";
import {
  partText,
  type CollectionRows,
  type RouteDescription,
  type WorkspaceView,
} from "./catalog-types";
import { HelpdeskTicket } from "./HelpdeskTicket";
import { HelpdeskWizard } from "./HelpdeskWizard";
import {
  assignees,
  ticketAvatars,
  findCompany,
  freshEvent,
  isClosed,
  newTicket,
  priorities,
  queues,
  saveTicket,
  statuses,
  useTickets,
  type Ticket,
} from "./support-model";
import {
  CollectionView,
  cssText,
  positionMenu,
  SupportMenu,
  type MenuItem,
  type MenuPosition,
  type ViewOverride,
} from "./SupportView";
import { Avatar } from "./shell-data";

const views = [
  "My tickets",
  "Unassigned",
  "All open",
  "Due soon",
  "Pending",
  "Solved",
];
const columns = [
  "Select",
  "Row number",
  "Ticket",
  "Subject",
  "Customer",
  "Requester",
  "Status",
  "Priority",
  "Target",
  "Assignee",
  "Queue",
  "Updated",
];
function inView(t: Ticket, view: string) {
  if (view === "Solved") return isClosed(t.status);
  if (isClosed(t.status)) return false;
  if (view === "My tickets") return t.assignee === "Jane Moore";
  if (view === "Unassigned")
    return t.assignee === "Unassigned" || t.assignee === "—";
  if (view === "Pending")
    return t.status === "Pending" || t.status === "On hold";
  if (view === "Due soon")
    return (
      t.target.startsWith("Late") ||
      /^(Reply|Solve) in \d+m$/.test(t.target) ||
      /^Solve in [1-7]h$/.test(t.target)
    );
  return true;
}
const cells = (t: Ticket) => [
  "",
  "",
  t.id,
  t.subject,
  t.customer,
  t.requester,
  t.status,
  t.priority,
  t.target,
  t.assignee,
  t.queue,
  t.updated,
];

export function Helpdesk({
  id,
  original,
  rows,
  query,
}: {
  id?: string;
  original: WorkspaceView;
  route: RouteDescription;
  rows: CollectionRows;
  query: Record<string, string>;
}) {
  const router = useRouter();
  const openTicket = (value: string) =>
    router.push("/helpdesk/" + encodeURIComponent(value));
  const all = useTickets(rows);
  const [tab, setTab] = useState("All open"),
    [queue, setQueue] = useState("Every queue"),
    [priority, setPriority] = useState(""),
    [owner, setOwner] = useState(""),
    [search, setSearch] = useState("");
  const [board, setBoard] = useState(false),
    [byOwner, setByOwner] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [hidden, setHidden] = useState<number[]>([]),
    [sort, setSort] = useState({ col: -1, dir: 1 });
  const [menu, setMenu] = useState<MenuPosition | null>(null),
    [wizard, setWizard] = useState(query.new === "1");
  const [showKpi, setShowKpi] = useState(true);
  if (id && all[id] && !all[id].deleted)
    return (
      <HelpdeskTicket key={id} ticket={all[id]} all={all} view={original} />
    );
  if (id)
    return (
      <div className="ac-support-empty">
        <TicketIcon />
        <p>Ticket unavailable</p>
        <Link href="/helpdesk">Back to Helpdesk</Link>
      </div>
    );
  const records = Object.values(all)
    .filter((t) => !t.deleted)
    .sort((a, b) => (b.created ?? "").localeCompare(a.created ?? ""));
  const filtered = records.filter(
    (t) =>
      (queue === "Every queue" || queue === t.queue) &&
      (!priority || priority === t.priority) &&
      (!owner || owner === t.assignee) &&
      (!query.customer ||
        t.customer === (findCompany(query.customer)?.name ?? query.customer)) &&
      cells(t).join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  const openTickets=records.filter(t=>!isClosed(t.status));
  const grouped = Object.fromEntries(
    views.map((v) => [v, filtered.filter((t) => inView(t, v)).length]),
  );
  const visible = filtered.filter((t) => inView(t, tab));
  if (sort.col >= 0)
    visible.sort(
      (a, b) =>
        cells(a)[sort.col].localeCompare(cells(b)[sort.col], undefined, {
          numeric: true,
        }) * sort.dir,
    );
  function onButton(raw: string, button: HTMLElement) {
    const key = cssText(raw);
    if (views.includes(key) && button.getAttribute("role") === "tab") {
      setTab(key);
      setSelected([]);
      return;
    }
    if (key === "New ticket") {
      setWizard(true);
      return;
    }
    if (key === "Table" || key === "Board") {
      setBoard(key === "Board");
      return;
    }
    setMenu(
      positionMenu(
        views.includes(key) ? "views" : key.toLowerCase(),
        button,
        230,
      ),
    );
  }
  const draw: ViewOverride = (part, d, children, props) => {
    if(d.tag==="span"&&d.className?.includes("text-heading-sm")&&partText(part)==="40"){
      return <span {...props}>{openTickets.length}</span>;
    }
    if(d.tag==="span"&&partText(part)==="9 late · 3 unassigned"){
      return <span {...props}>{openTickets.filter(t=>t.target.startsWith("Late")).length} late · {openTickets.filter(t=>inView(t,"Unassigned")).length} unassigned</span>;
    }
    if (
      !showKpi &&
      d.tag === "div" &&
      d.className?.startsWith("grid transition-[grid-template-rows,opacity]")
    )
      return null;
    if (d.tag !== "button") return undefined;
    const label = cssText(partText(part)),
      aria = d.props?.["aria-label"];
    if (board && label === "Edit View")
      return (
        <div className="ac-ticket-board-tools">
          {["By status", "By assignee"].map((v, i) => (
            <button
              key={v}
              aria-pressed={i === Number(byOwner)}
              onClick={() => setByOwner(!!i)}
            >
              {v}
            </button>
          ))}
        </div>
      );
    if (d.props?.role === "tab" && views.includes(label)) {
      props["aria-selected"] = tab === label;
      props.className =
        (d.className ?? "").replace(/bg-panelBg|bg-card/g, "") +
        " ac-support-tab";
      return (
        <button {...props}>
          {label}
          {label !== "Solved" && <small>{grouped[label]}</small>}
        </button>
      );
    }
    if (views.includes(label) && !d.props?.role)
      return (
        <button {...props}>
          {tab}
          <small>{tab === "Solved" ? "" : grouped[tab]}</small>
          <ChevronDown size={13} />
        </button>
      );
    if (aria === "Queue" && queue !== "Every queue")
      return (
        <button {...props}>
          <LayoutList size={14} />
          {queue}
          <ChevronDown size={13} />
        </button>
      );
    if (aria === "Table" || aria === "Board")
      props["aria-checked"] = aria === (board ? "Board" : "Table");
    if (label === "Filter" && (priority || owner))
      props["data-filtered"] = "true";
    return undefined;
  };
  const pick = (set: (v: string) => void, v: string) => () => {
    set(v);
    setMenu(null);
  };
  let options: MenuItem[] = [];
  if (menu?.key === "queue")
    options = ["Every queue", ...queues].map((q) => ({
      label: q,
      active: queue === q,
      onClick: pick(setQueue, q),
    }));
  if (menu?.key === "views")
    options = views.map((v) => ({
      label: v,
      active: tab === v,
      onClick: pick(setTab, v),
    }));
  if (menu?.key === "edit view")
    options = [
      {
        label: "Show summary",
        active: showKpi,
        onClick: () => setShowKpi(!showKpi),
      },
      ...columns.slice(2).map((v, i) => ({
        label: v,
        active: !hidden.includes(i + 2),
        onClick: () =>
          setHidden(
            hidden.includes(i + 2)
              ? hidden.filter((n) => n !== i + 2)
              : [...hidden, i + 2],
          ),
      })),
    ];
  if (menu?.key === "filter")
    options = [
      ...priorities.map((v) => ({
        label: v,
        active: priority === v,
        onClick: pick(setPriority, priority === v ? "" : v),
      })),
      ...assignees.map((v) => ({
        label: v,
        active: owner === v,
        onClick: pick(setOwner, owner === v ? "" : v),
      })),
      {
        label: "Clear filters",
        onClick: () => {
          setOwner("");
          setPriority("");
          setQueue("Every queue");
          setMenu(null);
        },
      },
    ];
  const boardContent = board ? (
    <div className="ac-ticket-board-wrap">
      <div className="ac-ticket-board">
        {(byOwner
          ? assignees
          : statuses.filter((s) =>
              tab === "Solved" ? isClosed(s) : !isClosed(s),
            )
        ).map((group) => {
          const items = visible.filter(
            (t) => t[byOwner ? "assignee" : "status"] === group,
          );
          return (
            <section
              key={group}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const t = all[e.dataTransfer.getData("text/plain")];
                if (t)
                  saveTicket({
                    ...t,
                    [byOwner ? "assignee" : "status"]: group,
                    updated: "Now",
                    events: [
                      ...(t.events ?? []),
                      freshEvent(
                        "Change",
                        "Jane Moore set " +
                          (byOwner ? "assignee" : "status") +
                          " to " +
                          group,
                      ),
                    ],
                  });
              }}
            >
              <h3>
                <i data-tone={group} />
                {group}
                <small>{items.length}</small>
              </h3>
              {items.map((t) => (
                <button
                  key={t.id}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", t.id)
                  }
                  onClick={() => openTicket(t.id)}
                >
                  <small>
                    <i className="ac-ticket-dot" data-tone={t.priority} />
                    {t.id}
                    <time>{t.updated}</time>
                  </small>
                  <strong>{t.subject}</strong>
                  <span>
                    <Avatar
                      file={findCompany(t.customer)?.mesh || "g1"}
                      square
                    />
                    {t.customer}
                  </span>
                  <footer>
                    <span data-late={t.target.startsWith("Late") || undefined}>
                      {t.target}
                    </span>
                    {ticketAvatars[t.assignee] ? (
                      <Avatar file={ticketAvatars[t.assignee]} />
                    ) : (
                      <UserRound size={13} />
                    )}
                  </footer>
                </button>
              ))}
            </section>
          );
        })}
      </div>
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
        items={visible.map((t) => ({ id: t.id, cells: cells(t) }))}
        onOpen={openTicket}
        onButton={onButton}
        onSearch={setSearch}
        search={search}
        override={draw}
        alternate={
          visible.length ? (
            boardContent
          ) : (
            <div className="ac-support-no-results">
              <TicketIcon size={26} />
              <strong>No tickets match</strong>
              <p>
                Try a different search or queue, or clear the filters to see
                every ticket.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setQueue("Every queue");
                  setPriority("");
                  setOwner("");
                  setTab("All open");
                  if (query.customer) router.replace("/helpdesk");
                }}
              >
                Clear filters
              </button>
            </div>
          )
        }
        selected={selected}
        hidden={hidden}
        onSort={(col) =>
          setSort({ col, dir: sort.col === col ? -sort.dir : 1 })
        }
        onSelect={(id) =>
          setSelected((old) =>
            old.includes(id) ? old.filter((i) => i !== id) : [...old, id],
          )
        }
      />
      {selected.length > 0 && (
        <div className="ac-support-bulk">
          <span>{selected.length} selected</span>
          <button
            onClick={() => {
              selected.forEach((i) =>
                saveTicket({ ...all[i], status: "Solved", updated: "Now" }),
              );
              setSelected([]);
            }}
          >
            Solve
          </button>
          <button onClick={() => setSelected([])}>Clear</button>
        </div>
      )}
      {menu && (
        <SupportMenu
          key={menu.key}
          menu={menu}
          width={230}
          title={
            menu.key === "filter"
              ? "Priority and assignee"
              : menu.key === "edit view"
                ? "Edit view"
                : undefined
          }
          items={options}
          onClose={() => setMenu(null)}
        />
      )}
      {wizard && (
        <HelpdeskWizard
          customer={query.customer}
          onClose={() => setWizard(false)}
          onSave={(fields) => {
            const result = newTicket(fields, Object.keys(all));
            openTicket(result.id);
          }}
        />
      )}
    </div>
  );
}
