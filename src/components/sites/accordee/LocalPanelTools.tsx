"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Copy, Download, Maximize2, Printer } from "lucide-react";
import type { WorkspaceView } from "./catalog-types";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type LocalValues = Record<string, string | boolean>;

function valuesAt(key: string): LocalValues {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") as LocalValues;
  } catch {
    return {};
  }
}

export function usePanelFields(
  host: RefObject<HTMLDivElement | null>,
  view: WorkspaceView | undefined,
  key: string,
  restore: boolean,
) {
  useEffect(() => {
    const root = host.current;
    if (!root || !view) return;
    const fields = [
      ...root.querySelectorAll<Field>(
        "input:not([type=password]):not([type=file]):not([type=hidden]),select,textarea",
      ),
    ];
    const saved = restore ? valuesAt(key) : {};
    const fieldKey = (el: Field) =>
      [
        fields.indexOf(el),
        el.name ||
          el.getAttribute("aria-label") ||
          el.getAttribute("placeholder") ||
          el.tagName,
      ].join("-");
    for (const field of fields) {
      const value = saved[fieldKey(field)];
      if (typeof value === "string") field.value = value;
      else if (field instanceof HTMLInputElement && typeof value === "boolean")
        field.checked = value;
    }
    function input(event: Event) {
      const field = event.target;
      if (
        !(
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        ) ||
        !fields.includes(field)
      )
        return;
      if (restore) {
        const data = valuesAt(key);
        data[fieldKey(field)] =
          field instanceof HTMLInputElement &&
          ["checkbox", "radio"].includes(field.type)
            ? field.checked
            : field.value;
        try {
          localStorage.setItem(key, JSON.stringify(data));
        } catch {}
      }
      if (fields.some((el) => el.value.trim())) {
        root!
          .querySelectorAll<HTMLButtonElement>("button:disabled")
          .forEach((button) => {
            if (
              /^(create|add|save|apply|continue)/i.test(button.innerText.trim())
            )
              button.disabled = false;
          });
      }
    }
    root.addEventListener("input", input);
    root.addEventListener("change", input);
    return () => {
      root.removeEventListener("input", input);
      root.removeEventListener("change", input);
    };
  }, [host, view, key, restore]);
}

export function PanelTools({
  mode,
  rect,
  onClose,
  onWidth,
  onCopy,
  onDownload,
}: {
  mode: string;
  rect: DOMRect;
  onClose: () => void;
  onWidth: (value: string) => void;
  onCopy: () => void;
  onDownload: () => void;
}) {
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (
        !(e.target instanceof Element) ||
        !e.target.closest(".ac-document-tools")
      )
        onClose();
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [onClose]);
  const layouts = ["Side drawer", "Pop up", "Full page"];
  return (
    <div
      className="ac-document-tools ac-agent-menu"
      role="menu"
      style={{
        left: Math.max(4, Math.min(rect.right - 190, innerWidth - 198)),
        top: Math.min(rect.bottom + 4, innerHeight - 150),
      }}
    >
      {mode === "layout" ? (
        layouts.map((value) => (
          <button
            role="menuitem"
            key={value}
            onClick={() => {
              onWidth(value);
              onClose();
            }}
          >
            <Maximize2 />
            {value}
          </button>
        ))
      ) : (
        <>
          <button
            role="menuitem"
            onClick={() => {
              onCopy();
              onClose();
            }}
          >
            <Copy />
            Copy link
          </button>
          <button
            role="menuitem"
            onClick={() => {
              onDownload();
              onClose();
            }}
          >
            <Download />
            Download
          </button>
          <button
            role="menuitem"
            onClick={() => {
              onClose();
              window.print();
            }}
          >
            <Printer />
            Print
          </button>
        </>
      )}
    </div>
  );
}

export function useMapControls(
  host: RefObject<HTMLDivElement | null>,
  view: WorkspaceView,
) {
  const [zoom, setZoom] = useState(1);
  const position = useRef({ x: 0, y: 0 });
  const paintMap = useRef<((scale: number) => void) | null>(null);
  const currentZoom = useRef(1);
  useEffect(() => {
    currentZoom.current = zoom;
    paintMap.current?.(zoom);
  }, [zoom]);
  useEffect(() => {
    const map = host.current?.querySelector<HTMLElement>(
      '[role="application"][aria-label^="Network map"]',
    );
    if (!map) return;
    const layer =
      map.querySelector<HTMLElement>('[style*="scale("]') ??
      map.firstElementChild;
    if (!(layer instanceof HTMLElement)) return;
    const initial = layer.style.transform;
    let origin: { x: number; y: number; left: number; top: number } | null =
      null;
    position.current = { x: 0, y: 0 };
    const paint = (scale = currentZoom.current) => {
      layer.style.transform = `translate(${position.current.x}px,${position.current.y}px) scale(${scale}) ${initial}`;
    };
    paintMap.current = paint;
    const down = (e: PointerEvent) => {
      if (
        e.button !== 0 ||
        (e.target instanceof Element && e.target.closest("button,a,input"))
      )
        return;
      origin = {
        x: e.clientX,
        y: e.clientY,
        left: position.current.x,
        top: position.current.y,
      };
      map.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!origin) return;
      position.current = {
        x: origin.left + e.clientX - origin.x,
        y: origin.top + e.clientY - origin.y,
      };
      paint();
    };
    const up = () => {
      origin = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey)
        setZoom((v) =>
          Math.max(0.4, Math.min(3, v * (e.deltaY > 0 ? 0.9 : 1.1))),
        );
      else {
        position.current.x -= e.deltaX;
        position.current.y -= e.deltaY;
        paint();
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.target !== map) return;
      const d: Record<string, [number, number]> = {
        ArrowRight: [-40, 0],
        ArrowLeft: [40, 0],
        ArrowDown: [0, -40],
        ArrowUp: [0, 40],
      };
      if (d[e.key]) {
        e.preventDefault();
        position.current.x += d[e.key][0];
        position.current.y += d[e.key][1];
        paint();
      } else if (["+", "=", "-", "0", "Home"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "0" || e.key === "Home") {
          position.current = { x: 0, y: 0 };
          setZoom(1);
          paint(1);
        } else
          setZoom((v) =>
            Math.max(0.4, Math.min(3, v * (e.key === "-" ? 1 / 1.15 : 1.15))),
          );
      }
    };
    map.tabIndex = 0;
    map.addEventListener("keydown", key);
    paint();
    map.addEventListener("pointerdown", down);
    map.addEventListener("pointermove", move);
    map.addEventListener("pointerup", up);
    map.addEventListener("wheel", wheel, { passive: false });
    return () => {
      paintMap.current = null;
      layer.style.transform = initial;
      map.removeEventListener("keydown", key);
      map.removeEventListener("pointerdown", down);
      map.removeEventListener("pointermove", move);
      map.removeEventListener("pointerup", up);
      map.removeEventListener("wheel", wheel);
    };
  }, [host, view]);
  return (change: "in" | "out" | "fit") => {
    if (change === "fit") {
      position.current = { x: 0, y: 0 };
      setZoom(1);
      paintMap.current?.(1);
    } else
      setZoom((v) =>
        Math.max(0.4, Math.min(3, v * (change === "in" ? 1.15 : 1 / 1.15))),
      );
  };
}
