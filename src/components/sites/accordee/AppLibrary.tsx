"use client";

import { ArrowDownCircle, ArrowDownUp, Check, ChevronLeft, Columns3, Filter, LayoutGrid, Link as LinkIcon, Rows3, Search, Settings2, Table2, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AgentMark } from "./shared";
import { AppDetails } from "./DiscoveryDetails";
import { AppLogo, applications, appPreferencesKey, useLocalRecord, type AppPreferences, type AppRecord } from "./DiscoveryShared";
import "./discovery.css";
import "./discovery-library.css";

const categories = ["All", "Collaboration", "Development", "CRM", "Emails", "Finance", "Communication", "Others"];
const sortFields = ["Default", "App", "Category", "Status"] as const;
type SortField = typeof sortFields[number];
type View = { layout?: "Cards" | "Table"; connectedOnly?: boolean; sort?: SortField; descending?: boolean };
type EditPanel = "View" | "Layout" | "Filter" | "Sort";
function subscribeToUrl(notify: () => void) {
  window.addEventListener("popstate", notify);
  return () => window.removeEventListener("popstate", notify);
}
function csv(apps: AppRecord[], connected: (app: AppRecord) => boolean) {
  const rows = [["App", "Category", "What it does", "Tags", "Status"], ...apps.map((app) => [app.name, app.category, app.purpose, app.tags.join(", "), connected(app) ? "Connected" : "Not connected"])];
  const text = rows.map((row) => row.map((field) => '"' + field.replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "accordee-apps.csv"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function AppLibrary({ onOpenChat }: { onOpenChat: (title: string) => void }) {
  const queryString = useSyncExternalStore(subscribeToUrl, () => window.location.search, () => "");
  const linkedApp = new URLSearchParams(queryString).get("app");
  const [activeId, setActiveId] = useState<string | null | undefined>(undefined);
  const [startConnect, setStartConnect] = useState(false);
  const [preferences, saveApp] = useLocalRecord<AppPreferences>(appPreferencesKey);
  const [settings, saveView] = useLocalRecord<View>("accordee.library.view");
  const view = settings.default ?? {};
  const layout = view.layout ?? "Cards";
  const onlyConnected = view.connectedOnly ?? false;
  const sort = view.sort ?? "Default";
  const [edit, setEdit] = useState<EditPanel | null>(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const active = applications.find((app) => app.id === (activeId === undefined ? linkedApp : activeId));
  const isConnected = (app: AppRecord) => preferences[app.id]?.connected ?? app.connected;
  const connectedCount = applications.filter(isConnected).length;
  const setView = (patch: View) => saveView("default", { ...view, ...patch });
  const openApp = (app: AppRecord, connect = false) => { setStartConnect(connect); setActiveId(app.id); };
  const closeApp = () => { setActiveId(null); setStartConnect(false); if (linkedApp) window.history.replaceState(window.history.state, "", "/apps"); };
  const connections = (app: AppRecord) => {
    if (isConnected(app)) saveApp(app.id, { ...preferences[app.id], connected: false });
    else openApp(app, true);
  };
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !active) setEdit(null); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [active]);
  const search = query.trim().toLowerCase();
  const matches = applications.filter((app) => (!onlyConnected || isConnected(app)) && (category === "All" || app.category === category)
    && [app.name, app.category, app.purpose, app.description, ...app.tags].some((text) => text.toLowerCase().includes(search)));
  if (sort !== "Default") {
    const value = (a: AppRecord) => sort === "Category" ? a.category : sort === "Status" ? (isConnected(a) ? "Connected" : "Not connected") : a.name;
    matches.sort((a, b) => value(a).localeCompare(value(b)) * (view.descending ? -1 : 1));
  } else if (layout === "Table") { matches.sort((a, b) => a.order - b.order); }
  const recommended = category === "All" && !onlyConnected && !query && sort === "Default";
  const groups = recommended ? ["Recommended", ...categories.slice(1)] : categories.slice(1);
  const button = (app: AppRecord) => <button className={`ac-lib-connect ${isConnected(app) ? "on" : ""}`} title={isConnected(app) ? "Disconnect" : "Connect"} aria-pressed={isConnected(app)} onClick={(e) => { e.stopPropagation(); connections(app); }}>{isConnected(app) ? <><Check size={13} /><span>Connected</span></> : "Connect"}</button>;
  const options = edit === "Layout" ? ["Cards", "Table"] : edit === "Sort" ? sortFields : ["All apps", "Connected"];

  return (
    <div className="ac-collection">
      <div className="ac-lib-toolbar">
        <div className="ac-lib-tabs" role="tablist" aria-label="Apps">
          <button role="tab" aria-selected={!onlyConnected} onClick={() => setView({ connectedOnly: false })}>All apps <small>{applications.length}</small></button>
          <button role="tab" aria-selected={onlyConnected} onClick={() => setView({ connectedOnly: true })}>Connected <small>{connectedCount}</small></button>
        </div>
        <div className="ac-lib-tools">
          <div className="ac-lib-layout" role="tablist" aria-label="Layout">{(["Cards", "Table"] as const).map((item) => <button role="tab" aria-label={item} title={item} aria-selected={layout === item} key={item} onClick={() => setView({ layout: item })}>{item === "Cards" ? <LayoutGrid size={15} /> : <Table2 size={15} />}</button>)}</div>
          <button className="ac-lib-edit" aria-label="Edit view" onClick={() => setEdit(edit ? null : "View")}><Settings2 size={15} /><span>Edit View</span></button>
          <label className="ac-lib-search"><Search size={15} /><input type="search" aria-label="Search apps" placeholder="Search apps" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        </div>
      </div>
      <div className="ac-library-scroll">
        <div className="ac-lib-filters"><div role="tablist" aria-label="Categories">{categories.map((cat) => <button role="tab" aria-selected={category === cat} key={cat} onClick={() => setCategory(cat)}>{cat}</button>)}</div></div>
        {!matches.length ? <div className="ac-lib-empty"><Search size={24} /><h2>No apps match</h2><p>Try another name or what you want it to do, like “payments” or “calendar”.</p><button onClick={() => { setQuery(""); setCategory("All"); setView({ connectedOnly: false }); }}>Clear search</button></div> : layout === "Cards" ? (
          <div className="ac-lib-groups">{groups.map((group) => {
            const groupApps = matches.filter((app) => (recommended ? app.section : app.category) === group);
            return groupApps.length > 0 && <section key={group}><h2>{group}</h2><div className="ac-lib-grid">
              {groupApps.map((app) => <div className="ac-lib-card" key={app.id}>
                <button className="ac-lib-open" aria-label={app.name} onClick={() => openApp(app)} />
                <div className="ac-discovery-app-head"><AppLogo app={app} /><span className="ac-lib-title">{app.name}</span>{app.badge && <span className="ac-discovery-badge">{app.badge}</span>}{button(app)}</div>
                <div><p>{app.purpose}</p><span className="ac-discovery-desc">{app.description}</span></div>
              </div>)}
            </div></section>;
          })}</div>
        ) : (
          <div className="ac-lib-table-wrap"><table className="ac-lib-table"><thead><tr><th aria-label="Row number">#</th>{["App", "Category", "What it does", "Tags", "Agents", "Status"].map((text) => <th key={text}>{text}</th>)}</tr></thead>
            <tbody>{matches.map((app, index) => <tr key={app.id} onClick={() => openApp(app)}><td>{index + 1}</td><td><button onClick={(e) => { e.stopPropagation(); openApp(app); }} className="ac-lib-table-name"><AppLogo app={app} />{app.name}{app.badge && <span className="ac-discovery-badge">{app.badge}</span>}</button></td><td>{app.category}</td><td>{app.purpose}</td><td><span className="ac-lib-table-tags">{app.tags.slice(0, 3).map((tag) => <small key={tag}>{tag}</small>)}{app.tags.length > 3 && <small>+{app.tags.length - 3}</small>}</span></td><td><span className="ac-lib-table-name"><AgentMark />{(preferences[app.id]?.agents ?? ["rune"]).join(", ").replace(/\b\w/g, (c) => c.toUpperCase())}</span></td><td>{button(app)}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
      {edit && <aside className="ac-lib-editor" aria-label="Edit View"><header>{edit !== "View" && <button aria-label="Back" onClick={() => setEdit("View")}><ChevronLeft size={16} />Back</button>}<strong>{edit === "View" ? "Manage View:" : `Edit ${edit}:`}</strong><button aria-label="Close" onClick={() => setEdit(null)}><X size={15} /></button></header>
        {edit === "View" ? <div>
          <div className="ac-lib-options"><button onClick={() => setEdit("Layout")}><Rows3 size={15} />Layout<span>{layout}</span></button><button onClick={async () => { try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch { setCopied(false); } }}><LinkIcon size={15} />{copied ? "Link copied" : "Copy Link"}</button></div>
          <div className="ac-lib-options"><button onClick={() => setEdit("Filter")}><Filter size={15} />Filter<span>{onlyConnected ? "Connected" : "All apps"}</span></button><button onClick={() => setEdit("Sort")}><ArrowDownUp size={15} />Sort<span>{sort === "Default" ? "None" : sort}</span></button></div>
          <div className="ac-lib-options"><button onClick={() => csv(matches, isConnected)}><ArrowDownCircle size={15} />Export Table</button></div>
        </div> : <div><div className="ac-lib-options">{options.map((option) => {
          const selected = edit === "Layout" ? layout === option : edit === "Sort" ? sort === option : onlyConnected === (option === "Connected");
          return <button aria-pressed={selected} key={option} onClick={() => edit === "Layout" ? setView({ layout: option as "Cards" | "Table" }) : edit === "Sort" ? setView({ sort: option as SortField }) : setView({ connectedOnly: option === "Connected" })}>{edit === "Layout" && <Columns3 size={15} />}{option}{edit === "Filter" && <small>{option === "Connected" ? connectedCount : applications.length} apps</small>}{selected && <span><Check size={16} /></span>}</button>;
        })}</div>{edit === "Sort" && <label className="ac-lib-descending"><input disabled={sort === "Default"} type="checkbox" checked={!!view.descending} onChange={(e) => setView({ descending: e.target.checked })} />Descending</label>}</div>}
      </aside>}
      {active && <AppDetails key={active.id} app={active} initialConnect={startConnect} onClose={closeApp} onOpenChat={onOpenChat} />}
    </div>
  );
}
