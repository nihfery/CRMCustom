"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Tip = {
  title: string;
  lines: string[];
  x: number;
  y: number;
  marker?: { x: number; top: number; height: number };
};
const normalized = (value: string | null) =>
  (value ?? "").trim().replace(/\s+/g, " ");
const moneyMonths = [
  "November",
  "December",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
];

function graph(element: Element) {
  const cell = element.closest<HTMLElement>("[data-card]");
  if (!cell) return null;
  const table = cell.querySelector("table");
  const rows = table
    ? [...table.rows].map((r) =>
        [...r.cells].map((td) => normalized(td.textContent)),
      )
    : [];
  return { cell, rows };
}

export function ChartInteractions({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    let position = -1,
      active: Element | null = null;
    function point(area: HTMLElement, i: number) {
      const data = graph(area);
      if (!data || data.rows.length < 2) return;
      const headers = data.rows[0],
        rows = data.rows.slice(1);
      i = Math.min(rows.length - 1, Math.max(0, i));
      position = i;
      active = area;
      const r = area.getBoundingClientRect(),
        svg = area.querySelector("svg"),
        line = svg?.querySelector("line[x1][x2]");
      const box = svg?.viewBox.baseVal,
        scale = box?.width ? r.width / box.width : 1;
      const left = line
        ? Number(line.getAttribute("x1")) * scale
        : Math.min(48, r.width / 7);
      const end = line ? Number(line.getAttribute("x2")) * scale : r.width - 12;
      const x = r.x + left + (i * (end - left)) / Math.max(rows.length - 1, 1);
      const row = rows[i];
      let title = row[0];
      if (data.cell.dataset.card === "revenue-trend") {
        const month = moneyMonths.find((s) => s.startsWith(title));
        if (month)
          title =
            month +
            " " +
            (["November", "December"].includes(month) ? 2025 : 2026);
      }
      const lines = row
        .slice(1)
        .map((v, j) => v + "  " + (headers[j + 1] || ""))
        .filter(Boolean);
      setTip({
        title,
        lines,
        x: x > r.x + r.width * 0.62 ? x - 165 : x + 13,
        y: Math.max(r.top + 8, 6),
        marker: { x, top: r.top + 9, height: Math.min(r.height - 22, 240) },
      });
    }
    function move(e: PointerEvent | FocusEvent) {
      const el = e.target;
      if (!(el instanceof Element)) return;
      const area = el.closest<HTMLElement>(
        '[role=group][aria-label*="arrow keys"]',
      );
      if (area) {
        const r = area.getBoundingClientRect(),
          data = graph(area);
        if (!data) return;
        const line = area.querySelector("svg line[x1][x2]"),
          svg = area.querySelector("svg");
        const width = svg?.viewBox.baseVal.width || r.width;
        const left = (Number(line?.getAttribute("x1") || 48) * r.width) / width,
          end =
            (Number(line?.getAttribute("x2") || width - 12) * r.width) / width;
        const i =
          e instanceof PointerEvent
            ? Math.round(
                ((e.clientX - r.left - left) / Math.max(1, end - left)) *
                  (data.rows.length - 2),
              )
            : position < 0
              ? 0
              : position;
        point(area, i);
        return;
      }
      const target = el.closest<HTMLElement>(
        "button[aria-label],[tabindex][aria-label],svg path",
      );
      if (!target || target.closest("[data-editing=true]")) {
        setTip(null);
        active = null;
        return;
      }
      const data = graph(target);
      if (!data) {
        setTip(null);
        return;
      }
      let label = target.getAttribute("aria-label") ?? "";
      if (
        target.tagName.toLowerCase() === "path" &&
        data.rows[0]?.includes("Share")
      ) {
        const paths = [...target.parentElement!.children].filter(
          (e) => e.tagName.toLowerCase() === "path",
        );
        const row = data.rows[paths.indexOf(target) + 1];
        if (row) label = row[0] + ": " + row.slice(1).join(", ");
      }
      const split = label.indexOf(":");
      if (split < 1 || !data.rows.length) {
        setTip(null);
        active = null;
        return;
      }
      const rect = target.getBoundingClientRect();
      active = target;
      setTip({
        title: label.slice(0, split),
        lines: label
          .slice(split + 1)
          .trim()
          .split(/, (?=\D|\d+%)/),
        x: rect.left + rect.width / 2 - 42,
        y: rect.top - 58,
      });
    }
    const key = (e: KeyboardEvent) => {
      const target =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>(
              '[role=group][aria-label*="arrow keys"]',
            )
          : null;
      if (e.key === "Escape") {
        setTip(null);
        position = -1;
        return;
      }
      if (
        !target ||
        !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)
      )
        return;
      e.preventDefault();
      point(
        target,
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? 999
            : e.key === "ArrowRight"
              ? position + 1
              : position - 1,
      );
    };
    const leave = (e: PointerEvent | FocusEvent) => {
      if (
        active &&
        (!(e.relatedTarget instanceof Node) ||
          !active.contains(e.relatedTarget))
      ) {
        active = null;
        position = -1;
        setTip(null);
      }
    };
    const hide = () => {
      setTip(null);
      active = null;
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("focusin", move);
    host.addEventListener("pointerout", leave);
    host.addEventListener("focusout", leave);
    host.addEventListener("keydown", key);
    host.addEventListener("scroll", hide, true);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("focusin", move);
      host.removeEventListener("pointerout", leave);
      host.removeEventListener("focusout", leave);
      host.removeEventListener("keydown", key);
      host.removeEventListener("scroll", hide, true);
    };
  }, []);
  return (
    <div ref={root} style={{ display: "contents" }}>
      {children}
      {tip &&
        createPortal(
          <div className="accordee ac-tooltip-layer">
            {tip.marker && (
              <i
                style={{
                  left: tip.marker.x,
                  top: tip.marker.top,
                  height: tip.marker.height,
                }}
              />
            )}
            <div
              role="tooltip"
              className="ac-chart-tooltip"
              style={{
                left: Math.max(4, Math.min(innerWidth - 170, tip.x)),
                top: Math.max(4, Math.min(innerHeight - 95, tip.y)),
              }}
            >
              <small>{tip.title}</small>
              {tip.lines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
