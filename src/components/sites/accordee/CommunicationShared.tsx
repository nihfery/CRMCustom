"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, Search, X } from "lucide-react";
import { assetRoot } from "./shared";
import { readLocalRecords, type LocalRecord } from "./catalog-types";
import { notifyBadgeChange } from "./workspace-badges";

export type Letter = {
  sender: string;
  addr?: string;
  to?: string;
  date: string;
  avatar: string;
  body: string;
  group?: string | null;
  files?: string[];
  audio?: string;
};
export type CommThread = {
  id: string;
  group: string;
  sender: string;
  time: string;
  subject: string;
  preview: string;
  company: string;
  badge: string;
  starred: boolean;
  unread: boolean;
  files: boolean;
  avatar: string;
  mesh: string;
  people?: string;
  address?: string;
  detailTitle?: string;
  links: { text: string; url: string; title?: string }[];
  letters: Letter[];
};
export type ThreadAction = "star" | "unread" | "archive" | "delete";

export function addRelatedRecord(
  path: "/tasks" | "/helpdesk",
  title: string,
  fields: LocalRecord["fields"],
) {
  const record = { id: "local-" + crypto.randomUUID(), title, fields };
  const saved = readLocalRecords(path);
  localStorage.setItem("accordee.records:" + path, JSON.stringify([record, ...saved]));
  notifyBadgeChange("accordee.records:" + path);
  return record.id;
}

export function CommAvatar({ value, size = 24 }: { value: string; size?: number }) {
  const mesh = value.startsWith("mesh-");
  const name = mesh ? value.replace("mesh-", "") : (value || "avatar-03").replace("avatar-", "a");
  return (
    <Image
      className={mesh ? "ac-comm-mesh" : "ac-comm-avatar"}
      src={`${assetRoot}/${mesh ? "chat" : "communications"}/${name}.jpg`}
      alt=""
      width={size}
      height={size}
      unoptimized
    />
  );
}

export function useCommStorage<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(initial);
  useEffect(() => {
    let active = true;
    const read = () => {
      try {
        const raw = localStorage.getItem(key);
        if (raw && active) setState(JSON.parse(raw) as T);
      } catch {
        /* Storage can be disabled. */
      }
    };
    queueMicrotask(read);
    function storage(event: StorageEvent) {
      if (event.key === key) read();
    }
    window.addEventListener("storage", storage);
    return () => {
      active = false;
      window.removeEventListener("storage", storage);
    };
  }, [key]);
  const update = useCallback(
    (transform: (current: T) => T) => {
      setState((current) => {
        const next = transform(current);
        try {
          localStorage.setItem(key, JSON.stringify(next));
          notifyBadgeChange(key);
        } catch {
          /* Editing still works in memory. */
        }
        return next;
      });
    },
    [key],
  );
  return [state, update] as const;
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="ac-comm-search">
      <Search size={16} />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
export function BackToList({ label = "Back", onClick }: { label?: string; onClick: () => void }) {
  return (
    <div className="ac-comm-back">
      <button type="button" onClick={onClick}>
        <ChevronLeft size={14} />
        {label}
      </button>
    </div>
  );
}
export function CommHandle({ width, setWidth }: { width: number; setWidth: (w: number) => void }) {
  return (
    <div
      className="ac-comm-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize thread list"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          setWidth(Math.max(260, Math.min(640, width + (e.key === "ArrowLeft" ? -12 : 12))));
        }
      }}
      onPointerDown={(event) => {
        const from = event.clientX,
          node = event.currentTarget;
        node.setPointerCapture(event.pointerId);
        const move = (e: PointerEvent) =>
          setWidth(Math.max(260, Math.min(640, width + e.clientX - from)));
        function stop() {
          node.removeEventListener("pointermove", move);
          node.removeEventListener("lostpointercapture", stop);
        }
        node.addEventListener("pointermove", move);
        node.addEventListener("lostpointercapture", stop);
      }}
    />
  );
}
export function paneStyle(width: number): CSSProperties {
  return { "--ac-comm-width": `${width}px` } as CSSProperties;
}

export function CommDialog({
  title,
  onClose,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    const frame = requestAnimationFrame(() =>
      (
        ref.current?.querySelector<HTMLElement>('input:not([type="file"]), textarea, button') ??
        ref.current
      )?.focus(),
    );
    return () => {
      cancelAnimationFrame(frame);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return (
    <div
      className={`ac-comm-dialog-layer ${className}`}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="ac-comm-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
          if (event.key !== "Tab") return;
          const focusable = Array.from(
            ref.current?.querySelectorAll<HTMLElement>(
              'input:not([hidden]), textarea, select, button:not(:disabled), [tabindex="0"]',
            ) ?? [],
          ).filter((node) => node.clientWidth);
          const first = focusable[0],
            last = focusable.at(-1);
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          }
          if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <header>
          <strong>{title}</strong>
          <button type="button" aria-label="Close" className="ac-comm-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function localTime() {
  return new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
