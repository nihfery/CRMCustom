"use client";

import Link from "next/link";
import { Maximize2, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { AgentMark } from "./shared";
import { AppDetails } from "./DiscoveryDetails";
import { AppLogo, applications, memory, type AppRecord } from "./DiscoveryShared";
import "./discovery.css";

const suggestions = ["stripe", "slack", "gcal", "notion", "excel"].map((id) => applications.find((app) => app.id === id)!);

function CollectionLink({ href, search = false }: { href: string; search?: boolean }) {
  const Icon = search ? Search : Maximize2;
  const text = search ? "Search" : "Expand";
  return (
    <Link className={`ac-discovery-action${search ? " search" : ""}`} href={href} aria-label={text}>
      <Icon aria-hidden="true" size={16} /><span>{text}</span>
    </Link>
  );
}

export function Discovery({ customTitles, onOpenChat }: { customTitles: string[]; onOpenChat: (title: string) => void }) {
  const [activeApp, setActiveApp] = useState<AppRecord | null>(null);
  const [refresh, setRefresh] = useState(0);
  const recent = [...new Set([...customTitles, ...memory.map((chat) => chat.title)])].slice(0, 5);

  return (
    <div className="ac-discovery">
      <section aria-labelledby="ac-previous-chats">
        <div className="ac-discovery-heading">
          <h2 id="ac-previous-chats">Previous chats</h2>
          <button className="ac-discovery-action" aria-label="Refresh" onClick={() => setRefresh((value) => value + 1)}>
            <RefreshCw size={16} aria-hidden="true" key={refresh} className={refresh ? "ac-discovery-refresh" : undefined} />
            <span>Refresh</span>
          </button>
          <i className="ac-discovery-divider" />
          <CollectionLink href="/memory" />
        </div>
        <div className="ac-discovery-grid">
          {recent.map((title, index) => {
            const agents = memory.find((chat) => chat.title === title)?.agents ?? ["rune"];
            return (
              <button className={`ac-discovery-card ac-history-card slot-${index + 1}`} key={title} onClick={() => onOpenChat(title)}>
                <span className="ac-discovery-marks">{agents.map((agent) => <AgentMark key={agent} agent={agent} />)}</span>
                <span className="ac-discovery-chat-title">{title}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="ac-suggested-apps">
        <div className="ac-discovery-heading">
          <h2 id="ac-suggested-apps">Suggested applications</h2>
          <CollectionLink href="/apps" search />
          <i className="ac-discovery-divider" />
          <CollectionLink href="/apps" />
        </div>
        <div className="ac-discovery-grid">
          {suggestions.map((app, index) => (
            <button className={`ac-discovery-card ac-app-card slot-${index + 1}`} key={app.id} onClick={() => setActiveApp(app)}>
              <span className="ac-discovery-app-head">
                <AppLogo app={app} /><span className="ac-discovery-app-title">{app.name}</span>
                {app.badge && <span className="ac-discovery-badge">{app.badge}</span>}
              </span>
              <span className="ac-discovery-desc">{app.description}</span>
            </button>
          ))}
        </div>
      </section>
      {activeApp && <AppDetails key={activeApp.id} app={activeApp} onClose={() => setActiveApp(null)} onOpenChat={onOpenChat} />}
    </div>
  );
}
