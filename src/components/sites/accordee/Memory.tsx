"use client";

import { MessageSquare, Search, Star } from "lucide-react";
import { useState } from "react";
import { AgentMark, defaultAgents } from "./shared";
import { memory, useLocalRecord, type MemoryRecord } from "./DiscoveryShared";
import "./discovery-library.css";

export function Memory({ customTitles, onOpenChat }: { customTitles: string[]; onOpenChat: (title: string) => void }) {
  const [agent, setAgent] = useState("all");
  const [query, setQuery] = useState("");
  const [favorites, save] = useLocalRecord<boolean>("accordee.memory.favorites");
  const newRecords: MemoryRecord[] = [...new Set(customTitles)].filter((title) => !memory.some((chat) => chat.title === title)).map((title) => ({
    title, preview: title, agents: ["rune"], count: 1, group: "Today", date: "Today",
  }));
  const chats = [...newRecords, ...memory];
  const filtered = chats.filter((chat) => (agent === "all" || chat.agents.includes(agent))
    && `${chat.title} ${chat.preview}`.toLowerCase().includes(query.trim().toLowerCase()));
  const groups = Array.from(new Set(filtered.map((chat) => chat.group)));

  return (
    <div className="ac-collection">
      <div className="ac-lib-toolbar ac-memory-toolbar">
        <div className="ac-lib-tabs" role="tablist" aria-label="Filter by agent">
          <button role="tab" aria-selected={agent === "all"} onClick={() => setAgent("all")}>All <small>{chats.length}</small></button>
          {defaultAgents.map((item) => <button role="tab" aria-selected={agent === item.id} key={item.id} onClick={() => setAgent(item.id)}><AgentMark agent={item} />{item.name}<small>{chats.filter((chat) => chat.agents.includes(item.id)).length}</small></button>)}
        </div>
        <label className="ac-lib-search"><Search size={16} /><input type="search" placeholder="Search conversations" aria-label="Search conversations" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      <div className="ac-library-scroll">
        <div className="ac-memory-groups">
          {(agent !== "all" || query.trim()) && <p className="ac-result-count">{filtered.length} {filtered.length === 1 ? "conversation" : "conversations"}</p>}
          {groups.map((group) => {
            const items = filtered.filter((chat) => chat.group === group);
            return <section key={group} aria-label={group}><h2>{group}<span>{items.length}</span></h2><ul>
              {items.map((chat) => <li key={chat.title}>
                <button className="ac-memory-row" onClick={() => onOpenChat(chat.title)}>
                  <span className="ac-memory-marks">{chat.agents.map((id) => <AgentMark key={id} agent={id} />)}</span>
                  <span className="ac-memory-copy"><strong>{chat.title}</strong><small>{chat.preview}</small></span>
                  <span className="ac-memory-count"><MessageSquare size={14} />{chat.count}</span>
                  <span className="ac-memory-date">{chat.date}</span>
                </button>
                <button className="ac-memory-star" aria-label={favorites[chat.title] ? "Remove from favorites" : "Add to favorites"} aria-pressed={Boolean(favorites[chat.title])} onClick={() => save(chat.title, !favorites[chat.title])}><Star size={16} fill={favorites[chat.title] ? "currentColor" : "none"} /></button>
              </li>)}
            </ul></section>;
          })}
          {!filtered.length && <div className="ac-lib-empty"><Search size={24} /><h2>Nothing matches</h2><p>Try another word, or show every agent&apos;s conversations.</p><button onClick={() => { setQuery(""); setAgent("all"); }}>Show all</button></div>}
        </div>
      </div>
    </div>
  );
}
