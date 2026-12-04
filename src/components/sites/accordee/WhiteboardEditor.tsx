"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  AlignCenter, AlignLeft, ArrowRight, Check, ChevronDown, Copy, CreditCard, Ellipsis, Eraser,
  ExternalLink, FilePenLine, Frame, Hand, ImagePlus, LayoutTemplate, ListChecks, Maximize2, Menu,
  MousePointer2, Pencil, Presentation, Redo2, Square, Star, StickyNote, Trash2,
  Type, Undo2, UserCircle, UserRoundPlus, Users, X,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  BoardAvatar, BoardPicture, boardColors, boardLines, boardRecords, boardTemplates, bounds, companies,
  lineBetween, sampleBoards, withTemplate, type Board, type BoardObject, type BoardTemplate, type Point,
} from "./whiteboard-model";
import { WhiteboardTemplates } from "./WhiteboardTemplates";

const tools = [
  { name: "Select", shortcut: "V", icon: MousePointer2 }, { name: "Hand", shortcut: "H", icon: Hand },
  { name: "Sticky note", shortcut: "N", icon: StickyNote }, { name: "Text", shortcut: "T", icon: Type },
  { name: "Shape", shortcut: "R", icon: Square }, { name: "Connector", shortcut: "A", icon: ArrowRight },
  { name: "Draw", shortcut: "D", icon: Pencil }, { name: "Eraser", shortcut: "E", icon: Eraser },
  { name: "Section", shortcut: "F", icon: Frame }, { name: "Image", shortcut: "", icon: ImagePlus },
  { name: "Add a record", shortcut: "C", icon: CreditCard },
] as const;
type Tool = typeof tools[number]["name"];
type MenuName = "menu" | "shapes" | "zoom" | "record" | "customer" | "share" | "color" | "shortcuts" | "export" | "delete";
type Viewport = Point & { k: number };
type Gesture = { type: "pan" | "move" | "size" | "draw"; at: Point; view: Viewport; ids: string[]; origin: BoardObject[]; points: Point[] };
const people = [["Jane Moore","a03"],["Veronica Han","a08"],["John Harry","a12"],["Lily Sinh Katty","a17"],["James Karen Baker","a21"]];
const shapes = ["Rectangle", "Rounded rectangle", "Ellipse", "Diamond"];
const clampZoom = (n: number) => Math.min(4, Math.max(.08, n));
const newId = () => crypto.randomUUID();

function StoredItem({ item }: { item: BoardObject }) {
  if (item.href) {
    const data = item.fields ?? [];
    const info = data.at(-1), title = data.at(-2), status = data.length > 3 ? data[1] : "";
    const Icon = item.kind === "Contact" ? UserCircle : item.kind === "Contract" ? FilePenLine : Users;
    return <><div className="ac-wb-record-head"><Icon size={14} /><span>{item.kind}</span>{status && <small>{status}</small>}</div>
      <div className="ac-wb-record-copy">{item.avatar && <BoardAvatar file={item.avatar} />}{item.mesh && <BoardAvatar file={item.mesh} square />}<div><strong>{title}</strong><small>{info}</small></div></div>
      <Link className="ac-wb-record-link" href={item.href} aria-label={`Open ${title}`} title="Open"><ExternalLink size={14} /></Link></>;
  }
  if (item.kind === "Image" && item.image) return <Image src={item.image} alt={item.text} width={item.w} height={item.h} unoptimized draggable={false} />;
  if (item.kind === "Draw") return <svg height="100%" width="100%" viewBox={`0 0 ${item.w} ${item.h}`} preserveAspectRatio="none"><polyline points={item.points?.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={item.color || "currentColor"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  return item.kind === "Section" ? <span className="ac-wb-frame-label">{item.text}</span> : <p style={{ fontSize: item.size, color: item.ink, textAlign: item.align }}>{item.text}</p>;
}

export function WhiteboardEditor({ board, onSave, onDuplicate, onDelete }: { board: Board; onSave: (board: Board) => void; onDuplicate: () => void; onDelete: () => void }) {
  const router = useRouter();
  const canvas = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<Tool>("Select");
  const [shape, setShape] = useState("Rectangle");
  const [selected, select] = useState("");
  const [edit, setEdit] = useState("");
  const [view, setView] = useState<Viewport>({ k: 1, x: 0, y: 0 });
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<BoardObject[] | null>(null);
  const draftRef = useRef<BoardObject[] | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const [history, setHistory] = useState<{ back: Board[]; forward: Board[] }>({ back: [], forward: [] });
  const clipboard = useRef<BoardObject | null>(null);
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [templates, setTemplates] = useState<BoardTemplate | true | null>(null);
  const [query, setQuery] = useState("");
  const [connectFrom, setConnectFrom] = useState("");
  const [minimap, setMinimap] = useState(true);
  const [cursors, setCursors] = useState(true);
  const [screen, setScreen] = useState(false);
  const [toast, setToast] = useState("");
  const [color, setColor] = useState(boardColors[0]);
  const nodes = draft ?? board.nodes;
  const active = nodes.find((item) => item.id === selected);
  const firstBoard = useRef(board);

  function commit(next: Board) {
    setHistory((stack) => ({ back: [...stack.back.slice(-39), board], forward: [] }));
    onSave(next);
  }
  function replaceNodes(next: BoardObject[]) {
    commit({ ...board, nodes: next, preview: "", changed: true });
  }
  function updateItem(id: string, data: Partial<BoardObject>) {
    replaceNodes(board.nodes.map((item) => item.id === id ? { ...item, ...data } : item));
  }
  function removeItem(id: string) {
    if (!id) return;
    commit({ ...board, nodes: board.nodes.filter((item) => item.id !== id), lines: board.lines.filter((line) => line.id !== id && line.from !== id && line.to !== id), preview: "", changed: true });
    select(""); setEdit("");
  }
  function duplicate(item = active) {
    if (!item) return;
    const copy = { ...item, id: newId(), x: item.x + 24, y: item.y + 24 };
    replaceNodes([...board.nodes, copy]); select(copy.id);
  }
  function undo(forward = false) {
    const source = forward ? history.forward : history.back;
    const previous = source.at(-1);
    if (!previous) return;
    setHistory(forward ? { back: [...history.back, board], forward: source.slice(0, -1) } : { back: source.slice(0, -1), forward: [...history.forward, board] });
    onSave(previous); select(""); setEdit("");
  }
  const fit = useCallback((items: BoardObject[]) => {
    const box = canvas.current;
    if (!box) return;
    if (!items.length) { setView({ x: box.clientWidth / 2, y: box.clientHeight / 2, k: 1 }); return; }
    const r = bounds(items);
    const k = clampZoom(Math.min(1, (box.clientWidth - 160) / r.w, (box.clientHeight - 240) / r.h));
    setView({ k, x: (box.clientWidth - r.w * k) / 2 - r.x * k, y: (box.clientHeight - 80 - r.h * k) / 2 - r.y * k });
  }, []);
  useEffect(() => {
    const tick = window.setTimeout(() => { fit(firstBoard.current.nodes); setReady(true); }, 0);
    return () => window.clearTimeout(tick);
  }, [fit]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 1700);
    return () => clearTimeout(timer);
  }, [toast]);
  function zoom(value: number, anchor?: Point) {
    const c = canvas.current;
    if (!c) return;
    const p = anchor ?? { x: c.clientWidth / 2, y: c.clientHeight / 2 };
    setView((v) => { const k = clampZoom(value), scale = k / v.k; return { k, x: p.x - (p.x - v.x) * scale, y: p.y - (p.y - v.y) * scale }; });
  }
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setView((v) => {
        if (!e.ctrlKey && !e.metaKey) return { ...v, x: v.x - (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) };
        const k = clampZoom(v.k * Math.exp(-e.deltaY * .008)), x = e.clientX - r.left, y = e.clientY - r.top;
        return { k, x: x - (x - v.x) * k / v.k, y: y - (y - v.y) * k / v.k };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  function point(clientX: number, clientY: number) {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (clientX - r.left - view.x) / view.k, y: (clientY - r.top - view.y) / view.k };
  }
  function middle() {
    const c = canvas.current!;
    return { x: (c.clientWidth / 2 - view.x) / view.k, y: (c.clientHeight / 2 - view.y) / view.k };
  }
  function add(item: BoardObject, editing = false) {
    replaceNodes([...board.nodes, item]); select(item.id); setTool("Select"); setMenu(null); if (editing) setEdit(item.id);
  }
  function chooseTool(value: Tool) {
    setMenu(null); setConnectFrom(""); setEdit(""); setTool(value);
    if (value === "Image") { file.current?.click(); setTool("Select"); }
    if (value === "Add a record") { setQuery(""); setMenu("record"); }
  }
  function onDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("button,a,input,textarea,[data-board-ui]")) return;
    setMenu(null);
    if (edit) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    const at = point(event.clientX, event.clientY), raw = { x: event.clientX, y: event.clientY };
    const id = target.closest("[data-board-id]")?.getAttribute("data-board-id") ?? "";
    const item = board.nodes.find((n) => n.id === id);
    if (event.button > 1) return;
    const startDrag = (type: Gesture["type"], ids: string[] = []) => {
      gesture.current = { type, at: raw, view, ids, origin: board.nodes, points: [at] };
      const capture = type === "move" || type === "size" ? target.closest("[data-board-id]") : canvas.current;
      capture?.setPointerCapture(event.pointerId);
    };
    if (tool === "Hand" || event.button === 1) { startDrag("pan"); return; }
    if (tool === "Eraser") { if (id) removeItem(id); return; }
    if (tool === "Connector") {
      if (!item) return;
      const from = board.nodes.find((n) => n.id === connectFrom);
      if (!from) { setConnectFrom(item.id); select(item.id); }
      else if (item.id !== from.id) { commit({ ...board, lines: [...board.lines, lineBetween(from, item, newId())], preview: "" }); setConnectFrom(""); select(""); setTool("Select"); }
      return;
    }
    if (tool === "Draw") { startDrag("draw"); return; }
    if (tool === "Select") {
      select(id);
      if (!item) { startDrag("pan"); return; }
      if (target.closest("[data-resize]")) { startDrag("size", [id]); return; }
      const group = item.kind === "Section" ? board.nodes.filter((n) => n.x >= item.x && n.y >= item.y && n.x + n.w <= item.x + item.w && n.y + n.h <= item.y + item.h).map((n) => n.id) : [id];
      startDrag("move", group); return;
    }
    const kind = tool === "Shape" ? shape : tool;
    const section = kind === "Section", text = kind === "Text";
    const w = section ? 420 : text ? 240 : 180, h = section ? 280 : text ? 40 : kind === "Sticky note" ? 140 : 110;
    const itemColor = section || text ? undefined : kind === "Sticky note" ? color : "#ddd6fe";
    event.preventDefault();
    add({ id: newId(), kind, x: at.x, y: at.y, w, h, text: section ? "Section" : text ? "Text" : "", color: itemColor, size: text ? 24 : 16 }, true);
  }
  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    const current = point(event.clientX, event.clientY);
    if (!g) return;
    const dx = event.clientX - g.at.x, dy = event.clientY - g.at.y;
    if (g.type === "pan") { setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy }); return; }
    if (g.type === "draw") {
      g.points.push(current); const box = bounds(g.points.map((p) => ({ ...p, id: "", kind: "", w: 1, h: 1, text: "" })));
      const draw: BoardObject = { id: "drawing", kind: "Draw", ...box, text: "", color: "#3f3f46", points: g.points.map((p) => ({ x: p.x - box.x, y: p.y - box.y })) };
      draftRef.current = [...g.origin, draw];
    } else {
      if (Math.abs(dx) + Math.abs(dy) < 3 && !draftRef.current) return;
      draftRef.current = g.origin.map((item) => !g.ids.includes(item.id) ? item : g.type === "size" ? { ...item, w: Math.max(30, item.w + dx / g.view.k), h: Math.max(24, item.h + dy / g.view.k) } : { ...item, x: item.x + dx / g.view.k, y: item.y + dy / g.view.k });
    }
    setDraft(draftRef.current);
  }
  function endDrag() {
    if (draftRef.current) replaceNodes(draftRef.current.map((item) => item.id === "drawing" ? { ...item, id: newId() } : item));
    draftRef.current = null; gesture.current = null; setDraft(null);
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest("textarea,input,select,[contenteditable=true]") || templates) return;
      const k = event.key.toLowerCase(), mod = event.ctrlKey || event.metaKey;
      if (k === "escape") { if (menu) setMenu(null); else if (screen) setScreen(false); else { select(""); chooseTool("Select"); } return; }
      if (mod && k === "z") { event.preventDefault(); undo(event.shiftKey); return; }
      if (mod && k === "c" && active) { clipboard.current = active; return; }
      if (mod && k === "v" && clipboard.current) { event.preventDefault(); duplicate(clipboard.current); return; }
      if (mod && k === "d" && active) { event.preventDefault(); duplicate(); return; }
      if (mod && k === "0") { event.preventDefault(); fit(board.nodes); return; }
      if (k === "=" || k === "+" || k === "-") { event.preventDefault(); zoom(view.k * (k === "-" ? .8 : 1.25)); return; }
      if (k === "backspace" || k === "delete") { event.preventDefault(); removeItem(selected); return; }
      if (active && (k === "enter" || k.startsWith("arrow"))) {
        event.preventDefault();
        if (k === "enter") setEdit(active.id);
        else { const distance = event.shiftKey ? 10 : 1; updateItem(active.id, { x: active.x + (k === "arrowright" ? distance : k === "arrowleft" ? -distance : 0), y: active.y + (k === "arrowdown" ? distance : k === "arrowup" ? -distance : 0) }); }
        return;
      }
      if (k === "?") { setMenu("shortcuts"); return; }
      if (!mod) { const next = tools.find((t) => t.shortcut && t.shortcut.toLowerCase() === k); if (next) { event.preventDefault(); chooseTool(next.name); } }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  async function copyLink() {
    setMenu(null);
    try {
      await navigator.clipboard.writeText(location.href);
      setToast("Link copied");
    } catch { setToast(location.href); }
  }
  function exportFile(asSvg: boolean) {
    let url = board.preview, generated = false;
    if (!asSvg || !url) {
      let content: string;
      if (asSvg) {
        const preview = canvas.current?.querySelector<SVGSVGElement>(".ac-wb-minimap svg");
        if (!preview) return;
        const svg = preview.cloneNode(true) as SVGSVGElement;
        const color = getComputedStyle(preview);
        for (const token of ["--ac-text","--ac-bg","--ac-border","--ac-muted"]) svg.style.setProperty(token, color.getPropertyValue(token));
        content = new XMLSerializer().serializeToString(svg);
      } else { content = JSON.stringify(board, null, 2); }
      url = URL.createObjectURL(new Blob([content], { type: asSvg ? "image/svg+xml" : "application/json" })); generated = true;
    }
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = board.name + (asSvg ? ".svg" : ".json"); anchor.click(); if (generated) setTimeout(() => URL.revokeObjectURL(url), 300);
    setMenu(null);
  }
  async function addImage(image: File) {
    if (!image.type.startsWith("image/")) return;
    const blob = URL.createObjectURL(image);
    try {
      const img = new window.Image(); img.src = blob; await img.decode();
      const ratio = Math.min(1, 1000 / Math.max(img.width, img.height));
      const work = document.createElement("canvas"); work.width = Math.max(1, Math.round(img.width * ratio)); work.height = Math.max(1, Math.round(img.height * ratio));
      work.getContext("2d")?.drawImage(img, 0, 0, work.width, work.height);
      add({ id: newId(), kind: "Image", ...middle(), w: Math.min(360, work.width), h: Math.min(360, work.width) * work.height / work.width, image: work.toDataURL("image/webp", .78), text: image.name });
    } finally { URL.revokeObjectURL(blob); }
  }
  const menuToggle = (value: MenuName) => { setQuery(""); setMenu(menu === value ? null : value); };
  const zoomLabel = Math.round(view.k * 100) + "%";
  const extent = bounds(nodes);
  const onTemplate = (template: BoardTemplate, company: string) => {
    const next = withTemplate(board, template, company); commit(next); setTemplates(null); select(""); fit(next.nodes);
  };
  return <div className={`ac-board-editor${screen ? " fullscreen" : ""}`}>
    <header className="ac-wb-header"><button className="ac-wb-hamburger" aria-label="Open navigation" onClick={() => (document.querySelector(".ac-shell-header [aria-label='Open menu']") as HTMLButtonElement | null)?.click()}><Menu size={18} /></button>
      <Link href="/whiteboards" className="ac-wb-breadcrumb"><Presentation size={16} />Whiteboards</Link><span className="ac-wb-breadcrumb">/</span>
      <input ref={name} aria-label="Board name" key={board.name} defaultValue={board.name} style={{ width: `${Math.min(38, Math.max(14, board.name.length + 2))}ch` }} onBlur={(e) => { const value = e.target.value.trim(); if (value && value !== board.name) commit({ ...board, name: value }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <button className="ac-wb-icon" aria-label={board.starred ? "Remove from favorites" : "Add to favorites"} aria-pressed={!!board.starred} onClick={() => commit({ ...board, starred: !board.starred })}><Star size={15} fill={board.starred ? "currentColor" : "none"} /></button>
      {board.company !== "No customer" && <button className="ac-wb-company" onClick={() => menuToggle("customer")}><BoardAvatar file={board.mesh} square />{board.company}</button>}
      <div className="ac-wb-header-space" /><div className="ac-wb-people">{people.slice(0,3).map(([person,id]) => <span key={person} title={person}><BoardAvatar file={id} /></span>)}</div>
      <button className="ac-wb-button" title="Share" onClick={() => menuToggle("share")}><UserRoundPlus size={15} /><span>Share</span></button>
      <button className="ac-wb-icon" aria-label="Board menu" onClick={() => menuToggle("menu")}><Ellipsis size={15} /></button>
      <button className="ac-wb-icon ac-wb-full-trigger" aria-label="Full screen" onClick={() => setScreen(!screen)}><Maximize2 size={15} /></button>
      <button className="ac-wb-icon" aria-label="Close board" onClick={() => router.push("/whiteboards")}><X size={15} /></button>
    </header>
    <div ref={canvas} className="ac-wb-canvas" data-tool={tool} style={{ backgroundSize: `${(view.k >= .98 ? 20 : 40) * view.k}px ${(view.k >= .98 ? 20 : 40) * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={() => { gesture.current = null; draftRef.current = null; setDraft(null); }} onContextMenu={(e) => e.preventDefault()}>
      <div className="ac-wb-world" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})`, visibility: ready ? "visible" : "hidden" }}>
        {nodes.map((item) => {
          const isEditing = edit === item.id;
          return <div key={item.id} role="img" aria-label={`${item.kind}: ${item.text.split("\n")[0]}`} data-board-id={item.id} data-kind={item.kind} data-selected={selected === item.id || undefined}
            className="ac-wb-object" style={{ left: item.x, top: item.y, width: item.w, height: item.h, backgroundColor: item.color, textAlign: item.align }} onDoubleClick={(e) => { if ((e.target as HTMLElement).closest("a") || item.href || item.image || item.kind === "Draw") return; e.stopPropagation(); select(item.id); setEdit(item.id); }}>
            {isEditing && !item.href ? <textarea aria-label={`Edit ${item.kind.toLowerCase()}`} defaultValue={item.text} autoFocus onFocus={(e) => e.currentTarget.select()} style={{ fontSize: item.size }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setEdit(""); } if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } }} onBlur={(e) => { const value = e.currentTarget.value; setEdit(""); if (item.text !== value) updateItem(item.id, { text: value }); }} /> : <StoredItem item={item} />}
            {selected === item.id && !isEditing && <i data-resize="true" className="ac-wb-resize" />}
          </div>;
        })}
        <svg aria-hidden="true" className="ac-wb-lines" width="1" height="1">{boardLines({ ...board, nodes }).map((line) => <g key={line.id}><path d={line.d} fill="none" stroke="var(--ac-muted)" strokeWidth="2" strokeDasharray={line.dashed ? "8 6" : undefined} /><path d={line.arrow} fill="var(--ac-muted)" /><path data-board-id={line.id} d={line.d} fill="none" stroke="transparent" strokeWidth="15" pointerEvents="stroke" /></g>)}</svg>
      </div>
      {!nodes.length && tool === "Select" && <div className="ac-wb-starter" data-board-ui><h3>Start with a template</h3><p>Or press N for a sticky note, R for a shape or F for a section, then click the board.</p><div>{["account-plan","customer-journey-map","swot-analysis"].map((id) => boardTemplates.find((t) => t.id === id)).filter((t): t is BoardTemplate => !!t).map((t) => <button key={t.id} onClick={() => setTemplates(t)}><div className="ac-wb-preview"><BoardPicture board={t} /></div><span>{t.title}</span></button>)}</div><button onClick={() => setTemplates(true)}><LayoutTemplate size={15} />Browse all 20 templates</button></div>}
      {cursors && <div className="ac-wb-cursors" aria-hidden="true">{["Veronica", "John"].map((label, i) => <span key={label} style={{ left: view.x + (i ? 120 : 214) * view.k, top: view.y + (i ? 282 : 184) * view.k }}><MousePointer2 size={16} fill="currentColor" />{label}</span>)}</div>}
      <button className="ac-wb-minimap" hidden={!minimap || !nodes.length} aria-label="Mini-map of the board. Click to move there." onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); const x = extent.x + (e.clientX - r.left) / r.width * extent.w, y = extent.y + (e.clientY - r.top) / r.height * extent.h; setView({ ...view, x: canvas.current!.clientWidth / 2 - x * view.k, y: canvas.current!.clientHeight / 2 - y * view.k }); }}><BoardPicture board={{ ...board, nodes }} /><i /></button>
      {active && !edit && tool === "Select" && <div className="ac-wb-format" data-board-ui role="toolbar" aria-label="Format selection">
        <button title="Color" aria-label="Color" onClick={() => menuToggle("color")}><span className="ac-wb-color" style={{ background: active.color || color }} /></button>
        {[12,16,20,28].map((size,i) => <button key={size} title={`Font size ${size}`} aria-pressed={active.size === size} onClick={() => updateItem(active.id,{size})}>{["S","M","L","XL"][i]}</button>)}
        <button title="Align text" onClick={() => updateItem(active.id,{align: active.align === "center" ? "left" : "center"})}>{active.align === "center" ? <AlignCenter size={15} /> : <AlignLeft size={15} />}</button>
        <button title="Edit text" onClick={() => setEdit(active.id)}><Type size={15} /></button><button title="Duplicate selection" onClick={() => duplicate()}><Copy size={15} /></button><button title="Delete selection" onClick={() => removeItem(active.id)}><Trash2 size={15} /></button></div>}
      <div className="ac-wb-tools" role="toolbar" aria-label="Board tools" data-board-ui>
        {tools.map(({ name: label, icon: Icon, shortcut }) => <Fragment key={label}><button data-tool-name={label} aria-label={label} title={`${label}${shortcut ? ` · ${shortcut}` : ""}`} aria-pressed={tool === label} onClick={() => chooseTool(label)}><Icon size={16} /></button>{label === "Shape" && <button aria-label="Choose a shape" className="ac-wb-shapes" onClick={() => menuToggle("shapes")}><ChevronDown size={12} /></button>}</Fragment>)}
        <i /><button aria-label="Undo" title="Undo" disabled={!history.back.length} onClick={() => undo()}><Undo2 size={16} /></button><button aria-label="Redo" title="Redo" disabled={!history.forward.length} onClick={() => undo(true)}><Redo2 size={16} /></button><i />
        <button aria-label={`Zoom, ${zoomLabel}`} className="ac-wb-zoom" onClick={() => menuToggle("zoom")}>{zoomLabel}<ChevronDown size={14} /></button>
      </div>
      {menu && <div className={`ac-wb-popover pos-${menu}`} data-board-ui role="dialog" aria-label={menu}>
        {menu === "menu" && <>
          <button onClick={() => { name.current?.focus(); name.current?.select(); setMenu(null); }}>Rename</button>
          <button onClick={copyLink}>Copy link</button>
          <button onClick={onDuplicate}>Duplicate</button>
          <button onClick={() => { commit({ ...board, starred: !board.starred }); setMenu(null); }}>{board.starred ? "Remove from favorites" : "Add to favorites"}</button>
          <button onClick={() => setMenu("customer")}>Change customer</button>
          <button onClick={() => setMenu("export")}>Export</button>
          <button onClick={() => { setMenu(null); setTemplates(true); }}>Templates</button>
          <button onClick={() => { setCursors(!cursors); setMenu(null); }}>{cursors ? "Hide teammates' cursors" : "Show teammates' cursors"}</button>
          <button onClick={() => setMenu("shortcuts")}>Keyboard shortcuts</button>
          <button onClick={() => setMenu("delete")}>Delete board</button>
        </>}
        {menu === "zoom" && <>
          <button onClick={() => zoom(view.k * 1.25)}>Zoom in <small>⌘+</small></button><button onClick={() => zoom(view.k * .8)}>Zoom out <small>⌘−</small></button>
          <button onClick={() => { fit(nodes); setMenu(null); }}>Zoom to fit <small>⌘0</small></button><button disabled={!active} onClick={() => { if (active) fit([active]); setMenu(null); }}>Zoom to selection</button>
          <button onClick={() => { setMinimap(!minimap); setMenu(null); }}>{minimap ? "Hide" : "Show"} mini-map</button>{[.5,1,1.5,2].map((k) => <button key={k} onClick={() => { zoom(k); setMenu(null); }}>{k*100}%</button>)}</>}
        {menu === "shapes" && shapes.map((kind) => <button key={kind} onClick={() => { setShape(kind); chooseTool("Shape"); }}>{kind}{shape === kind && <Check size={14} />}</button>)}
        {menu === "color" && boardColors.map((value) => <button key={value} title={value} style={{ background: value }} onClick={() => { setColor(value); if (active) updateItem(active.id,{color:value}); setMenu(null); }} />)}
        {menu === "shortcuts" && <><h3>Keyboard shortcuts</h3>{tools.filter(t => t.shortcut).map((t) => <p key={t.name}>{t.name}<kbd>{t.shortcut}</kbd></p>)}<button onClick={() => setMenu(null)}>Close</button></>}
        {menu === "record" && <><h3>Add a record</h3><input autoFocus type="search" placeholder="Search records" value={query} onChange={(e) => setQuery(e.target.value)} />{boardRecords.filter((item) => item.text.toLowerCase().includes(query.toLowerCase())).map((item) => <button key={item.text} onClick={() => add({ ...item, id: newId(), ...middle() })}><ListChecks size={15} />{item.fields?.at(-2) || item.text}</button>)}</>}
        {menu === "customer" && <><h3>Change customer</h3><input autoFocus type="search" placeholder="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} />{["No customer",...companies].filter(c => c.toLowerCase().includes(query.toLowerCase())).map((c) => <button key={c} onClick={() => { commit({ ...board, company:c, mesh:sampleBoards.find(b => b.company===c)?.mesh ?? "" }); setMenu(null); }}>{c}{board.company===c && <Check size={13}/>}</button>)}</>}
        {menu === "share" && <><h3>Share this board</h3><p>People in the workspace can view and edit.</p>{people.map(([who,id]) => <div key={who}><BoardAvatar file={id}/><span>{who}</span>{board.owner === who ? <small>Owner</small> : <button onClick={() => commit({ ...board, shared:[...new Set([...(board.shared || []),who])] })}>{board.shared?.includes(who) ? "Invited" : "Invite"}</button>}</div>)}<button onClick={copyLink}><Copy size={14}/>Copy link</button></>}
        {menu === "export" && <><h3>Export</h3><button onClick={() => exportFile(true)}>Download SVG</button><button onClick={() => exportFile(false)}>Download JSON</button></>}
        {menu === "delete" && <><h3>Delete board?</h3><p>{board.name}</p><button onClick={onDelete}>Delete board</button><button onClick={() => setMenu(null)}>Cancel</button></>}
      </div>}
      {toast && <div className="ac-wb-toast" role="status">{toast}</div>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const image = e.target.files?.[0]; if (image) void addImage(image); e.target.value = ""; }} />
    </div>
    {templates && <WhiteboardTemplates initial={templates === true ? undefined : templates} onClose={() => setTemplates(null)} onSelect={onTemplate}/>}
  </div>;
}
