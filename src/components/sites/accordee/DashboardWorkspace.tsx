"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  GripVertical,
  LayoutGrid,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { useLocalRecord } from "./DiscoveryShared";
import { ChartInteractions } from "./ChartInteractions";
import { metricCard, useMetricValues } from "./metric-values";
import type {
  RouteDescription,
  ViewElement,
  ViewPart,
  WorkspaceView,
} from "./catalog-types";
import "./dashboard.css";

type Placement = { id: string; key: string; w: number; h: number };
type Board = { id: string; name: string; cards: Placement[] };
type LibraryCard = {
  name: string;
  description: string;
  group: string;
  size: number[];
  node: ViewElement;
};
export type DashboardLibrary = {
  view: WorkspaceView;
  cards: Record<string, LibraryCard>;
  tabs: Record<string, Omit<Placement, "id">[]>;
  periods?: Record<string, ViewElement>;
};
type Layout = { active: string; boards: Board[] };
type Pop = { type: "tab" | "size"; id: string; left: number; top: number };
const uid = () => crypto.randomUUID();
function defaults(library: DashboardLibrary): Layout {
  return {
    active: "Overview",
    boards: Object.entries(library.tabs).map(([name, cards]) => ({
      id: name,
      name,
      cards: cards.map((card, index) => ({ ...card, id: name + "-" + index })),
    })),
  };
}
function gridStyles(w: number, h: number): CSSProperties {
  return {
    "--w": w,
    "--w6": Math.min(6, Math.max(2, Math.round(w / 2))),
    "--w2": w <= 3 ? 1 : 2,
    "--h": h,
  } as CSSProperties;
}
function findCards(view: WorkspaceView) {
  const cards: Record<string, ViewElement> = {};
  function walk(part: ViewPart) {
    if (typeof part === "string") return;
    const key = view.elements[part[0]].props?.["data-card"];
    if (typeof key === "string") {
      cards[key] = part;
      return;
    }
    (part.slice(1) as ViewPart[]).forEach(walk);
  }
  view.body.forEach(walk);
  return cards;
}

export function DashboardWorkspace({
  library,
  original,
  route,
  customer,
}: {
  library: DashboardLibrary;
  original: WorkspaceView;
  route?: RouteDescription;
  customer?: { id: string; name: string };
}) {
  const router = useRouter();
  const metrics = useMetricValues(customer?.id);
  const [saved, save] = useLocalRecord<Layout>(
    customer
      ? "accordee.customer-dashboard.v2"
      : "accordee.dashboard-layout.v2",
  );
  const layout = saved.workspace ?? defaults(library);
  const active =
    layout.boards.find((board) => board.id === layout.active) ??
    layout.boards[0];
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [rename, setRename] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [menu, setMenu] = useState<Pop | null>(null);
  const [confirm, setConfirm] = useState<"reset" | "delete" | null>(null);
  const [periods, setPeriods] = useState<Record<string, WorkspaceView>>({});
  const [presetViews, setPresetViews] = useState<Record<string, WorkspaceView>>(
    {},
  );
  const [previewSize, setPreviewSize] = useState<{
    id: string;
    w: number;
    h: number;
  } | null>(null);
  const [drawerWidth, setDrawerWidth] = useState(480);
  const moving = useRef<string | null>(null);
  const chartRequest = useRef<Record<string, number>>({});
  const grid = useRef<HTMLDivElement>(null);
  const initial = active.id === "Overview" ? original : presetViews[active.id];
  const seeded = initial ? findCards(initial) : {};
  const write = (next: Layout) => save("workspace", next);
  function changeCards(cards: Placement[]) {
    write({
      ...layout,
      boards: layout.boards.map((b) =>
        b.id === active.id ? { ...b, cards } : b,
      ),
    });
  }
  async function select(id: string) {
    setMenu(null);
    setEditing(false);
    setAdding(false);
    setRename(null);
    write({ ...layout, active: id });
    const s = route?.states?.[id];
    if (!s || presetViews[id]) return;
    try {
      const response = await fetch(
        "/sites/accordee/views/" + encodeURIComponent(s.file),
      );
      if (response.ok) {
        const view = (await response.json()) as WorkspaceView;
        setPresetViews((prev) => ({ ...prev, [id]: view }));
      }
    } catch {}
  }
  function newBoard(copy?: Board) {
    const board: Board = {
      id: uid(),
      name: copy ? copy.name + " copy" : "Untitled dashboard",
      cards: copy ? copy.cards.map((c) => ({ ...c, id: uid() })) : [],
    };
    write({ active: board.id, boards: [...layout.boards, board] });
    setMenu(null);
    setAdding(false);
    setEditing(false);
    setRename(board.id);
    setNewName(board.name);
  }
  function finishName() {
    if (rename && newName.trim())
      write({
        ...layout,
        boards: layout.boards.map((b) =>
          b.id === rename ? { ...b, name: newName.trim() } : b,
        ),
      });
    setRename(null);
  }
  function add(key: string) {
    const [w, h] = library.cards[key].size;
    changeCards([...active.cards, { id: uid(), key, w, h }]);
  }
  function popup(type: Pop["type"], id: string, element: HTMLElement) {
    const r = element.getBoundingClientRect();
    setMenu(
      menu?.id === id
        ? null
        : {
            type,
            id,
            left: Math.max(8, Math.min(r.left, window.innerWidth - 202)),
            top: Math.min(r.bottom + 4, window.innerHeight - 174),
          },
    );
  }
  function sizes(card: Placement) {
    const kind = library.cards[card.key].group;
    return kind === "Metrics"
      ? [
          [2, 2],
          [3, 2],
          [4, 2],
          [6, 2],
        ]
      : kind === "Charts"
        ? [
            [4, 3],
            [4, 4],
            [6, 4],
            [8, 4],
            [12, 4],
            [12, 5],
          ]
        : [
            [4, 3],
            [6, 3],
            [6, 4],
            [8, 4],
            [12, 4],
            [12, 6],
          ];
  }
  function resize(
    event: PointerEvent<HTMLElement>,
    card: Placement,
    edge: "right" | "bottom" | "corner",
  ) {
    event.preventDefault();
    const host = grid.current;
    if (!host) return;
    const startX = event.clientX,
      startY = event.clientY;
    const n = getComputedStyle(host).gridTemplateColumns.split(" ").length;
    const step = (host.getBoundingClientRect().width + 16) / n;
    let width = card.w,
      height = card.h;
    const move = (e: globalThis.PointerEvent) => {
      width =
        edge === "bottom"
          ? card.w
          : Math.max(
              2,
              Math.min(
                12,
                card.w +
                  Math.round((e.clientX - startX) / step) *
                    Math.max(1, Math.round(12 / n)),
              ),
            );
      height =
        edge === "right"
          ? card.h
          : Math.max(
              2,
              Math.min(8, card.h + Math.round((e.clientY - startY) / 80)),
            );
      setPreviewSize({ id: card.id, w: width, h: height });
    };
    const done = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
      changeCards(
        active.cards.map((c) =>
          c.id === card.id ? { ...c, w: width, h: height } : c,
        ),
      );
      setPreviewSize(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", done);
    window.addEventListener("pointercancel", done);
  }
  function rearrange(from: string, to: string) {
    if (from === to) return;
    const next = active.cards.slice(),
      a = next.findIndex((c) => c.id === from),
      b = next.findIndex((c) => c.id === to);
    if (a < 0 || b < 0) return;
    next.splice(b, 0, next.splice(a, 1)[0]);
    changeCards(next);
  }
  async function period(card: Placement, button: HTMLElement) {
    const months = button
      .getAttribute("aria-label")
      ?.match(/^Last (3|6|12) months$/)?.[1];
    if (!months) return;
    const next = library.periods?.[months];
    if (next && card.key === "c-revenue-trend") {
      setPeriods((old) => ({
        ...old,
        [card.id]: { ...library.view, body: [next] },
      }));
      return;
    }
    const s = route?.states?.["period-" + card.key + "-" + months + "m"];
    if (!s) return;
    const ticket = (chartRequest.current[card.id] ?? 0) + 1;
    chartRequest.current[card.id] = ticket;
    try {
      const res = await fetch(
        "/sites/accordee/views/" + encodeURIComponent(s.file),
      );
      if (!res.ok) return;
      const view = (await res.json()) as WorkspaceView;
      if (chartRequest.current[card.id] === ticket)
        setPeriods((old) => ({ ...old, [card.id]: view }));
    } catch {}
  }
  const openLibrary = () => {
    setCategory("All");
    setSearch("");
    setAdding(true);
    setMenu(null);
  };
  const editingCard = active.cards.find((c) => c.id === menu?.id);
  return (
    <div
      className={"ac-dash-workspace" + (customer ? " ac-client-dashboard" : "")}
      onClick={(e) => {
        if (
          customer &&
          e.target instanceof Element &&
          (!e.target.closest(".dash-cell .size-full") ||
            e.target.closest('button[aria-label^="Last "]'))
        )
          e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setMenu(null);
          setAdding(false);
          setConfirm(null);
          setPreviewSize(null);
        }
      }}
    >
      {!customer && <h1 className="sr-only">Home</h1>}
      <div className="ac-dash-toolbar">
        {customer ? (
          <strong className="ac-client-board-label">Overview</strong>
        ) : (
          <div role="tablist" aria-label="Dashboards" className="ac-dash-tabs">
            {layout.boards.map((b, index) => (
              <div
                className="ac-dash-tab-wrap"
                data-active={active.id === b.id}
                key={b.id}
              >
                {rename === b.id ? (
                  <input
                    aria-label="Dashboard name"
                    autoFocus
                    ref={(el) => {
                      if (el && document.activeElement !== el) {
                        el.focus();
                        el.select();
                      }
                    }}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onBlur={finishName}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setRename(null);
                      }
                    }}
                  />
                ) : (
                  <>
                    <button
                      role="tab"
                      aria-selected={active.id === b.id}
                      tabIndex={active.id === b.id ? 0 : -1}
                      onClick={() => void select(b.id)}
                      onDoubleClick={() => {
                        setRename(b.id);
                        setNewName(b.name);
                      }}
                      onKeyDown={(e) => {
                        const step =
                          e.key === "ArrowRight"
                            ? 1
                            : e.key === "ArrowLeft"
                              ? -1
                              : 0;
                        if (step) {
                          e.preventDefault();
                          const next =
                            layout.boards[
                              (index + step + layout.boards.length) %
                                layout.boards.length
                            ];
                          void select(next.id);
                          (
                            e.currentTarget
                              .closest("[role=tablist]")
                              ?.querySelectorAll("[role=tab]")[
                              (index + step + layout.boards.length) %
                                layout.boards.length
                            ] as HTMLElement
                          )?.focus();
                        }
                      }}
                    >
                      <LayoutGrid size={15} />
                      {b.name}
                    </button>
                    {active.id === b.id && (
                      <button
                        className="ac-board-menu-trigger"
                        aria-label={b.name + " options"}
                        onClick={(e) => popup("tab", b.id, e.currentTarget)}
                      >
                        <ChevronDown size={13} />
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
            <button className="ac-dash-add-board" onClick={() => newBoard()}>
              <Plus size={14} />
              Add Dashboard
            </button>
          </div>
        )}
        <div className="ac-dash-tools">
          {customer && (
            <button
              aria-label="Refresh"
              onClick={() => {
                setPeriods({});
                router.refresh();
              }}
            >
              <RefreshCw />
              <span>Refresh</span>
            </button>
          )}
          <button
            aria-label={editing ? "Done" : "Edit Cards"}
            onClick={() => {
              setEditing(!editing);
              setMenu(null);
            }}
          >
            {editing ? <Check /> : <Pencil />}
            <span>{editing ? "Done" : "Edit Cards"}</span>
          </button>
          <button
            className="active"
            aria-label="Add Card"
            onClick={openLibrary}
          >
            <Plus />
            <span>Add Card</span>
          </button>
        </div>
      </div>
      <div className="ac-dash-scroll">
        <div className="ac-dash-pad">
          {editing && (
            <div className="ac-dash-instruction">
              Drag a card by its handle to move it, or drag its right or bottom
              edge to resize it. Hover a size in the toolbar to preview it.
            </div>
          )}
          {active.cards.length === 0 ? (
            <div className="ac-dash-empty">
              <span>0 cards</span>
              <LayoutGrid />
              <h2>{active.name} is empty</h2>
              <p>
                Add metrics, charts and lists, then drag them into the layout
                you want.
              </p>
              <button onClick={openLibrary}>
                <Plus size={15} />
                Add Card
              </button>
            </div>
          ) : (
            <ChartInteractions>
              <div
                className={customer ? "dash-grid dash-grid-panel" : "dash-grid"}
                ref={grid}
              >
                {active.cards.map((card) => {
                  const item = library.cards[card.key];
                  if (!item) return null;
                  const override = periods[card.id];
                  const view =
                    override ??
                    (seeded[card.key] ? initial : undefined) ??
                    library.view;
                  const root = (override?.body[0] ??
                    seeded[card.key] ??
                    item.node) as ViewElement;
                  const size = previewSize?.id === card.id ? previewSize : card;
                  return (
                    <div
                      key={card.id}
                      data-card={card.key}
                      className="dash-cell relative"
                      data-editing={editing}
                      style={gridStyles(size.w, size.h)}
                      onDragOver={(e) => {
                        if (editing && moving.current) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (moving.current) rearrange(moving.current, card.id);
                        moving.current = null;
                      }}
                    >
                      <div
                        className="size-full"
                        inert={editing}
                        onClick={(e) => {
                          const target =
                            e.target instanceof Element
                              ? e.target.closest<HTMLButtonElement>("button")
                              : null;
                          if (target) void period(card, target);
                        }}
                      >
                        <WorkspaceBlocks
                          view={view}
                          parts={
                            metricCard(root, view, card.key, metrics).slice(
                              1,
                            ) as ViewPart[]
                          }
                        />
                      </div>
                      {editing && (
                        <>
                          <div className="ac-card-actions">
                            <button
                              aria-label={"Move " + item.name}
                              draggable
                              onDragStart={(e) => {
                                moving.current = card.id;
                                e.dataTransfer.setData("text/plain", card.id);
                                e.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => (moving.current = null)}
                              onKeyDown={(e) => {
                                const offset = [
                                  "ArrowUp",
                                  "ArrowLeft",
                                ].includes(e.key)
                                  ? -1
                                  : ["ArrowDown", "ArrowRight"].includes(e.key)
                                    ? 1
                                    : 0;
                                if (offset) {
                                  e.preventDefault();
                                  const target =
                                    active.cards[
                                      active.cards.indexOf(card) + offset
                                    ];
                                  if (target) rearrange(card.id, target.id);
                                }
                              }}
                            >
                              <GripVertical />
                            </button>
                            <button
                              aria-label={`Size of ${item.name}: ${card.w}×${card.h}`}
                              onClick={(e) =>
                                popup("size", card.id, e.currentTarget)
                              }
                            >
                              {card.w}×{card.h}
                            </button>
                            <button
                              aria-label={"Duplicate " + item.name}
                              onClick={() => {
                                const at = active.cards.indexOf(card);
                                const next = active.cards.slice();
                                next.splice(at + 1, 0, { ...card, id: uid() });
                                changeCards(next);
                              }}
                            >
                              <Copy />
                            </button>
                            <button
                              aria-label={"Remove " + item.name}
                              onClick={() =>
                                changeCards(
                                  active.cards.filter((c) => c.id !== card.id),
                                )
                              }
                            >
                              <X />
                            </button>
                          </div>
                          {(["right", "bottom", "corner"] as const).map(
                            (edge) => (
                              <span
                                key={edge}
                                className={"ac-size-edge " + edge}
                                onPointerDown={(e) => resize(e, card, edge)}
                              />
                            ),
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </ChartInteractions>
          )}
        </div>
      </div>
      {adding && (
        <div
          className="ac-dash-scrim"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAdding(false);
          }}
        >
          <aside
            aria-label="Add card"
            className="ac-dash-library"
            style={{ width: drawerWidth }}
          >
            <div
              role="separator"
              aria-label="Resize drawer"
              aria-valuenow={drawerWidth}
              tabIndex={0}
              className="ac-drawer-edge"
              onDoubleClick={() => setDrawerWidth(480)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight")
                  setDrawerWidth((v) =>
                    Math.max(
                      400,
                      Math.min(800, v + (e.key === "ArrowLeft" ? 16 : -16)),
                    ),
                  );
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  setDrawerWidth(
                    Math.max(400, Math.min(800, innerWidth - e.clientX)),
                  );
              }}
            />
            <header>
              <h2>Add card</h2>
              <button aria-label="Close" onClick={() => setAdding(false)}>
                <X />
              </button>
            </header>
            <section>
              <p>
                Adding to{" "}
                <strong>
                  {customer ? customer.name + " overview" : active.name}
                </strong>
              </p>
              <label>
                <Search size={15} />
                <input
                  placeholder="Search cards"
                  aria-label="Search cards"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div role="tablist" aria-label="Card categories">
                {["All", "Metrics", "Charts", "Lists"].map((v) => (
                  <button
                    key={v}
                    role="tab"
                    aria-selected={v === category}
                    onClick={() => setCategory(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {["Metrics", "Charts", "Lists"]
                .filter((v) => category === "All" || category === v)
                .map((group) => {
                  const options = Object.entries(library.cards).filter(
                    ([, c]) =>
                      c.group === group &&
                      (c.name + " " + c.description)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                  );
                  return (
                    options.length > 0 && (
                      <section key={group}>
                        <h3>{group}</h3>
                        {options.map(([key, c]) => (
                          <button
                            className="ac-library-card"
                            key={key}
                            aria-label={"Add " + c.name}
                            onClick={() => add(key)}
                          >
                            <LayoutGrid size={17} />
                            <span>
                              <strong>{c.name}</strong>
                              <small>{c.description}</small>
                            </span>
                            <small>{c.size.join("×")}</small>
                            <Plus size={16} />
                          </button>
                        ))}
                      </section>
                    )
                  );
                })}
            </section>
          </aside>
        </div>
      )}
      {menu && (
        <>
          <div
            className="ac-board-menu-cover"
            onPointerDown={() => {
              setMenu(null);
              setPreviewSize(null);
            }}
          />
          <div
            role="menu"
            className="ac-board-menu"
            style={{ left: menu.left, top: menu.top }}
            onMouseLeave={() => setPreviewSize(null)}
          >
            {menu.type === "size" && editingCard ? (
              <>
                <small>Columns × rows</small>
                {sizes(editingCard).map(([w, h]) => (
                  <button
                    role="menuitem"
                    key={w + "-" + h}
                    onMouseEnter={() =>
                      setPreviewSize({ id: editingCard.id, w, h })
                    }
                    onClick={() => {
                      changeCards(
                        active.cards.map((c) =>
                          c.id === editingCard.id ? { ...c, w, h } : c,
                        ),
                      );
                      setMenu(null);
                      setPreviewSize(null);
                    }}
                  >
                    {w}×{h}
                    {w === editingCard.w && h === editingCard.h && <Check />}
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(null);
                    setRename(active.id);
                    setNewName(active.name);
                  }}
                >
                  <Pencil />
                  Rename
                </button>
                <button role="menuitem" onClick={() => newBoard(active)}>
                  <Copy />
                  Duplicate
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setConfirm("reset");
                    setMenu(null);
                  }}
                >
                  Reset all dashboards
                </button>
                {layout.boards.length > 1 && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      setConfirm("delete");
                      setMenu(null);
                    }}
                  >
                    <Trash2 />
                    Delete dashboard
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
      {confirm && (
        <div className="ac-board-confirm" role="dialog">
          <section>
            <h2>
              {confirm === "reset"
                ? "Reset all dashboards?"
                : "Delete dashboard?"}
            </h2>
            <p>
              {confirm === "reset"
                ? "Restore the default dashboards and their cards."
                : active.name}
            </p>
            <footer>
              <button onClick={() => setConfirm(null)}>Cancel</button>
              <button
                onClick={() => {
                  if (confirm === "reset") write(defaults(library));
                  else {
                    const boards = layout.boards.filter(
                      (b) => b.id !== active.id,
                    );
                    write({ boards, active: boards[0].id });
                  }
                  setConfirm(null);
                  setEditing(false);
                }}
              >
                {confirm === "reset" ? "Reset dashboards" : "Delete dashboard"}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
