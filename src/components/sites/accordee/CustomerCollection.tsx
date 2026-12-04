"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  Columns3,
  Copy,
  Download,
  Folder,
  GalleryHorizontalEnd,
  Globe,
  Kanban,
  LayoutList,
  List,
  MoreHorizontal,
  Plus,
  Settings2,
  SlidersHorizontal,
  Table2,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { downloadCsv, type WorkspaceView } from "./catalog-types";
import { useLocalRecord } from "./DiscoveryShared";
import { CustomerWizard } from "./CustomerWizard";
import { CustomerTable, partsWith } from "./CustomerTable";
import { customerSummary, useMetricValues } from "./metric-values";
import { CustomerModes } from "./CustomerModes";
import {
  CustomerFiltersPanel,
  CustomerViewSettings,
  copyCustomerText,
  groupingOptions,
} from "./CustomerViewSettings";
import {
  columns,
  defaultViews,
  emptyFilter,
  makeView,
  ratingOptions,
  useCustomers,
  viewKinds,
  visibleCustomers,
  type Customer,
  type CustomerType,
  type CustomerView,
} from "./customer-model";
import "./customers.css";

const icons = {
  Table: Table2,
  List: List,
  Kanban: Kanban,
  Grouped: LayoutList,
  Gallery: GalleryHorizontalEnd,
  Folders: Folder,
  Map: Globe,
  Timeline: Columns3,
};
type Config = { active: string; views: CustomerView[] };
type Menu = {
  kind: "views" | "filter" | "group" | "rating" | "owner" | "tags" | "more";
  x: number;
  y: number;
};
export function CustomerCollection({
  original,
  query,
}: {
  original: WorkspaceView;
  query: Record<string, string>;
}) {
  const router = useRouter();
  const metrics = useMetricValues();
  const { customers, update, add } = useCustomers();
  const [settings, save] = useLocalRecord<Config>("accordee.customer-views.v2");
  const [localView, setLocalView] = useState(query.view || "");
  const config = settings.workspace || { views: defaultViews, active: "table" };
  const current =
    config.views.find((v) => v.id === (localView || config.active)) ||
    config.views[0];
  const visible = visibleCustomers(customers, current);
  const [menu, setMenu] = useState<Menu | null>(null),
    [manage, setManage] = useState(false),
    [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<string[]>([]),
    [deleting, setDeleting] = useState(false),
    [notice, setNotice] = useState("");
  const moving = useRef("");
  const [, saveFavorite] = useLocalRecord<boolean>(
    "accordee.customer-stars.v2",
  );
  useEffect(() => {
    if (query.record && /^(?:\d+|local-[\w-]+)$/.test(query.record))
      router.replace("/customers/" + encodeURIComponent(query.record));
  }, [query.record, router]);
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(null);
        setDeleting(false);
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 2100);
      return () => clearTimeout(t);
    }
  }, [notice]);
  function write(views: CustomerView[], active = current.id) {
    save("workspace", { active, views });
    setLocalView(active);
  }
  function change(changes: Partial<CustomerView>) {
    write(
      config.views.map((v) => (v.id === current.id ? { ...v, ...changes } : v)),
    );
  }
  function pick(id: string) {
    setSelected([]);
    setManage(false);
    setMenu(null);
    write(config.views, id);
  }
  function newView(type: CustomerType, group?: string) {
    let name = type + " View";
    if (type === "Grouped" && group) name = group + " View";
    let i = 2,
      unique = name;
    while (config.views.some((v) => v.name === unique)) {
      unique = name + " " + i++;
    }
    const v = makeView(type, crypto.randomUUID(), unique);
    if (group) v.group = group;
    write([...config.views, v], v.id);
    setSelected([]);
    setMenu(null);
  }
  function open(id: string) {
    router.push("/customers/" + encodeURIComponent(id));
  }
  function place(
    kind: Menu["kind"],
    button: HTMLElement,
    width = 252,
    above = false,
  ) {
    const r = button.getBoundingClientRect();
    const left = kind === "filter" ? r.right - 340 : r.left;
    setMenu(
      menu?.kind === kind
        ? null
        : {
            kind,
            x: Math.max(
              5,
              Math.min(
                innerWidth - (kind === "filter" ? 340 : width) - 6,
                left,
              ),
            ),
            y: above
              ? Math.max(6, r.top - 235)
              : Math.min(r.bottom + 6, innerHeight - 170),
          },
    );
  }
  function exportRows(ids?: string[]) {
    const rows = ids ? customers.filter((c) => ids.includes(c.id)) : visible;
    const cols = columns.filter((c) => !current.hidden.includes(c.key));
    downloadCsv("Customers", [
      cols.map((c) => c.name),
      ...rows.map((c) =>
        cols.map((col) =>
          Array.isArray(c[col.key])
            ? (c[col.key] as string[]).join(", ")
            : String(c[col.key]),
        ),
      ),
    ]);
  }
  const changeMany = (fields: Partial<Customer>) => {
    selected.forEach((id) => update(id, fields));
    setMenu(null);
  };
  const summary = partsWith(
    original,
    (n) =>
      original.elements[n[0]].className?.includes(
        "grid transition-[grid-template-rows",
      ) === true,
  )[0];
  return (
    <div className="ac-customer-workspace">
      <div className="ac-customer-toolbar">
        <div className="ac-customer-tabs" role="tablist" aria-label="Views">
          {config.views.map((v) => {
            const Icon = icons[v.type];
            return (
              <button
                key={v.id}
                role="tab"
                aria-selected={v.id === current.id}
                title="Drag to reorder"
                draggable
                onDragStart={(e) => {
                  moving.current = v.id;
                  e.dataTransfer.setData("text/plain", v.id);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = config.views.findIndex(
                      (t) => t.id === moving.current,
                    ),
                    to = config.views.indexOf(v);
                  if (from >= 0 && to >= 0) {
                    const next = config.views.slice();
                    next.splice(to, 0, next.splice(from, 1)[0]);
                    write(next);
                  }
                  moving.current = "";
                }}
                onClick={() => pick(v.id)}
                onDoubleClick={() => setManage(true)}
              >
                <Icon size={15} />
                {v.name}
              </button>
            );
          })}
          <button
            aria-haspopup="menu"
            onClick={(e) => place("views", e.currentTarget, 285)}
          >
            <Plus size={14} />
            View
          </button>
        </div>
        <div className="ac-customer-tools">
          <button aria-label="Export Table" onClick={() => exportRows()}>
            <Download />
            <span>Export Table</span>
          </button>
          <button
            aria-label="Filter & Sort"
            onClick={(e) => place("filter", e.currentTarget, 320)}
          >
            <SlidersHorizontal />
            <span>Filter &amp; Sort</span>
            {JSON.stringify(emptyFilter) !== JSON.stringify(current.filter) && (
              <i />
            )}
          </button>
          <button
            aria-label="Edit View"
            onClick={() => {
              setMenu(null);
              setManage(true);
            }}
          >
            <Settings2 />
            <span>Edit View</span>
          </button>
          <button
            aria-label="Add Company"
            className="ac-cust-primary"
            onClick={() => setCreating(true)}
          >
            <Plus />
            <span>Add Company</span>
          </button>
        </div>
      </div>
      {summary && current.overview && (
        <WorkspaceBlocks
          view={original}
          parts={[customerSummary(summary, customers.length, metrics)]}
        />
      )}
      {current.type === "Table" || current.type === "Grouped" ? (
        <CustomerTable
          key={current.id}
          original={original}
          view={current}
          customers={visible}
          selected={selected}
          select={setSelected}
          open={open}
          change={change}
          filterColumn={(key) => {
            change({ filter: { ...current.filter, column: key, value: "" } });
            setMenu({
              kind: "filter",
              x: Math.min(270, innerWidth - 310),
              y: 126,
            });
          }}
        />
      ) : (
        <CustomerModes
          key={current.id}
          view={current}
          customers={visible}
          open={open}
          patch={update}
          group={(group) => change({ group })}
        />
      )}
      {selected.length > 0 && (
        <div
          role="toolbar"
          aria-label="Selected customers"
          className="ac-bulk-bar"
        >
          <button aria-label="Clear selection" onClick={() => setSelected([])}>
            <X />
          </button>
          <strong>
            {selected.length} {selected.length === 1 ? "customer" : "customers"}{" "}
            selected
          </strong>
          <button onClick={(e) => place("rating", e.currentTarget, 206, true)}>
            Rating
          </button>
          <button onClick={(e) => place("owner", e.currentTarget, 206, true)}>
            Owner
          </button>
          <button onClick={(e) => place("tags", e.currentTarget, 206, true)}>
            <Tags />
            Tags
          </button>
          <button
            onClick={() =>
              router.push(
                "/contracts?new=1&customer=" + encodeURIComponent(selected[0]),
              )
            }
          >
            New contract
          </button>
          <button onClick={() => exportRows(selected)}>
            <Download />
            Export
          </button>
          <button
            onClick={() => {
              void copyCustomerText(
                customers
                  .filter((c) => selected.includes(c.id))
                  .map(
                    (c) =>
                      c.name + "\t" + location.origin + "/customers/" + c.id,
                  )
                  .join("\n"),
              );
              setNotice("Copied");
            }}
          >
            <Copy />
            Copy
          </button>
          <button
            aria-label="More actions"
            onClick={(e) => place("more", e.currentTarget, 206, true)}
          >
            <MoreHorizontal />
            More
          </button>
        </div>
      )}
      {menu && (
        <>
          <div
            className="ac-board-menu-cover"
            onPointerDown={() => setMenu(null)}
          />
          <div
            role={menu.kind === "filter" ? "dialog" : "menu"}
            aria-label={menu.kind === "filter" ? "Filter & sort" : undefined}
            className={
              "ac-cust-pop " + (menu.kind === "filter" ? "filter" : "")
            }
            style={{
              left: Math.max(5, menu.x),
              top: menu.y,
              maxHeight: Math.max(145, innerHeight - menu.y - 8),
            }}
          >
            {menu.kind === "views" ? (
              <>
                <h3>Add a view</h3>
                {viewKinds.map(([type, description]) => {
                  const Icon = icons[type];
                  return (
                    <button
                      role="menuitem"
                      key={type}
                      onClick={() =>
                        type === "Grouped"
                          ? setMenu({ ...menu, kind: "group" })
                          : newView(type)
                      }
                    >
                      <Icon size={17} />
                      <span>
                        {type}
                        <small>{description}</small>
                      </span>
                    </button>
                  );
                })}
              </>
            ) : menu.kind === "group" ? (
              <>
                <button onClick={() => setMenu({ ...menu, kind: "views" })}>
                  <ChevronLeft />
                  Back
                </button>
                <h3>Group by</h3>
                {groupingOptions.slice(1).map((g) => (
                  <button
                    role="menuitem"
                    key={g}
                    onClick={() => newView("Grouped", g)}
                  >
                    {g}
                  </button>
                ))}
              </>
            ) : menu.kind === "filter" ? (
              <>
                <h2>Filter &amp; sort</h2>
                <CustomerFiltersPanel
                  view={current}
                  customers={customers}
                  visibleCount={visible.length}
                  onChange={change}
                  done={() => setMenu(null)}
                />
              </>
            ) : menu.kind === "more" ? (
              <>
                <button
                  role="menuitem"
                  onClick={() => {
                    selected.forEach((id) => saveFavorite(id, true));
                    setMenu(null);
                    setNotice("Added to favorites");
                  }}
                >
                  <Check />
                  Add to favorites
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(null);
                    setDeleting(true);
                  }}
                >
                  <Trash2 />
                  Delete
                </button>
              </>
            ) : (
              <>
                {(menu.kind === "rating"
                  ? ratingOptions
                  : menu.kind === "owner"
                    ? [...new Set(customers.map((c) => c.accountOwner))]
                    : [...new Set(customers.flatMap((c) => c.tags))]
                ).map((v) => (
                  <button
                    key={v}
                    role="menuitem"
                    onClick={() => {
                      if (menu.kind === "tags") {
                        selected.forEach((id) => {
                          const c = customers.find((rec) => rec.id === id);
                          if (c)
                            update(id, { tags: [...new Set([...c.tags, v])] });
                        });
                        setMenu(null);
                      } else
                        changeMany(
                          menu.kind === "rating"
                            ? { rating: v }
                            : { accountOwner: v },
                        );
                    }}
                  >
                    {v}
                  </button>
                ))}
              </>
            )}
          </div>
        </>
      )}
      {manage && (
        <CustomerViewSettings
          view={current}
          customers={customers}
          visibleCount={visible.length}
          onChange={change}
          onClose={() => setManage(false)}
          duplicate={() => {
            const v = {
              ...current,
              id: crypto.randomUUID(),
              name: current.name + " copy",
            };
            write([...config.views, v], v.id);
            setManage(false);
          }}
          remove={() => {
            const views = config.views.filter((v) => v.id !== current.id);
            if (!views.length)
              views.push(makeView("Table", "table", "Table View"));
            write(views, views[0].id);
            setManage(false);
          }}
          copy={() => {
            void copyCustomerText(
              location.origin +
                "/customers?view=" +
                encodeURIComponent(current.id),
            );
            setNotice("Link copied");
          }}
          exportRows={() => exportRows()}
        />
      )}
      {creating && (
        <CustomerWizard
          onClose={() => setCreating(false)}
          onSave={(fields) => {
            const id = add(fields);
            setCreating(false);
            open(id);
          }}
        />
      )}
      {deleting && (
        <div className="ac-board-confirm" role="dialog">
          <section>
            <h2>
              Delete {selected.length}{" "}
              {selected.length === 1 ? "customer" : "customers"}?
            </h2>
            <footer>
              <button onClick={() => setDeleting(false)}>Cancel</button>
              <button
                onClick={() => {
                  selected.forEach((id) => update(id, { removed: true }));
                  setSelected([]);
                  setDeleting(false);
                }}
              >
                Delete
              </button>
            </footer>
          </section>
        </div>
      )}
      {notice && (
        <div className="ac-crm-notice" role="status">
          <Check size={15} />
          {notice}
        </div>
      )}
    </div>
  );
}
