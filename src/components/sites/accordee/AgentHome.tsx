"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Ellipsis, LayoutPanelLeft, MessageCircleMore, Plus, RefreshCw, Settings2, SlidersHorizontal, Star, UsersRound } from "lucide-react";
import { AgentMark, defaultAgents, type Agent, type ChatRequest } from "./shared";
import { WorkspaceShell } from "./WorkspaceShell";
import { ChatComposer } from "./ChatComposer";
import { Discovery } from "./Discovery";
import { AgentEditor } from "./AgentEditor";

const storeKey = "accordee-local:agents";
export function readHistory(): string[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem("accordee-local:history") || "[]");
    return Array.isArray(entries) ? entries.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}
export function addHistory(title: string) {
  const next = [title, ...readHistory().filter((item) => item !== title)].slice(0, 60);
  try { localStorage.setItem("accordee-local:history", JSON.stringify(next)); } catch {}
  return next;
}

export function AgentHome() {
  const [agents, setAgents] = useState<Agent[]>(defaultAgents);
  const [agentId, setAgentId] = useState("rune");
  const [customTitles, setHistory] = useState<string[]>([]);
  const [request, setRequest] = useState<ChatRequest | null>(null);
  const [auxiliary, setAuxiliary] = useState<Agent | null>(null);
  const [auxRequest, setAuxRequest] = useState<ChatRequest | null>(null);
  const [editor, setEditor] = useState<"new" | Agent | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ kind: string; left: number; top: number; agent?: Agent } | null>(null);
  const [starred, setStarred] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const moved = useRef<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const agent = agents.find((item) => item.id === agentId) ?? agents[0];
  const dismissEditor = useCallback(() => setEditor(null), []);
  function signal(kind: ChatRequest["kind"], value?: string) { setRequest(previous => ({ key: (previous?.key ?? 0) + 1, kind, title: value })); }
  function openQuick(id?: string) {
    const chosen = agents.find((item) => item.id === id);
    if (chosen && chosen.id !== agent.id) { setAuxiliary(chosen); setAuxRequest(previous => ({ key: (previous?.key ?? 0) + 1, kind: "quick", title: "side" })); }
    else signal("quick");
  }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(storeKey) || "null");
        if (Array.isArray(stored) && stored.length && stored.every((a) => a && typeof a.id === "string" && typeof a.name === "string" && typeof a.color === "string")) setAgents(stored);
        setHistory(readHistory());
      } catch {}
      const params = new URLSearchParams(window.location.search);
      if (params.has("agent")) setAgentId(params.get("agent") || "rune");
      if (params.has("quick")) signal("quick");
      if (params.has("ask")) signal("ask", params.get("ask") ?? "");
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!menu) return;
    function outside(e: PointerEvent) { if (!menuRef.current?.contains(e.target as Node)) setMenu(null); }
    function escape(e: KeyboardEvent) { if (e.key === "Escape") setMenu(null); }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", escape); };
  }, [menu]);
  function saveAgents(next: Agent[]) { setAgents(next); try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch {} }
  function select(id: string) { setAgentId(id); setTitle(null); setMenu(null); setStarred(false); signal("new"); }
  function openMenu(kind: string, el: HTMLElement, selected?: Agent) {
    const rect = el.getBoundingClientRect();
    setMenu({ kind, left: Math.min(window.innerWidth - 204, Math.max(6, rect.left)), top: rect.bottom + 5, agent: selected });
  }
  function activateNew() { setTitle(null); setStarred(false); setMenu(null); signal("new"); }
  const handleTitle = useCallback((value: string | null) => setTitle(value), []);
  const onNewChat = useCallback((value: string) => setHistory(addHistory(value)), []);
  return <div className="accordee"><WorkspaceShell agent={agent} agents={agents} onSelectAgent={select} onQuickChat={openQuick}
    onAskQuestion={(question) => signal("ask", question)} onStartOver={activateNew} onAgentSettings={() => setEditor(agent)} conversationTitle={title}>
    <div className="ac-agent-space"><div className="ac-agent-toolbar">
      {title ? <div className="ac-conversation-title"><MessageCircleMore size={16} />
        {renaming ? <input aria-label="Rename chat" autoFocus defaultValue={title} onKeyDown={(e) => { if (e.key === "Enter") { signal("rename", e.currentTarget.value); setRenaming(false); } if (e.key === "Escape") setRenaming(false); }} onBlur={(e) => { if (e.target.value.trim()) signal("rename", e.target.value); setRenaming(false); }} /> : <button title="Rename chat" onClick={() => setRenaming(true)}>{title}</button>}
        <button title="Chat options" onClick={(e) => openMenu("chat", e.currentTarget)}><Ellipsis size={16} /></button><button aria-label="Add to favorites" aria-pressed={starred} onClick={() => { setStarred(!starred); signal("favorite"); }}><Star size={15} fill={starred ? "currentColor" : "none"} /></button>
      </div> : <div className="ac-agent-tabs" role="tablist" aria-label="Agents">{agents.map((item, index) => <button key={item.id} role="tab" aria-selected={agent.id === item.id}
        draggable onDragStart={() => { moved.current = item.id; }} onDragOver={(e) => e.preventDefault()} onDrop={() => {
          const prev = agents.find((a) => a.id === moved.current);
          if (prev && prev.id !== item.id) { const next = agents.filter((a) => a !== prev); next.splice(index, 0, prev); saveAgents(next); } moved.current = null;
        }} onContextMenu={(e) => { e.preventDefault(); openMenu("agent", e.currentTarget, item); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const next = agents[(index + (e.key === "ArrowRight" ? 1 : -1) + agents.length) % agents.length]; select(next.id); (e.currentTarget.parentElement?.children[agents.indexOf(next)] as HTMLElement)?.focus(); } }}
        onClick={(e) => { if (item.id === agent.id) openMenu("agent", e.currentTarget, item); else select(item.id); }}><AgentMark agent={item} />{item.name}</button>)}
        <i /><button onClick={() => setEditor("new")}><Plus size={14} />Add Agent</button></div>}
      <div className="ac-agent-tools"><button onClick={activateNew}><RefreshCw size={15} />Start from scratch</button>{title && <button aria-label="Switch layout" onClick={(e) => openMenu("layout", e.currentTarget)}><LayoutPanelLeft size={15} /></button>}
        <button onClick={() => setEditor(agent)}><SlidersHorizontal size={15} />Settings</button><i /><button aria-label="More options" onClick={(e) => openMenu("more", e.currentTarget)}><Ellipsis size={16} /></button></div>
    </div><div className="ac-home-scroll"><div className="ac-home-content"><ChatComposer agent={agent} request={request} onNewChat={onNewChat} onConversationChange={handleTitle} /><Discovery customTitles={customTitles} onOpenChat={(value) => signal("history", value)} /></div></div></div>
    {auxiliary && <div hidden><ChatComposer agent={auxiliary} request={auxRequest} onNewChat={onNewChat} /></div>}
    {menu && <div role="menu" className="ac-agent-menu" ref={menuRef} style={{ left: menu.left, top: menu.top }}>
      {menu.kind === "agent" && <><button role="menuitem" onClick={() => select(menu.agent!.id)}><Plus />New chat with {menu.agent?.name}</button><button role="menuitem" onClick={() => { setEditor(menu.agent!); setMenu(null); }}><Settings2 />Agent settings</button></>}
      {["agent", "more"].includes(menu.kind) && <Link role="menuitem" href="/settings/ai-agents"><UsersRound />Manage agents</Link>}
      {menu.kind === "more" && <Link role="menuitem" href="/settings/ai-usage"><BarChart3 />AI usage</Link>}
      {menu.kind === "agent" && menu.agent?.id !== "rune" && <button role="menuitem" onClick={() => { saveAgents(agents.filter((a) => a.id !== menu.agent?.id)); if (agent.id === menu.agent?.id) select("rune"); setMenu(null); }}>Turn off</button>}
      {menu.kind === "layout" && ["Side Drawer", "Full Page", "Pop Up", "Minimize"].map((name) => <button role="menuitem" key={name} onClick={() => { signal("layout", name); setMenu(null); }}>{name}</button>)}
      {menu.kind === "chat" && <><button role="menuitem" onClick={() => { setRenaming(true); setMenu(null); }}>Rename chat</button><button role="menuitem" onClick={activateNew}>New chat</button></>}
    </div>}
    {editor && <AgentEditor existing={editor === "new" ? undefined : editor} onClose={dismissEditor} onSave={(item) => { saveAgents(agents.some((a) => a.id === item.id) ? agents.map((a) => a.id === item.id ? item : a) : [...agents, item]); select(item.id); dismissEditor(); }} />}
  </WorkspaceShell></div>;
}
