"use client";

import Image from "next/image";
import { useMemo, useSyncExternalStore } from "react";
import appRecords from "./discovery-apps.json";
import memoryRecords from "./discovery-memory.json";

export type AppRecord = {
  order: number;
  id: string;
  name: string;
  badge?: string;
  connected: boolean;
  purpose: string;
  description: string;
  section: string;
  category: string;
  asset: string;
  framed: boolean;
  heading: string;
  website: string;
  tags: string[];
  details: string[];
  features: string[][];
  site: string;
  docs: string;
  statusUrl: string;
  support: string;
};

export type MemoryRecord = {
  title: string;
  preview: string;
  agents: string[];
  count: number;
  date: string;
  group: string;
};

export type AppPreferences = {
  connected?: boolean;
  favorite?: boolean;
  agents?: string[];
  functions?: string[];
  readOnly?: boolean;
};

export const applications: AppRecord[] = appRecords;
export const memory: MemoryRecord[] = memoryRecords;
export const appPreferencesKey = "accordee.apps.v1";

const changeEvent = "accordee-discovery-change";

function subscribe(notify: () => void) {
  window.addEventListener(changeEvent, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("storage", notify);
  };
}

function readStore(key: string) {
  try { return localStorage.getItem(key) ?? "{}"; }
  catch { return "{}"; }
}

function parseRecord<T>(json: string): Record<string, T> {
  try {
    const data = JSON.parse(json);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

export function useLocalRecord<T>(key: string) {
  const raw = useSyncExternalStore(subscribe, () => readStore(key), () => "{}");
  const data = useMemo(() => parseRecord<T>(raw), [raw]);
  function save(id: string, value: T) {
    const current = parseRecord<T>(readStore(key));
    current[id] = value;
    try { localStorage.setItem(key, JSON.stringify(current)); } catch { return; }
    window.dispatchEvent(new Event(changeEvent));
  }
  return [data, save] as const;
}

export function AppLogo({ app, large = false }: { app: AppRecord; large?: boolean }) {
  return (
    <span className={["ac-discovery-logo", app.framed && "framed", large && "large"].filter(Boolean).join(" ")} aria-hidden="true">
      {app.asset && <Image src={app.asset} alt="" width={large ? 60 : 36} height={large ? 60 : 36} unoptimized draggable={false} />}
    </span>
  );
}
