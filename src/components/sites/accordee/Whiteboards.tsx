"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Grid2X2, LayoutTemplate, Plus, Search, Table2 } from "lucide-react";
import { useState } from "react";
import { useLocalRecord } from "./DiscoveryShared";
import { BoardAvatar, BoardPicture, sampleBoards, withTemplate, type Board, type BoardTemplate } from "./whiteboard-model";
import { WhiteboardEditor } from "./WhiteboardEditor";
import { WhiteboardTemplates } from "./WhiteboardTemplates";
import "./whiteboards.css";

function recordEdit(board: Board): Board {
  return { ...board, timestamp: Date.now(), date: "Just now" };
}

export function Whiteboards({ id }: { id?: string }) {
  const router = useRouter();
  const [saved, put] = useLocalRecord<Board | null>("accordee.whiteboards.v1");
  const [views, saveView] = useLocalRecord<string>("accordee.whiteboards.view");
  const [query, setQuery] = useState("");
  const [templates, setTemplates] = useState(false);
  const [sort, setSort] = useState("");
  const [desc, setDesc] = useState(false);
  const [calc, setCalc] = useState("");
  const [calculated, setCalculated] = useState<Record<string, string>>({});
  const table = views.current === "table";
  const all = [...new Map([...sampleBoards.map((board) => [board.id, board] as const), ...Object.entries(saved)]).values()].filter((board): board is Board => board !== null).sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
  const active = id ? all.find((board) => board.id === id) : null;
  const save = (board: Board) => put(board.id, recordEdit(board));
  function create(template?: BoardTemplate, company?: string, duplicate?: Board) {
    const max = Math.max(1016, ...Object.keys(saved).map((id) => Number(id.replace("WB-", "")) || 0));
    const nextId = `WB-${max + 1}`;
    const next: Board = duplicate ? { ...duplicate, id: nextId, name: `${duplicate.name} (copy)`, starred: false } : { id: nextId, name: "Untitled board", company: "No customer", mesh: "", owner: "Jane Moore", avatar: "a03", date: "Just now", nodes: [], lines: [], preview: "", viewBox: "0 0 640 360" };
    save(template ? withTemplate(next, template, company) : next);
    setTemplates(false);
    router.push(`/whiteboards/${nextId}`);
  }
  if (id) {
    if (!active) return <div className="ac-wb-empty"><p>Board not found</p><Link href="/whiteboards">Whiteboards</Link></div>;
    return <WhiteboardEditor key={active.id} board={active} onSave={save} onDuplicate={() => create(undefined, undefined, active)} onDelete={() => { put(active.id, null); router.push("/whiteboards"); }} />;
  }
  const shown = all.filter((item) => `${item.name} ${item.company} ${item.owner}`.toLowerCase().includes(query.trim().toLowerCase()));
  const field = (b: Board, name: string) => name === "Board" ? b.name : name === "Customer" ? b.company : name === "Items" ? b.nodes.length : name === "Owner" ? b.owner : b.timestamp ?? -all.indexOf(b);
  if (sort) shown.sort((a, b) => { const x = field(a, sort), y = field(b, sort); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (desc ? -1 : 1); });
  const columns = ["Board", "Customer", "Items", "Last updated", "Owner"];
  return <div className="ac-whiteboards"><div className="ac-wb-listbar"><div className="ac-wb-layout">
    <button aria-label="Cards view" aria-pressed={!table} onClick={() => saveView("current", "cards")}><Grid2X2 size={15} /></button><button aria-label="Table view" aria-pressed={table} onClick={() => saveView("current", "table")}><Table2 size={15} /></button></div>
    <label className="ac-wb-search"><Search size={15} /><input type="search" aria-label="Search boards" placeholder="Search boards" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
    <button className="ac-wb-button" onClick={() => setTemplates(true)}><LayoutTemplate size={15} /><span>Templates</span></button>
    <button className="ac-wb-primary" onClick={() => create()}><Plus size={15} /><span>New board</span></button></div>
    <div className="ac-wb-scroll">{!shown.length ? <div className="ac-wb-empty"><p>No boards match</p><button onClick={() => setQuery("")}>Clear search</button></div> : !table ? <ul className="ac-wb-grid">{shown.map((item) => <li key={item.id}><Link href={`/whiteboards/${item.id}`} className="ac-wb-card">
      <div className="ac-wb-preview"><BoardPicture board={item} /></div><div className="ac-wb-card-foot"><strong>{item.name}</strong><div><BoardAvatar file={item.mesh} square /><span>{item.company}</span><i>·</i><small>{item.date}</small><BoardAvatar file={item.avatar} /></div></div>
    </Link></li>)}</ul> : <table className="ac-wb-table"><thead><tr><th>#</th>{columns.map((col) => <th key={col}><button onClick={() => { setDesc(sort === col ? !desc : false); setSort(col); }}>{col} {sort === col ? desc ? "↓" : "↑" : ""}</button></th>)}</tr></thead><tbody>{shown.map((board, i) => <tr key={board.id}><td>{i + 1}</td><td><Link href={`/whiteboards/${board.id}`}>{board.name}</Link></td><td><BoardAvatar file={board.mesh} square />{board.company}</td><td>{board.nodes.length}</td><td>{board.date}</td><td><BoardAvatar file={board.avatar} />{board.owner}</td></tr>)}</tbody><tfoot><tr><td />{columns.map((col) => <td key={col}><button onClick={() => setCalc(calc === col ? "" : col)}>{calculated[col] ? `${calculated[col]} ${calculated[col] === "Count" ? shown.length : new Set(shown.map((b) => field(b, col))).size}` : "Calculate"}</button>{calc === col && <div>{["Count", "Unique", "Clear"].map((label) => <button key={label} onClick={() => { setCalculated({ ...calculated, [col]: label === "Clear" ? "" : label }); setCalc(""); }}>{label}</button>)}</div>}</td>)}</tr></tfoot></table>}</div>
    {templates && <WhiteboardTemplates onClose={() => setTemplates(false)} onSelect={create} />}
  </div>;
}
