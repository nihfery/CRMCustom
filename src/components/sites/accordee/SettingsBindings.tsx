"use client";

import { useEffect, useState, type RefObject } from "react";
import { Check } from "lucide-react";
import { ShellDialog } from "./shell-panels";
import {
  avatarSrc,
  readWorkspaceLogo,
  setWorkspaceLogo,
  navSections,
  orderedNav,
  updateShellPrefs,
  workspaceLogo,
  type ShellPrefs,
  type Theme,
} from "./shell-data";
import {
  agentSettings,
  enabledAgents,
  saveAgentSettings,
} from "./settings-agents";

const pages = [
  "/settings/general",
  "/settings/preferences",
  "/settings/sidebar",
  "/settings/ai-agents",
];
const themeGroups: Record<string, { key: keyof Theme; options: string[] }> = {
  Theme: { key: "appearance", options: ["Light", "Dark", "System"] },
  "Theme colour": {
    key: "color",
    options: ["Neutral", "Blue", "Violet", "Rose", "Orange", "Green", "Teal"],
  },
  Font: {
    key: "font",
    options: [
      "Geist Mono",
      "JetBrains Mono",
      "Source Serif 4",
      "Literata",
      "Geist",
      "Inter",
    ],
  },
  Density: { key: "density", options: ["Comfortable", "Compact"] },
  "Layout style": { key: "layout", options: ["Modern", "Classic"] },
};
const models = [
  "Auto (best for the task)",
  "Fast",
  "Balanced",
  "Deep reasoning",
];
const choices: Record<string, string[]> = {
  Currency: [
    "US dollar (USD)",
    "Euro (EUR)",
    "British pound (GBP)",
    "Australian dollar (AUD)",
    "Singapore dollar (SGD)",
  ],
  "Fiscal year start": [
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
    "November",
    "December",
  ],
  "Payment terms": ["Net 15", "Net 30", "Net 45", "Net 60"],
  "Renewal window": ["30 days", "60 days", "90 days"],
  "New owner": [
    "Veronica Han",
    "John Harry",
    "Lily Sinh Katty",
    "James Karen Baker",
  ],
  "Date format": ["Oct 27, 2026", "27 Oct 2026", "2026-10-27", "10/27/2026"],
  "Keep conversations for": ["30 days", "90 days", "1 year"],
};
type Menu = {
  label: string;
  button: HTMLButtonElement;
  options: string[];
  selected: string;
  x: number;
  y: number;
  w: number;
};
const clean = (el: Element | null) => el?.textContent?.trim() ?? "";
const label = (el: Element) => el.getAttribute("aria-label") ?? "";
const escapeFrom = (s: string) => s.replace(/^(Move |Show )/, "");
const nameOfRow = (el: Element) =>
  escapeFrom(label(el.querySelector('button[aria-label^="Move "]') ?? el));
const groupOf = (list: Element) =>
  label(list)
    .replace(/ pages$/, "")
    .replace(/^Top$/, "Main");
const choiceOf = (row: Element, options: string[]) =>
  options.find((t) => clean(row).includes(t)) || "";
const setChecked = (
  el: HTMLElement,
  value: boolean,
  attribute = "aria-checked",
) => {
  el.setAttribute(attribute, String(value));
  el.dataset.localChecked = String(value);
};
const all = <T extends HTMLElement = HTMLElement>(
  scope: Element,
  query: string,
) => Array.from(scope.querySelectorAll<T>(query));

function syncSidebar(root: HTMLElement, prefs: ShellPrefs) {
  for (const list of all(root, "ul[data-setting]")) {
    const section = groupOf(list),
      names = orderedNav(section, prefs).map((item) => item.name);
    const rows = all(list, ":scope > li");
    rows.forEach((row) => {
      const button = row.querySelector<HTMLButtonElement>('[role="switch"]');
      if (button) setChecked(button, !prefs.hidden.includes(nameOfRow(row)));
      row.draggable = true;
      row.style.opacity = prefs.hidden.includes(nameOfRow(row)) ? ".55" : "";
    });
    const sorted = [...rows].sort(
      (a, b) => names.indexOf(nameOfRow(a)) - names.indexOf(nameOfRow(b)),
    );
    if (sorted.some((r, i) => r !== rows[i]))
      sorted.forEach((row) => list.append(row));
  }
  for (const box of all<HTMLInputElement>(
    root,
    'input[aria-label$=" group name"]',
  )) {
    const original = label(box).replace(/ group name$/, "");
    if (box !== document.activeElement)
      box.value = prefs.groupNames[original] || original;
    const heading = box.closest("section")?.querySelector("h2");
    if (heading) heading.textContent = prefs.groupNames[original] || original;
  }
  for (const sw of all(root, '[role="switch"]')) {
    if (label(sw) === "Show counts") setChecked(sw, prefs.counts);
    if (label(sw) === "Shortcut hints") setChecked(sw, prefs.shortcuts);
  }
  const preview = root.querySelector<HTMLElement>(
    'aside[aria-label="Sidebar preview"]',
  );
  if (!preview) return;
  preview.dataset.counts = String(prefs.counts);
  preview.dataset.shortcuts = String(prefs.shortcuts);
  for (const [i, section] of navSections.entries()) {
    const group = preview.lastElementChild?.children[i + 1];
    if (!group) continue;
    const header = group.querySelector<HTMLElement>(":scope > span");
    if (header)
      header.textContent = prefs.groupNames[section.name] || section.name;
    const rows = all(group, ":scope > div");
    const name = (row: Element) => clean(row.querySelector("span"));
    const order = orderedNav(section.name, prefs).map((item) => item.name);
    const sorted = [...rows].sort(
      (a, b) => order.indexOf(name(a)) - order.indexOf(name(b)),
    );
    if (sorted.some((r, j) => r !== rows[j]))
      sorted.forEach((row) => group.append(row));
    rows.forEach((row) => {
      row.hidden = prefs.hidden.includes(name(row));
    });
  }
}

function syncAgent(section: HTMLElement) {
  const agent = agentSettings(section),
    on = enabledAgents().some((a) => a.id === agent.id);
  const toggle = section.querySelector<HTMLElement>('[role="switch"]');
  if (toggle) setChecked(toggle, on);
  const button = section.querySelector<HTMLButtonElement>(
    "button[aria-expanded]",
  );
  const panel = section.children[1] as HTMLElement | undefined;
  if (!button || !panel) return;
  const expanded =
    section.dataset.localExpanded ?? button.getAttribute("aria-expanded");
  button.setAttribute("aria-expanded", expanded || "false");
  panel.style.gridTemplateRows = expanded === "true" ? "1fr" : "0fr";
  panel.style.opacity = expanded === "true" ? "1" : "0";
  panel.inert = expanded !== "true";
  const arrow = button.querySelector<SVGElement>("svg:last-child");
  if (arrow)
    arrow.style.transform = expanded === "true" ? "rotate(180deg)" : "";
  const model = section.querySelector<HTMLElement>('[role="combobox"] span');
  if (model)
    model.textContent =
      agent.model === "Auto" || !agent.model ? models[0] : agent.model;
  const summary = button.querySelector("span.truncate");
  if (summary)
    summary.textContent = [
      agent.role,
      agent.model || "Auto",
      (agent.context?.length ?? 0) + " data sources",
    ].join(" · ");
  const text = section.querySelector("textarea");
  if (text && text !== document.activeElement)
    text.value = agent.instructions ?? "";
  all(section, "button[aria-pressed]").forEach((b) => {
    setChecked(
      b,
      b.closest('[role="group"]')
        ? clean(b).toLowerCase() === agent.tone?.toLowerCase()
        : !!agent.context?.includes(clean(b)),
      "aria-pressed",
    );
  });
}

// These pages retain the captured form markup. Bind its native inputs and
// controls to the same local models used by the navigation and agent editor.
export function SettingsBindings({
  root,
  path,
  prefs,
}: {
  root: RefObject<HTMLElement | null>;
  path: string;
  prefs: ShellPrefs;
}) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [clear, setClear] = useState(false);
  const [changes, refresh] = useState(0);
  useEffect(() => {
    const main = root.current;
    if (!main || !pages.includes(path)) return;
    const sync = () => {
      if (path === "/settings/sidebar") syncSidebar(main, prefs);
      if (path === "/settings/preferences") {
        for (const group of all(main, '[role="radiogroup"]')) {
          const theme = themeGroups[label(group)];
          if (theme)
            for (const opt of all(group, '[role="radio"]'))
              setChecked(
                opt,
                choiceOf(opt, theme.options) === prefs.theme[theme.key],
              );
        }
        const motion = main.querySelector<HTMLElement>(
          '[aria-label="Reduce motion"]',
        );
        if (motion) setChecked(motion, prefs.reduceMotion);
      }
      if (path === "/settings/general") {
        const input = main.querySelector<HTMLInputElement>("#workspace-name");
        if (input && input !== document.activeElement)
          input.value = prefs.workspace;
        const handle = main.querySelector<HTMLInputElement>("#workspace-url");
        const profile = prefs.profiles[prefs.workspace];
        if (handle && handle !== document.activeElement && profile)
          handle.value = profile.handle;
        const logo = workspaceLogo(prefs, prefs.workspace);
        for (const button of all(
          main,
          '[role="radio"][aria-label="Logo colour"]',
        )) {
          const match = button.className.match(/avatar-(\d+)/);
          if (!match) continue;
          const file = "a" + match[1];
          button.style.backgroundImage =
            'url("/sites/accordee/shell/' + file + '.jpg")';
          button.style.backgroundSize = "cover";
          setChecked(button, file === logo);
        }
        const preview = main.querySelector<HTMLElement>(
          '[data-setting="logo"] .size-10',
        );
        if (preview) {
          preview.style.backgroundImage = 'url("' + avatarSrc(logo) + '")';
          preview.style.backgroundSize = "cover";
          preview.textContent = prefs.workspace.charAt(0).toUpperCase();
        }
      }
      for (const combo of all(main, 'button[role="combobox"]')) {
        const key = label(combo),
          text = combo.querySelector("span");
        if (!text || key.endsWith(" model")) continue;
        if (prefs.formats[key]) text.textContent = prefs.formats[key];
      }
      const sample = main.querySelector('[data-setting="date-format"] p span');
      if (sample && prefs.formats["Date format"])
        sample.textContent = prefs.formats["Date format"];
      for (const section of all(main, 'section[data-setting^="agent-"]'))
        syncAgent(section);
    };
    sync();
    const frame = requestAnimationFrame(sync);
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const press = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>("button")
          : null;
      if (!target) return;
      const a = label(target),
        role = target.getAttribute("role"),
        grp = target.closest('[role="radiogroup"]');
      if (role === "combobox") {
        const options =
          choices[a] ?? (a.endsWith(" model") ? models : undefined);
        if (!options) return;
        stop(event);
        const rect = target.getBoundingClientRect();
        target.setAttribute("aria-expanded", "true");
        const height = Math.min(270, options.length * 32 + 12);
        setMenu({
          label: a,
          options,
          button: target,
          selected: clean(target.querySelector("span")),
          x: Math.max(
            4,
            Math.min(
              rect.left,
              window.innerWidth - Math.max(rect.width, 174) - 4,
            ),
          ),
          y:
            rect.bottom + height < window.innerHeight
              ? rect.bottom + 4
              : Math.max(4, rect.top - height - 4),
          w: Math.max(174, rect.width),
        });
        return;
      }
      if (grp && role === "radio") {
        const theme = themeGroups[label(grp)];
        if (theme) {
          stop(event);
          updateShellPrefs({
            theme: {
              ...prefs.theme,
              [theme.key]: choiceOf(target, theme.options),
            },
          });
          return;
        }
        if (a === "Logo colour") {
          const id = target.className.match(/avatar-(\d+)/)?.[1];
          if (id) {
            stop(event);
            setWorkspaceLogo(prefs.workspace, "a" + id);
          }
          return;
        }
      }
      if (a === "Reduce motion") {
        stop(event);
        updateShellPrefs({ reduceMotion: !prefs.reduceMotion });
        return;
      }
      if (path === "/settings/sidebar") {
        if (role === "switch") {
          stop(event);
          if (a === "Show counts") updateShellPrefs({ counts: !prefs.counts });
          else if (a === "Shortcut hints")
            updateShellPrefs({ shortcuts: !prefs.shortcuts });
          else {
            const page = escapeFrom(a);
            updateShellPrefs({
              hidden: prefs.hidden.includes(page)
                ? prefs.hidden.filter((x) => x !== page)
                : [...prefs.hidden, page],
            });
          }
          return;
        }
        if (clean(target) === "Reset") {
          stop(event);
          updateShellPrefs({
            hidden: [],
            order: {},
            groupNames: {},
            counts: true,
            shortcuts: true,
          });
          return;
        }
      }
      const section = target.closest<HTMLElement>(
        'section[data-setting^="agent-"]',
      );
      if (section) {
        const agent = agentSettings(section),
          on = enabledAgents().some((item) => item.id === agent.id);
        if (role === "switch") {
          stop(event);
          if (agent.id !== "rune") saveAgentSettings(agent, !on);
        } else if (target.hasAttribute("aria-expanded")) {
          stop(event);
          section.dataset.localExpanded = String(
            target.getAttribute("aria-expanded") !== "true",
          );
        } else if (target.hasAttribute("aria-pressed")) {
          stop(event);
          const name = clean(target);
          if (target.closest('[role="group"]'))
            agent.tone = name.slice(0, 1).toUpperCase() + name.slice(1);
          else
            agent.context = (agent.context ?? []).includes(name)
              ? agent.context?.filter((v) => v !== name)
              : [...(agent.context ?? []), name];
          saveAgentSettings(agent, on);
        } else return;
        refresh((n) => n + 1);
        return;
      }
      if (clean(target) === "Clear history") {
        stop(event);
        setClear(true);
      }
    };
    const input = async (event: Event) => {
      const field = event.target;
      if (!(
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement
      ))
        return;
      if (field instanceof HTMLInputElement && field.id === "workspace-logo-file") {
        const file = field.files?.[0];
        if (!file) return;
        const logo = await readWorkspaceLogo(file).catch(() => "");
        if (field.files?.[0] !== file) return;
        field.setCustomValidity(logo ? "" : "Choose a PNG, JPEG or GIF under 10 MB.");
        if (logo) setWorkspaceLogo(prefs.workspace, logo);
        else field.reportValidity();
        return;
      }
      if (field.id === "workspace-name") {
        const name = field.value.trim();
        if (!name || name === prefs.workspace) return;
        updateShellPrefs({
          workspace: name,
          workspaces: prefs.workspaces.map((w) =>
            w === prefs.workspace ? name : w,
          ),
          logos: {
            ...prefs.logos,
            [name]: workspaceLogo(prefs, prefs.workspace),
          },
          profiles: {
            ...prefs.profiles,
            ...(prefs.profiles[prefs.workspace]
              ? { [name]: prefs.profiles[prefs.workspace] }
              : {}),
          },
        });
        return;
      }
      if (label(field).endsWith(" group name")) {
        const group = label(field).replace(/ group name$/, "");
        updateShellPrefs({
          groupNames: { ...prefs.groupNames, [group]: field.value },
        });
        return;
      }
      if (field.id === "workspace-url" && field.value.trim()) {
        const profile = prefs.profiles[prefs.workspace] || {
          country: "United States",
          focus: [],
          invites: [],
          apps: [],
        };
        updateShellPrefs({
          profiles: {
            ...prefs.profiles,
            [prefs.workspace]: { ...profile, handle: field.value.trim() },
          },
        });
        return;
      }
      const section = field.closest<HTMLElement>(
        'section[data-setting^="agent-"]',
      );
      if (section && field instanceof HTMLTextAreaElement) {
        const agent = agentSettings(section);
        saveAgentSettings(
          { ...agent, instructions: field.value },
          enabledAgents().some((v) => v.id === agent.id),
        );
      }
    };
    const move = (list: Element, from: string, to: string) => {
      if (!from || !to || from === to) return;
      const group = groupOf(list),
        order = Array.from(list.children).map(nameOfRow);
      if (!order.includes(from) || !order.includes(to)) return;
      const index = order.indexOf(to);
      order.splice(order.indexOf(from), 1);
      order.splice(index, 0, from);
      updateShellPrefs({ order: { ...prefs.order, [group]: order } });
    };
    const direction = (event: KeyboardEvent) => {
      const el =
        event.target instanceof Element
          ? event.target.closest('[aria-label^="Move "]')
          : null;
      if (!el || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
      const row = el.closest("li"),
        next =
          event.key === "ArrowUp"
            ? row?.previousElementSibling
            : row?.nextElementSibling;
      if (row && next && row.parentElement) {
        stop(event);
        move(row.parentElement, nameOfRow(row), nameOfRow(next));
        (el as HTMLElement).focus();
      }
    };
    const drag = (event: DragEvent) => {
      const row =
        event.target instanceof Element
          ? event.target.closest("li[draggable]")
          : null;
      if (row) event.dataTransfer?.setData("text/plain", nameOfRow(row));
    };
    const over = (event: DragEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("ul[data-setting]")
      )
        event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      const row =
        event.target instanceof Element
          ? event.target.closest("li[draggable]")
          : null;
      if (row?.parentElement) {
        stop(event);
        move(
          row.parentElement,
          event.dataTransfer?.getData("text/plain") ?? "",
          nameOfRow(row),
        );
      }
    };
    main.addEventListener("click", press, true);
    main.addEventListener("input", input);
    main.addEventListener("keydown", direction);
    main.addEventListener("dragstart", drag);
    main.addEventListener("dragover", over);
    main.addEventListener("drop", drop);
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener("click", press, true);
      main.removeEventListener("input", input);
      main.removeEventListener("keydown", direction);
      main.removeEventListener("dragstart", drag);
      main.removeEventListener("dragover", over);
      main.removeEventListener("drop", drop);
    };
  }, [root, path, prefs, changes]);
  const closeMenu = () => {
    if (menu) {
      menu.button.setAttribute("aria-expanded", "false");
      menu.button.focus();
    }
    setMenu(null);
  };
  useEffect(() => {
    if (!menu) return;
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        menu.button.setAttribute("aria-expanded", "false");
        menu.button.focus();
        setMenu(null);
      }
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [menu]);
  const choose = (value: string) => {
    if (!menu) return;
    const section = menu.button.closest<HTMLElement>(
      'section[data-setting^="agent-"]',
    );
    if (section) {
      const agent = agentSettings(section);
      saveAgentSettings(
        { ...agent, model: value === models[0] ? "Auto" : value },
        enabledAgents().some((a) => a.id === agent.id),
      );
      refresh((n) => n + 1);
    } else
      updateShellPrefs({ formats: { ...prefs.formats, [menu.label]: value } });
    closeMenu();
  };
  return (
    <>
      {menu && (
        <div className="ac-settings-choice-layer">
          <button aria-label="Dismiss options" onClick={closeMenu} />
          <div
            role="listbox"
            aria-label={menu.label}
            style={{ left: menu.x, top: menu.y, width: menu.w }}
          >
            {menu.options.map((v, i) => (
              <button
                role="option"
                key={v}
                aria-selected={v === menu.selected}
                autoFocus={v === menu.selected || (!menu.selected && i === 0)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                  e.preventDefault();
                  const list = Array.from(
                    e.currentTarget.parentElement!.children,
                  ) as HTMLButtonElement[];
                  list[
                    (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) %
                      list.length
                  ].focus();
                }}
                onClick={() => choose(v)}
              >
                {v}
                {v === menu.selected && <Check size={14} />}
              </button>
            ))}
          </div>
        </div>
      )}
      {clear && (
        <ShellDialog
          title="Clear conversation history"
          subtitle="Clear saved conversations from this workspace?"
          onClose={() => setClear(false)}
          footer={
            <>
              <button onClick={() => setClear(false)}>Cancel</button>
              <button
                className="ac-shell-primary"
                onClick={() => {
                  try {
                    localStorage.setItem("accordee-local:history", "[]");
                  } catch {}
                  setClear(false);
                }}
              >
                Clear history
              </button>
            </>
          }
        >
          {null}
        </ShellDialog>
      )}
    </>
  );
}
