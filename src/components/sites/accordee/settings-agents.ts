"use client";

import { useMemo, useSyncExternalStore } from "react";
import { defaultAgents, type Agent } from "./shared";

const activeKey = "accordee-local:agents";
const archiveKey = "accordee-local:disabled-agents";
const changes = "accordee:agents-changed";

function parseAgents(raw: string | null, fallback: Agent[]) {
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (
      Array.isArray(parsed) &&
      parsed.every(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          typeof item.color === "string",
      )
    )
      return parsed as Agent[];
  } catch {}
  return fallback;
}
function raw(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function enabledAgents() {
  return parseAgents(raw(activeKey), defaultAgents);
}
export function useEnabledAgents() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => raw(activeKey),
    () => null,
  );
  return useMemo(() => parseAgents(snapshot, defaultAgents), [snapshot]);
}
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener(changes, fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener(changes, fn);
  };
}

export function agentSettings(section: HTMLElement): Agent {
  const id = (section.dataset.setting ?? "").replace(/^agent-/, "");
  const name = section.getAttribute("aria-label") || id;
  const seed = defaultAgents.find((a) => a.id === id);
  const existing =
    enabledAgents().find((a) => a.id === id) ??
    parseAgents(raw(archiveKey), []).find((a) => a.id === id);
  const subtitle =
    section.querySelector("button[aria-expanded] span.truncate")?.textContent ??
    "";
  const [role, model] = subtitle.split(" · ");
  const toneLabel =
    section.querySelector('[role="group"] [aria-pressed="true"]')
      ?.textContent || "friendly";
  const tone = toneLabel.slice(0, 1).toUpperCase() + toneLabel.slice(1);
  const context = Array.from(
    section.querySelectorAll('button[aria-pressed="true"]'),
  )
    .filter((b) => !b.closest('[role="group"]'))
    .map((b) => b.textContent || "");
  return {
    id,
    name,
    color: seed?.color || id,
    role,
    model: model || "Auto",
    tone,
    instructions: section.querySelector("textarea")?.defaultValue,
    context,
    ...existing,
  };
}
export function saveAgentSettings(agent: Agent, enabled: boolean) {
  const active = enabledAgents(),
    archived = parseAgents(raw(archiveKey), []);
  const merge = (list: Agent[], keep: boolean) =>
    !keep
      ? list.filter((a) => a.id !== agent.id)
      : list.some((a) => a.id === agent.id)
        ? list.map((a) => (a.id === agent.id ? agent : a))
        : [...list, agent];
  try {
    localStorage.setItem(activeKey, JSON.stringify(merge(active, enabled)));
    localStorage.setItem(archiveKey, JSON.stringify(merge(archived, !enabled)));
  } catch {}
  window.dispatchEvent(new Event(changes));
}
