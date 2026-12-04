import Image from "next/image";
import seeds from "./whiteboard-data.json";
import presets from "./whiteboard-templates.json";

export type Point = { x: number; y: number };
export type BoardObject = Point & { id: string; kind: string; w: number; h: number; text: string; size?: number; color?: string; ink?: string; href?: string; fields?: string[]; mesh?: string; avatar?: string; points?: Point[]; image?: string; align?: "left" | "center" | "right" };
export type BoardLine = { id: string; d: string; arrow: string; dashed?: boolean; from?: string; to?: string };
export type Board = { id: string; name: string; company: string; mesh: string; owner: string; avatar: string; date: string; preview: string; nodes: BoardObject[]; lines: BoardLine[]; viewBox: string; starred?: boolean; changed?: boolean; shared?: string[]; timestamp?: number };
export type BoardTemplate = { id: string; title: string; category: string; description: string; preview: string; nodes: BoardObject[]; viewBox: string };
export const sampleBoards: Board[] = seeds;
export const boardTemplates: BoardTemplate[] = presets;
export const boardColors = ["#fdf0a6", "#bbf7d0", "#bfdbfe", "#ddd6fe", "#fecaca", "#fed7aa", "#a7f3d0", "#fbcfe8", "#ffffff", "#e5e5e5"];
export const companies = [...new Set(sampleBoards.map((board) => board.company))].filter((name) => name !== "No customer");
export const boardRecords = [...new Map(sampleBoards.flatMap((board) => board.nodes.filter((item) => item.href)).map((item) => [item.text, item])).values()];

export function bounds(nodes: BoardObject[]) {
  if (!nodes.length) return { x: 0, y: 0, w: 640, h: 360 };
  const x = Math.min(...nodes.map((item) => item.x));
  const y = Math.min(...nodes.map((item) => item.y));
  return { x, y, w: Math.max(1, ...nodes.map((item) => item.x + item.w - x)), h: Math.max(1, ...nodes.map((item) => item.y + item.h - y)) };
}

export function lineBetween(from: BoardObject, to: BoardObject, id: string): BoardLine {
  const a = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
  const b = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  const inset = (item: BoardObject) => Math.min(item.w / (2 * Math.abs(dx || .001)), item.h / (2 * Math.abs(dy || .001)));
  const p = { x: a.x + dx * inset(from), y: a.y + dy * inset(from) };
  const q = { x: b.x - dx * inset(to), y: b.y - dy * inset(to) };
  const x = dx / distance, y = dy / distance;
  return { id, from: from.id, to: to.id, d: `M ${p.x} ${p.y} L ${q.x} ${q.y}`, arrow: `M ${q.x} ${q.y} l ${-12 * x - 5 * y} ${-12 * y + 5 * x} l ${10 * y} ${-10 * x} Z` };
}

export function boardLines(board: Board) {
  return board.lines.flatMap((edge) => {
    if (!edge.from || !edge.to) return [edge];
    const from = board.nodes.find((item) => item.id === edge.from), to = board.nodes.find((item) => item.id === edge.to);
    return from && to ? [{ ...lineBetween(from, to, edge.id), dashed: edge.dashed }] : [];
  });
}

export function BoardPicture({ board }: { board: Pick<Board, "nodes" | "preview" | "viewBox"> }) {
  if (board.preview) return <Image src={board.preview} alt="" width={480} height={270} unoptimized draggable={false} />;
  const box = bounds(board.nodes);
  return <svg viewBox={`${box.x - 40} ${box.y - 40} ${box.w + 80} ${box.h + 80}`} aria-hidden="true">
    {board.nodes.map((item) => <g key={item.id}>
      {item.kind !== "Text" && <rect x={item.x} y={item.y} width={item.w} height={item.h} rx={item.kind === "Section" ? 12 : 5} fill={item.color ?? "var(--ac-bg)"} stroke="var(--ac-border)" />}
      {item.kind === "Image" && item.image && <image href={item.image} x={item.x} y={item.y} width={item.w} height={item.h} />}
      {item.kind === "Draw" && <polyline points={item.points?.map(({ x, y }) => `${item.x + x},${item.y + y}`).join(" ")} fill="none" stroke="var(--ac-text)" strokeWidth="3" />}
      <text x={item.x + 8} y={item.kind === "Section" ? item.y - 8 : item.y + (item.size ?? 16) + 6} fontSize={item.size ?? 15} fill="var(--ac-text)">{item.text.split("\n")[0].slice(0, Math.max(12, item.w / 6))}</text>
    </g>)}
  </svg>;
}

export function BoardAvatar({ file, square = false }: { file: string; square?: boolean }) {
  if (!file) return null;
  return <span className={`ac-wb-avatar${square ? " square" : ""}`} aria-hidden="true" style={{ backgroundImage: `url("/sites/accordee/${square ? "chat" : "shell"}/${file}.jpg")` }} />;
}

export function withTemplate(board: Board, template: BoardTemplate, company?: string) {
  let nodes = template.nodes.map((item) => ({ ...item }));
  if (company) {
    const ref = boardRecords.find((item) => item.kind === "Customer" && item.fields?.includes(company));
    const extent = bounds(nodes);
    if (ref) nodes = [...nodes, { ...ref, x: extent.x + extent.w + 36, y: 0, id: crypto.randomUUID() }];
  }
  return { ...board, name: (company ? `${company} · ` : "") + template.title, company: company || board.company, mesh: sampleBoards.find((item) => item.company === company)?.mesh ?? board.mesh,
    preview: company ? "" : template.preview, nodes, lines: [], viewBox: template.viewBox };
}
