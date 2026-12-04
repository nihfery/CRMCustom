"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import {
  Copy,
  Ellipsis,
  Mail,
  MessageSquare,
  Network,
  NotebookPen,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { ChartInteractions } from "./ChartInteractions";
import { CustomerBilling } from "./CustomerBilling";
import {
  DashboardWorkspace,
  type DashboardLibrary,
} from "./DashboardWorkspace";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { partsWith } from "./CustomerTable";
import {
  RecordActivities,
  useRecordActivity,
  type Activity,
} from "./RecordActivities";
import { useLocalRecord } from "./DiscoveryShared";
import { useCustomers, type Customer } from "./customer-model";
import { useNotes, useTickets } from "./support-model";
import { useSales } from "./sales-model";
import { readFinance, subscribeFinance, financeInitial } from "./FinanceModel";
import {
  readLocalRecords,
  partText,
  type WorkspaceView,
  type ViewPart,
  type ViewElement,
} from "./catalog-types";
import "./profiles.css";

type Body = Omit<Parameters<typeof WorkspaceBlocks>[0], "parts">;
const fields: Record<string, keyof Customer | undefined> = {
  "Legal Name": undefined,
  Email: "email",
  Website: "website",
  Location: "location",
  Founded: "founded",
  Founders: "founder",
  Crunchbase: undefined,
  Employees: "employees",
};
const tabs = [
  "Overview",
  "Contracts",
  "Quotes",
  "Billing",
  "Tickets",
  "Activities",
  "Emails",
  "Tasks",
  "Documents",
  "Boards",
  "Members",
  "Settings",
];
function extract(view: WorkspaceView) {
  const values: Record<string, string> = {};
  for (const row of partsWith(
    view,
    (n) =>
      view.elements[n[0]].className?.startsWith("group flex min-h-9") === true,
  )) {
    if (!row[1] || !row[2]) continue;
    const label = partText(row[1] as ViewPart);
    if (label in fields) values[label] = partText(row[2] as ViewPart);
  }
  return values;
}
function transform(
  view: WorkspaceView,
  values: Record<string, string>,
  star: boolean,
) {
  function walk(n: ViewPart): ViewPart {
    if (typeof n === "string")
      return n === "Favorite" && star ? "Favorited" : n;
    const next = n.slice(1) as ViewPart[],
      cls = view.elements[n[0]].className || "";
    if (cls.startsWith("group flex min-h-9") && Array.isArray(next[1])) {
      const field = partText(next[0]);
      if (field in values) next[1] = [next[1][0], values[field] || "—"];
    }
    return [n[0], ...next.map(walk)] as ViewElement;
  }
  return {
    ...view,
    body: view.body.map(walk),
    elements: view.elements.map((d) =>
      d.props?.title === "Add to favorites"
        ? {
            ...d,
            className: d.className + (star ? " ac-favorite" : ""),
            props: {
              ...d.props,
              title: star ? "Remove from favorites" : "Add to favorites",
              "aria-pressed": String(star),
            },
          }
        : d,
    ),
  };
}
type Related = {
  tab: string;
  id: string;
  title: string;
  detail: string;
  url: string;
};
export function CustomerProfile({
  id,
  seeded,
  heading,
  view,
  table,
  replacements,
  cards,
}: Body & { id: string; seeded: boolean; heading: (s: string) => void }) {
  const router = useRouter();
  const { customers, update } = useCustomers(),
    customer = customers.find((c) => c.id === id);
  const [stars, setStar] = useLocalRecord<boolean>(
    "accordee.customer-stars.v2",
  );
  const [changes, save] = useLocalRecord<Record<string, string>>(
    "accordee.customer-profile.v2",
  );
  const [menu, setMenu] = useState<{
    field: string;
    x: number;
    y: number;
  } | null>(null);
  const [edit, setEdit] = useState(""),
    [draft, setDraft] = useState(""),
    [active, setActive] = useState("Overview"),
    [notice, setNotice] = useState("");
  const [library, setLibrary] = useState<DashboardLibrary | null>(null);
  useEffect(() => {
    if (!seeded || !/^\d+$/.test(id)) return;
    const abort = new AbortController();
    fetch("/sites/accordee/customer-dashboards/" + id + ".json", {
      signal: abort.signal,
    })
      .then(async (response) => {
        if (response.ok) {
          const data = (await response.json()) as DashboardLibrary;
          if (!abort.signal.aborted) setLibrary(data);
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [id, seeded]);
  const values = seeded
    ? extract(view)
    : Object.fromEntries(
        Object.entries(fields).map(([k, key]) => [
          k,
          key && customer
            ? String(customer[key])
            : k === "Legal Name"
              ? customer?.name || ""
              : "",
        ]),
      );
  Object.assign(values, changes[id] || {});
  const name = customer?.name || (seeded ? view.title.split(" · ")[0] : "");
  const context = {
    id,
    company: name,
    person: values.Founders || customer?.founder || "",
    email: values.Email || "",
  };
  const activity = useRecordActivity(context),
    notes = useNotes(),
    tickets = useTickets({}),
    sales = useSales();
  const finance = useSyncExternalStore(
    subscribeFinance,
    readFinance,
    () => financeInitial,
  );
  const [localTasks, setLocalTasks] = useState<
    ReturnType<typeof readLocalRecords>
  >([]);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setLocalTasks(readLocalRecords("/tasks")),
    );
    return () => cancelAnimationFrame(frame);
  }, [activity.mode]);
  useEffect(() => {
    if (!seeded && name) heading(name);
  }, [name, seeded, heading]);
  useEffect(() => {
    const read = () => {
      const tag = tabs.find(
        (t) => t.toLowerCase() === location.hash.slice(1).toLowerCase(),
      );
      if (tag) setActive(tag);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 1800);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const star = !!stars[id];
  function write(field: string, value: string) {
    save(id, { ...changes[id], [field]: value });
    const key = fields[field];
    if (key && customer) update(id, { [key]: value });
    setEdit("");
    setMenu(null);
  }
  const related: Related[] = [];
  for (const r of Object.values(sales.updates))
    if (r && (r.customerId === id || r.company === name))
      related.push({
        tab:
          r.family === "quotes"
            ? "Quotes"
            : r.family === "contracts"
              ? "Contracts"
              : "Activities",
        id: r.id,
        title: r.title || r.id,
        detail: r.status,
        url: "/" + r.family + "/" + r.id,
      });
  for (const n of Object.values(notes))
    if (n.company === name && n.changed && !n.deleted)
      related.push({
        tab: "Activities",
        id: n.id,
        title: n.title || "Untitled note",
        detail: "Note",
        url: "/notes?note=" + n.id,
      });
  for (const i of Object.values(finance.records))
    if (
      (i.customer === id || i.customer === name) &&
      !finance.deleted.includes(i.id)
    )
      related.push({
        tab: "Billing",
        id: i.id,
        title: i.number,
        detail: i.status,
        url: "/invoices?open=" + i.id,
      });
  for (const t of Object.values(tickets))
    if (t.customer === name && !t.deleted)
      related.push({
        tab: "Tickets",
        id: t.id,
        title: t.subject,
        detail: t.status,
        url: "/helpdesk/" + t.id,
      });
  for (const t of localTasks)
    if (
      t.fields.Company === name ||
      Object.values(t.fields).includes("/customers/" + id)
    )
      related.push({
        tab: "Tasks",
        id: t.id,
        title: t.title,
        detail: t.fields.Owner || "Task",
        url: "/tasks?record=" + t.id,
      });
  const links = related.filter(
    (r) => active === "Overview" || active === "Activities" || r.tab === active,
  );
  function actions(e: MouseEvent<HTMLDivElement>) {
    const btn =
      e.target instanceof Element
        ? e.target.closest<HTMLElement>("button,[role=tab],a")
        : null;
    if (!btn) return;
    const label =
      btn.getAttribute("aria-label") || btn.textContent?.trim() || "";
    const field = label.replace(/ options$/, "");
    if (field in fields && label !== field) {
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      setMenu({
        field,
        x: Math.min(innerWidth - 185, r.left),
        y: Math.min(innerHeight - 145, r.bottom + 4),
      });
      return;
    }
    if (
      /^(Favorite|Favorited|Add to favorites|Remove from favorites)$/i.test(
        label,
      )
    ) {
      e.stopPropagation();
      setStar(id, !star);
      return;
    }
    if (
      ["Add Note", "Message", "Email", "New task", "New note"].includes(label)
    ) {
      e.stopPropagation();
      activity.start(
        label === "New task"
          ? "Task"
          : label === "New note"
            ? "Note"
            : (label as Activity),
      );
      return;
    }
    if (label === "Network") {
      e.stopPropagation();
      router.push("/network?map=" + encodeURIComponent(id));
      return;
    }
    const tab = tabs.find((t) => label.replace(/\s*\d+$/, "").trim() === t);
    if (
      tab &&
      (btn.getAttribute("role") === "tab" || btn.closest(".dash-cell"))
    ) {
      setActive(tab);
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search + "#" + tab.toLowerCase(),
      );
    }
  }
  const sectionLinks = (list: Related[]) =>
    list.length ? (
      <div className="ac-profile-related">
        {list.map((r) => (
          <Link key={r.tab + r.id} href={r.url}>
            <span>
              {r.title}
              <small>{r.id}</small>
            </span>
            <span>{r.detail}</span>
          </Link>
        ))}
      </div>
    ) : null;
  const patched = transform(view, changes[id] || {}, star);
  const regional = { ...replacements };
  if (regional.aside)
    regional.aside = transform(regional.aside, changes[id] || {}, star);
  const source = regional.section || patched;
  const changedBilling =
    active === "Billing" &&
    (links.length > 0 ||
      finance.deleted.some(
        (key) =>
          partsWith(
            source,
            (n) =>
              source.elements[n[0]].props?.href === "/invoices?open=" + key,
          ).length,
      ));
  const detailSection =
    active === "Overview" && library
      ? {
          replace: true,
          content: (
            <DashboardWorkspace
              library={library}
              original={view}
              customer={{ id, name }}
            />
          ),
        }
      : changedBilling
        ? {
            replace: true,
            content: (
              <CustomerBilling id={id} finance={finance} reference={source} />
            ),
          }
        : links.length && active !== "Overview"
          ? { content: sectionLinks(links) }
          : undefined;
  const ProfileCharts =
    active === "Overview" && library ? Fragment : ChartInteractions;
  const editor = edit
    ? {
        label: edit,
        input: (
          <input
            autoFocus
            aria-label={edit}
            className="ac-profile-field-input"
            value={draft}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => {
              if (e.currentTarget.dataset.cancel !== "true")
                write(edit, draft.trim());
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key === "Escape") {
                e.stopPropagation();
                e.currentTarget.dataset.cancel = "true";
                setEdit("");
              }
            }}
          />
        ),
      }
    : undefined;
  if (!seeded && !customer)
    return (
      <div className="ac-profile-unavailable">
        <h1>Customer unavailable</h1>
        <Link href="/customers">Back to customers</Link>
      </div>
    );
  return (
    <div className="ac-profile-wrap" onClick={actions}>
      {seeded ? (
        <ProfileCharts>
          <WorkspaceBlocks
            view={patched}
            table={table}
            replacements={regional}
            cards={cards}
            detailSection={detailSection}
            inlineField={editor}
          />
        </ProfileCharts>
      ) : (
        <div className="ac-new-profile">
          <aside>
            <div className="ac-profile-brand">
              <span className={"ac-customer-logo mesh-" + customer?.mesh} />
              <div>
                <h1>{name}</h1>
                <span>{values.Website}</span>
              </div>
            </div>
            <div className="ac-profile-actions">
              {(
                [
                  [MessageSquare, "Message"],
                  [Mail, "Email"],
                  [NotebookPen, "Add Note"],
                  [Network, "Network"],
                  [Star, star ? "Favorited" : "Favorite"],
                ] as const
              ).map(([Icon, label]) => (
                <button
                  key={label}
                  aria-pressed={
                    label === "Favorite" || label === "Favorited"
                      ? star
                      : undefined
                  }
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
            <h3>Details</h3>
            {Object.keys(fields).map((field) => (
              <div key={field} className="ac-profile-pair">
                <span>{field}</span>
                {editor?.label === field ? (
                  editor.input
                ) : (
                  <strong>{values[field] || "—"}</strong>
                )}
                <button aria-label={field + " options"}>
                  <Ellipsis size={14} />
                </button>
              </div>
            ))}
          </aside>
          <section>
            <div role="tablist" className="ac-local-profile-tabs">
              {tabs.map((t) => (
                <button role="tab" aria-selected={active === t} key={t}>
                  {t}
                </button>
              ))}
            </div>
            <div className="ac-profile-content">
              <h2>{active}</h2>
              {sectionLinks(links) || (
                <p>
                  {active === "Overview"
                    ? "No activity yet."
                    : "No " + active.toLowerCase() + " yet."}
                </p>
              )}
              {active === "Billing" && (
                <Link href={"/invoices?customer=" + id}>View invoices</Link>
              )}
              {active === "Contracts" && (
                <Link href={"/contracts?new=1&customer=" + id}>
                  New contract
                </Link>
              )}
              {active === "Tickets" && (
                <Link href={"/helpdesk?new=1&customer=" + id}>New ticket</Link>
              )}
              {active === "Activities" && <button>New note</button>}
              {active === "Tasks" && <button>New task</button>}
            </div>
          </section>
        </div>
      )}
      {menu && (
        <>
          <div
            className="ac-board-menu-cover"
            onPointerDown={() => setMenu(null)}
          />
          <div
            role="menu"
            className="ac-board-menu"
            style={{ left: Math.max(5, menu.x), top: menu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              role="menuitem"
              onClick={() => {
                setDraft(values[menu.field] || "");
                setEdit(menu.field);
                setMenu(null);
              }}
            >
              <Pencil />
              Edit {menu.field.toLowerCase()}
            </button>
            <button
              role="menuitem"
              onClick={() => {
                void navigator.clipboard?.writeText(values[menu.field] || "");
                setMenu(null);
                setNotice("Copied");
              }}
            >
              <Copy />
              Copy {menu.field.toLowerCase()}
            </button>
            {menu.field === "Email" && (
              <button
                role="menuitem"
                onClick={() => {
                  activity.start("Email");
                  setMenu(null);
                }}
              >
                <Mail />
                Send via email
              </button>
            )}
            <button role="menuitem" onClick={() => write(menu.field, "")}>
              <Trash2 />
              Remove
            </button>
          </div>
        </>
      )}
      <RecordActivities activity={activity} context={context} />
      {notice && (
        <div className="ac-crm-notice" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
