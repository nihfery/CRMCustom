"use client";

import { useEffect, useState } from "react";
import type { LocalRecord } from "./catalog-types";
import type { Task } from "./task-model";

const mailKey = "accordee-local:mailbox:v1";
const messageKey = "accordee-local:messages:v1";
const noticeKey = "accordee-local:notification-read:v1";
const tasksKey = "accordee-local:task-updates:v1";
const customTasksKey = "accordee.records:/tasks";
const keys = new Set([mailKey, messageKey, noticeKey, tasksKey, customTasksKey]);
const eventName = "accordee:badge-data-changed";

export function notifyBadgeChange(key: string) {
  if (keys.has(key)) queueMicrotask(() => window.dispatchEvent(new Event(eventName)));
}

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function markConversationNotificationRead(threadId: string) {
  const { default: notes } = await import("./inbox-samples.json");
  const ids = notes.flatMap((item, i) => (item.target === "/messages#" + threadId ? [String(i)] : []));
  if (!ids.length) return;
  try {
    const state = read<Record<string, boolean>>(noticeKey) || {};
    if (ids.every((id) => state[id] === false)) return;
    for (const id of ids) state[id] = false;
    localStorage.setItem(noticeKey, JSON.stringify(state));
    notifyBadgeChange(noticeKey);
  } catch {
    /* Read state remains available in the current conversation. */
  }
}

async function badgeCounts() {
  const result: Record<string, number> = {};
  const mail = read<{ rows: { id: string; unread: boolean }[]; folders: { Inbox: string[] } }>(mailKey);
  if (mail?.folders?.Inbox && mail.rows) {
    const ids = new Set(mail.folders.Inbox);
    result["/emails"] = mail.rows.filter((row) => row.unread && ids.has(row.id)).length;
  }
  const messages = read<{ unread: boolean }[]>(messageKey);
  if (Array.isArray(messages)) result["/messages"] = messages.filter((row) => row.unread).length;
  const notifications = read<Record<string, boolean>>(noticeKey);
  if (notifications) {
    const { default: samples } = await import("./inbox-samples.json");
    result["/inbox"] = samples.filter((row, i) => notifications[String(i)] ?? row.unread).length;
  }
  const tasks = read<Record<string, Task>>(tasksKey);
  const custom = read<LocalRecord[]>(customTasksKey);
  if (tasks || custom) {
    const [{ default: samples }, { fromRecord, sampleTask, savedTask }] = await Promise.all([
      import("./task-samples.json"),
      import("./task-model"),
    ]);
    const all = [
      ...samples.map((row) => savedTask(tasks?.[row.id] ?? sampleTask(row))),
      ...(custom || []).map(fromRecord),
    ];
    result["/tasks"] = all.filter(
      (row) => !row.done && !row.deleted && (row.group === "Overdue" || row.group === "Today"),
    ).length;
  }
  return result;
}

export function useWorkspaceBadges() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let version = 0;
    function refresh() {
      const current = ++version;
      void badgeCounts()
        .then((value) => {
          if (current === version) setCounts(value);
        })
        .catch(() => {});
    }
    function storage(event: StorageEvent) {
      if (!event.key || keys.has(event.key)) refresh();
    }
    refresh();
    window.addEventListener(eventName, refresh);
    window.addEventListener("storage", storage);
    return () => {
      version++;
      window.removeEventListener(eventName, refresh);
      window.removeEventListener("storage", storage);
    };
  }, []);
  return counts;
}
