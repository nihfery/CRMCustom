"use client";

import Link from "next/link";
import { appName } from "@/lib/branding";
import {
  ArrowUpRight, BookOpen, Check, Code, FileText, Globe, Info,
  LayoutGrid, LibraryBig, Link as LinkIcon, Mail, Maximize2, MoreHorizontal, PanelRight, Presentation,
  Settings2, Sparkles, SquareActivity, Star, TrendingUp, Users, Workflow, X,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { AgentMark, defaultAgents } from "./shared";
import { DiscoveryConnect, type ConnectionStep } from "./DiscoveryConnect";
import { AppLogo, appPreferencesKey, useLocalRecord, type AppPreferences, type AppRecord } from "./DiscoveryShared";
import { fromAppTemplate, nextWorkflowId, syncWorkflowList, type AppWorkflow, type Workflow as WorkflowDraft } from "./workflow-model";
import "./discovery-details.css";

const tabIcons = { Overview: FileText, Automation: Workflow, Configuration: Settings2, Resources: LibraryBig };
type Tab = keyof typeof tabIcons;
const featureIcons = [Presentation, TrendingUp, Sparkles, Code];
const triggers = ["Contract is signed", "Every Monday at 9:00", "Invoice becomes overdue", "Contract enters renewal window"];

export function AppDetails({ app, onClose, onOpenChat, initialConnect = false }: {
  app: AppRecord; onClose: () => void; onOpenChat: (title: string) => void; initialConnect?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [menu, setMenu] = useState<"layout" | "more" | null>(null);
  const [full, setFull] = useState(false);
  const [about, setAbout] = useState(false);
  const [width, setWidth] = useState(612);
  const [wizard, setWizard] = useState<ConnectionStep | null>(initialConnect ? 1 : null);
  const [feedback, setFeedback] = useState("");
  const [store, save] = useLocalRecord<AppPreferences>(appPreferencesKey);
  const [workflowTemplates, addTemplate] = useLocalRecord<AppWorkflow>("accordee.workflow.templates");
  const [workflowDrafts] = useLocalRecord<WorkflowDraft>("accordee.workflow.edits");
  const workflowId = nextWorkflowId(workflowTemplates,workflowDrafts);
  const preferences = store[app.id] ?? {};
  const connected = preferences.connected ?? app.connected;
  const favorite = preferences.favorite ?? false;
  const outer = useRef<HTMLElement>(null);
  const menuAnchor = useRef<HTMLDivElement>(null);
  const panelHost = typeof document === "undefined" ? null : document.querySelector(".ac-workspace-main, main");
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    outer.current?.focus({ preventScroll: true });
    return () => { returnFocus.current?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || wizard !== null || event.defaultPrevented) return;
      if (menu) setMenu(null); else onClose();
    };
    const outside = (event: globalThis.PointerEvent) => {
      if (menuAnchor.current && !menuAnchor.current.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", handleKey); document.removeEventListener("pointerdown", outside); };
  }, [menu, onClose, wizard]);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 1800);
    return () => clearTimeout(timer);
  }, [feedback]);

  const ask = () => { onClose(); onOpenChat(`Ask about ${app.name}`); };
  const toggleFavorite = () => save(app.id, { ...preferences, favorite: !favorite });
  function connect() {
    if (!connected) { setWizard(1); return; }
    save(app.id, { ...preferences, connected: false });
    setFeedback(`${app.name} disconnected`);
  }
  function resize(event: PointerEvent<HTMLDivElement>) {
    if (full || !panelHost) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const rightEdge = panelHost.getBoundingClientRect().right;
    const move = (e: globalThis.PointerEvent) => setWidth(Math.min(panelHost.clientWidth, Math.max(340, rightEdge - e.clientX)));
    const end = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("lostpointercapture", end); };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", end);
  }
  function makeWorkflow(index: number) {
    const [name, description] = app.features[index];
    const draft = { title: `${name} with ${app.name}`, description, trigger: triggers[index % triggers.length], app: app.name, connected };
    addTemplate(workflowId, draft);
    syncWorkflowList(workflowId, fromAppTemplate(draft));
  }
  const connectButton = <button type="button" className={`ac-detail-connect ${connected ? "on" : ""}`} aria-pressed={connected} title={connected ? "Disconnect" : `Connect ${app.name}`} onClick={connect}>{connected && <Check size={13} />}<span>{connected ? "Connected" : "Connect"}</span></button>;
  const favoriteButton = <button className="ac-detail-favorite" aria-pressed={favorite} title={favorite ? "Remove from favorites" : "Add to favorites"} onClick={toggleFavorite}><Star size={16} fill={favorite ? "currentColor" : "none"} /><span>{favorite ? "Favorited" : "Favorite"}</span></button>;
  const detailsText = <div className="ac-detail-section"><h3>Details</h3>{app.details.map((line) => <p key={line}>{line}</p>)}</div>;
  const tags = <div className="ac-detail-tags">{app.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>;
  const resources = [
    { name: "Website", text: `Learn about ${app.id === "stripe" ? "Stripe" : app.name}`, url: app.site, icon: Globe },
    { name: "Documentation", text: "Setup guide and how each function works", url: app.docs, icon: BookOpen },
    { name: "API reference", text: "Endpoints, scopes and webhooks", url: `${app.docs}/api`, icon: Code },
    { name: "Status", text: "Check for outages and incidents", url: app.statusUrl, icon: SquareActivity },
    { name: "Contact support", text: app.support, url: `mailto:${app.support}`, icon: Mail },
    { name: "Community", text: "Ask other teams how they use it", url: "https://help.accordee.app/community", icon: Users },
  ];
  const chosenAgents = (preferences.agents ?? ["rune"]).map((id) => defaultAgents.find((a) => a.id === id)?.name).filter(Boolean).join(", ");
  const configSteps = [
    { title: `Connect ${app.name}`, body: `Sign in at ${new URL(app.site).hostname} and approve the access ${appName} asks for. You can disconnect at any time.`, action: connectButton },
    { title: "Review what it can access", body: "Once connected, agents can use these functions:", action: <button onClick={() => setWizard(connected ? 2 : 1)}>Review access</button> },
    { title: "Choose which agents can use it", body: connected ? `${chosenAgents || "No agents"} can use it.` : "Choose the agents that can use this app.", action: <button onClick={() => setWizard(connected ? 3 : 1)}>Choose agents</button> },
    { title: "Try it in a chat", body: `Ask Rune a question that needs ${app.name}, or ask about the app itself.`, action: <button onClick={ask}><AgentMark />Ask AI</button> },
    { title: "Automate it", body: "Pick a ready-made workflow and adjust it to your process.", action: <button onClick={() => setTab("Automation")}>See templates</button> },
  ];

  if (!panelHost) return null;
  return createPortal(
    <aside ref={outer} tabIndex={-1} aria-label={`${app.name} details`} className={`ac-detail${full ? " full" : ""}`} style={{ width: full ? "100%" : width }}>
      {!full && <div className="ac-detail-resize" title="Drag to resize · double-click to reset" onPointerDown={resize} onDoubleClick={() => setWidth(612)} />}
      <header className="ac-detail-toolbar">
        <span className="ac-detail-crumb"><Link href="/apps">Applications</Link><span>/</span></span><strong>{app.name}</strong>
        {!full && favoriteButton}
        <button onClick={ask} title={`Ask AI about ${app.name}`}><AgentMark /><span>Ask AI</span></button>
        <div className="ac-detail-menubar" ref={menuAnchor}>
          <button className="ac-detail-layout-trigger ac-detail-icon" aria-label="Change layout" aria-expanded={menu === "layout"} onClick={() => setMenu(menu === "layout" ? null : "layout")}>{full ? <Maximize2 size={16} /> : <PanelRight size={16} />}</button>
          <button className="ac-detail-icon" aria-label="More options" aria-expanded={menu === "more"} onClick={() => setMenu(menu === "more" ? null : "more")}><MoreHorizontal size={16} /></button>
          {menu && <div className="ac-detail-menu" role="menu">
            {menu === "layout" ? <><small>Layout</small>{["Drawer", "Full screen"].map((label, i) => <button role="menuitem" key={label} onClick={() => { setFull(i === 1); setMenu(null); }}>{i ? <Maximize2 size={15} /> : <PanelRight size={15} />}{label}{full === (i === 1) && <Check size={14} />}</button>)}</> : <>
              <a role="menuitem" href={app.docs} target="_blank" rel="noreferrer"><BookOpen size={15} />Learn More</a>
              <button role="menuitem" onClick={async () => { setMenu(null); try { await navigator.clipboard.writeText(`${location.origin}/apps?app=${app.id}`); setFeedback("Link copied"); } catch { setFeedback(`/apps?app=${app.id}`); } }}><LinkIcon size={15} />Copy Link to App</button>
            </>}
          </div>}
        </div>
        <button className="ac-detail-icon" aria-label="Close" onClick={onClose}><X size={15} /></button>
      </header>
      <div className="ac-detail-body">
        <div className="ac-detail-intro">
          <div className="ac-detail-summary"><AppLogo app={app} large /><div className="ac-detail-name"><h2>{app.heading}</h2><a href={`https://${app.website}`} target="_blank" rel="noreferrer"><LinkIcon size={15} />{app.website}</a></div>{connectButton}</div>
          {full && <div className="ac-detail-full-actions">{connectButton}<a href={app.docs} target="_blank" rel="noreferrer"><BookOpen size={15} />Learn More</a>{favoriteButton}</div>}
          {!full && tags}
          {full && <><div className="ac-detail-minitabs"><button data-active={!about} onClick={() => setAbout(false)}><Info size={15} />Details</button><button data-active={about} onClick={() => setAbout(true)}><FileText size={15} />About</button></div>
            {about ? detailsText : <dl className="ac-detail-facts"><dt><LayoutGrid size={15} />Category</dt><dd>{app.category}</dd><dt><Check size={15} />Status</dt><dd>{connected ? "Connected" : "Available"}</dd><dt><Globe size={15} />Website</dt><dd><a href={app.site} target="_blank" rel="noreferrer">{app.website}</a></dd><dt><BookOpen size={15} />Docs</dt><dd><a href={app.docs} target="_blank" rel="noreferrer">{app.docs.replace("https://", "")}</a></dd><dt>Tags</dt><dd>{tags}</dd></dl>}</>}
        </div>
        <div className="ac-detail-pages">
          <div className="ac-detail-tabs" role="tablist" aria-label="App details">
            {(Object.keys(tabIcons) as Tab[]).map((key) => { const Icon = tabIcons[key]; return <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}><Icon size={15} />{key}</button>; })}
          </div>
          <div role="tabpanel" aria-label={tab}>
            {tab === "Overview" && <>{!full && detailsText}<div className="ac-detail-section"><h3>Features</h3>
              <div className="ac-detail-feature-list">{app.features.map(([name, description], i) => { const Icon = featureIcons[i % 4]; return <div className="ac-detail-feature" key={name}><Icon size={20} className={`tone-${i % 4}`} /><div><strong>{name}</strong><p>{description}</p></div></div>; })}</div>
            </div></>}
            {tab === "Automation" && <div className="ac-detail-section"><h3>Workflow templates</h3><p>Start from a ready-made workflow that runs with {app.name}. You can change every step before turning it on.</p>
              <div className="ac-detail-feature-list">{app.features.map(([name, description], index) => <div key={name} className="ac-detail-feature workflow"><div><strong>{name}</strong><p>{description}</p><small>{triggers[index % 4]} <b>→</b> {app.name} <b>→</b> Notify team</small></div><Link href={"/workflows/" + workflowId} onClick={() => makeWorkflow(index)}>Use</Link></div>)}</div>
            </div>}
            {tab === "Configuration" && <div className="ac-detail-section"><h3>Set up {app.name}</h3><p>{connected && "Connected. "}Five steps, about two minutes.</p><ol className="ac-detail-steps">{configSteps.map((step, i) => <li key={step.title}><i data-done={i < 3 && connected}>{i < 3 && connected ? <Check size={14} /> : i + 1}</i><div><strong>{step.title}</strong><p>{step.body}</p>
              {i === 1 && <span className="ac-detail-permissions">{app.features.map(([name]) => <small key={name}>{name}</small>)}</span>}{step.action}</div></li>)}</ol></div>}
            {tab === "Resources" && <div className="ac-detail-section"><h3>Resources</h3><div className="ac-detail-feature-list">{resources.map(({ name, text, url, icon: Icon }) => <a className="ac-detail-feature" href={url} target={url.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer" key={name}><Icon size={18} /><div><strong>{name}</strong><p>{text}</p></div><ArrowUpRight size={15} /></a>)}</div></div>}
          </div>
        </div>
      </div>
      {feedback && <span className="ac-detail-feedback" role="status">{feedback}</span>}
      {wizard && <DiscoveryConnect app={app} preferences={preferences} initialStep={wizard} onClose={() => setWizard(null)} onSave={(value) => save(app.id, value)} />}
    </aside>,
    panelHost,
  );
}
