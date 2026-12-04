"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckCheck,
  Columns3,
  EllipsisVertical,
  LayoutGrid,
  List,
  Plus,
  Settings2,
  X,
} from "lucide-react";
import { ChatPopover } from "./ChatPopover";
import { CommAvatar, CommDialog, SearchBox, useCommStorage } from "./CommunicationShared";
import { asRecord, dueOrder, fromRecord, moveDue, sampleTask, savedTask, type Task } from "./task-model";
import { TaskEditor } from "./TaskEditor";
import { downloadCsv, type LocalRecord } from "./catalog-types";
import taskData from "./task-samples.json";

const dates = ["Overdue", "Today", "This week", "Later"];
const tabs = ["Open", "Due now", "Upcoming", "Done"] as const;
type Tab = (typeof tabs)[number];
type Layout = "Cards" | "Kanban" | "Table";
type Group = "Due date" | "Owner" | "Priority" | "None";
const original = taskData.map(sampleTask);
const modes = [
  ["Cards", LayoutGrid],
  ["Kanban", Columns3],
  ["Table", List],
] as const;

function matches(task: Task, tab: Tab) {
  if (tab === "Done") return task.done;
  if (task.done) return false;
  if (tab === "Open") return true;
  const due = task.group === "Overdue" || task.group === "Today";
  return tab === "Due now" ? due : !due;
}

function TaskItem({
  task,
  layout,
  toggle,
  edit,
  remove,
  priority,
  reschedule,
}: {
  task: Task;
  layout: Layout;
  toggle: () => void;
  edit: () => void;
  remove: () => void;
  priority: () => void;
  reschedule: (days: number) => void;
}) {
  const [options, setOptions] = useState(false);
  const { title, done } = task;
  const check = (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`Mark "${title}" ${done ? "not done" : "done"}`}
      className="ac-task-check"
      onClick={toggle}
    >
      {done && <Check size={12} />}
    </button>
  );
  const menu = (
    <ChatPopover
      label="Task options"
      open={options}
      onOpenChange={setOptions}
      trigger={
        <button type="button" className="ac-task-menu" aria-label={`Options for "${title}"`}>
          <EllipsisVertical size={16} />
        </button>
      }
    >
      <button
        className="ac-chat-simple-option"
        onClick={() => {
          setOptions(false);
          toggle();
        }}
      >
        {done ? "Mark as not done" : "Mark as done"}
      </button>
      {task.url && (
        <Link prefetch={false} className="ac-chat-simple-option" href={task.url}>
          Open{" "}
          {task.url.match(/(?:INV|CT|QT|LD)-[\d-]+/)?.[0] || task.related.replace(/^Customer · /, "")}
        </Link>
      )}
      {[
        ["Move to tomorrow", () => reschedule(1)],
        ["Move to next week", () => reschedule(7)],
        ["Edit task", edit],
        [task.priority ? "Clear priority" : "Mark high priority", priority],
        ["Delete task", remove],
      ].map(([label, action]) => (
        <button
          key={String(label)}
          className="ac-chat-simple-option"
          onClick={() => {
            setOptions(false);
            if (typeof action === "function") action();
          }}
        >
          {String(label)}
        </button>
      ))}
    </ChatPopover>
  );
  const related = task.url ? (
    <Link prefetch={false} className="ac-task-related" title={task.related} href={task.url}>
      {task.related}
    </Link>
  ) : (
    <span className="ac-task-related">{task.related || "—"}</span>
  );
  const due = (
    <span className="ac-task-due" data-group={done ? "Done" : task.group}>
      <CalendarDays size={16} />
      {task.due}
    </span>
  );
  const high = task.priority && <span className="ac-task-priority">{task.priority}</span>;
  const owner = (
    <span className="ac-task-owner">
      <CommAvatar size={18} value={task.avatar} />
      {task.owner}
    </span>
  );
  const heading = (
    <button type="button" onClick={edit} className="ac-task-title">
      {title}
    </button>
  );
  return layout === "Table" ? (
    <tr data-done={done}>
      <td>{check}</td>
      <td>{heading}</td>
      <td>{related}</td>
      <td>{due}</td>
      <td>{high}</td>
      <td>{owner}</td>
      <td>{menu}</td>
    </tr>
  ) : (
    <li className="ac-task-card" data-done={done}>
      <div className="ac-task-card-head">
        {check}
        {heading}
        {menu}
      </div>
      {related}
      <div className="ac-task-card-meta">
        {due}
        {high}
      </div>
      {owner}
    </li>
  );
}

export function TaskBoard() {
  const [overrides, changeOverrides] = useCommStorage<Record<string, Task>>(
    "accordee-local:task-updates:v1",
    {},
  );
  const [custom, changeCustom] = useCommStorage<LocalRecord[]>("accordee.records:/tasks", []);
  const [preferences, changePreferences] = useCommStorage<{ layout: Layout; group: Group }>(
    "accordee-local:task-view:v1",
    { layout: "Cards", group: "Due date" },
  );
  const [tab, setTab] = useState<Tab>("Open");
  const [owner, setOwner] = useState("Everyone");
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [settings, setSettings] = useState(false);
  const [sort, setSort] = useState("None");
  const [editor, setEditor] = useState<Task | "new" | null>(null);
  const [remove, setRemove] = useState<Task | null>(null);
  const initialized = useRef("");
  const all = [
    ...custom.map(fromRecord),
    ...original.map((record) => savedTask(overrides[record.id] ?? record)),
  ].filter((row) => !row.deleted);
  const mine = all.filter((task) => owner !== "Mine" || task.owner === "Jane Moore");
  const counts = Object.fromEntries(
    tabs.map((item) => [item, mine.filter((task) => matches(task, item)).length]),
  );
  const visible = mine.filter(
    (task) =>
      matches(task, tab) &&
      [task.title, task.owner, task.due, task.related, task.priority]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  if (sort !== "None")
    visible.sort((a, b) => {
      if (sort === "Due date") return dueOrder(a) - dueOrder(b);
      if (sort === "Priority") return Number(Boolean(b.priority)) - Number(Boolean(a.priority));
      return (sort === "Owner" ? a.owner : a.title).localeCompare(sort === "Owner" ? b.owner : b.title);
    });
  const { layout, group } = preferences;
  const grouping = group === "Due date" && tab === "Done" ? "None" : group;
  const getSection = (task: Task) =>
    grouping === "Due date"
      ? task.group
      : grouping === "Owner"
        ? task.owner
        : grouping === "Priority"
          ? task.priority || "Normal"
          : "";
  const names = grouping === "Due date" ? dates : [...new Set(visible.map(getSection))];
  const sections = names
    .map((name) => ({ name, rows: visible.filter((task) => getSection(task) === name) }))
    .filter((group) => group.rows.length);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const target = params.get("open") || params.get("record");
    if (target && target !== initialized.current) {
      const row =
        custom.map(fromRecord).find((item) => item.id === target) ||
        overrides[target] ||
        original.find((item) => item.id === target);
      if (row) {
        initialized.current = target;
        queueMicrotask(() => setEditor(row));
      }
    }
  }, [custom, overrides]);
  function save(task: Task) {
    if (task.id.startsWith("local-"))
      changeCustom((records) =>
        task.deleted
          ? records.filter((r) => r.id !== task.id)
          : [asRecord(task), ...records.filter((r) => r.id !== task.id)],
      );
    else changeOverrides((records) => ({ ...records, [task.id]: task }));
  }
  function renderItem(task: Task) {
    return (
      <TaskItem
        key={task.id}
        task={task}
        layout={layout}
        toggle={() => save({ ...task, done: !task.done })}
        edit={() => setEditor(task)}
        remove={() => setRemove(task)}
        priority={() => save({ ...task, priority: task.priority ? "" : "High" })}
        reschedule={(days) => save(moveDue(task, days))}
      />
    );
  }
  return (
    <div className="ac-worklist ac-tasks">
      <div className="ac-list-toolbar">
        <div className="ac-list-tabs" role="tablist" aria-label="Task status">
          {tabs.map((label) => (
            <button
              key={label}
              className="ac-comm-tab"
              role="tab"
              aria-selected={tab === label}
              onClick={() => setTab(label)}
            >
              {label}
              <small>{counts[label]}</small>
            </button>
          ))}
        </div>
        <div className="ac-list-tools">
          <div className="ac-task-switch ac-task-owner-switch">
            {["Everyone", "Mine"].map((name) => (
              <button aria-pressed={owner === name} onClick={() => setOwner(name)} key={name}>
                {name}
              </button>
            ))}
          </div>
          <div className="ac-task-switch ac-task-layout-switch">
            {modes.map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={layout === name}
                aria-label={name + " view"}
                title={name + " view"}
                onClick={() => changePreferences((state) => ({ ...state, layout: name }))}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ac-comm-plain ac-task-config"
            aria-label="Edit view"
            onClick={() => setSettings(true)}
          >
            <Settings2 size={16} />
            <span>Edit View</span>
          </button>
          <button
            type="button"
            className="ac-comm-btn ac-comm-black ac-new-task"
            aria-label="New task"
            title="New task"
            onClick={() => setEditor("new")}
          >
            <Plus size={16} />
            <span>New task</span>
          </button>
        </div>
      </div>
      {showSearch && (
        <div className="ac-task-search">
          <SearchBox placeholder="Search tasks" label="Filter tasks" value={query} onChange={setQuery} />
          <button
            className="ac-comm-icon"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setShowSearch(false);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="ac-list-scroll">
        <div className={`ac-task-groups ac-layout-${layout.toLowerCase()}`}>
          {sections.map(({ name, rows }) => (
            <section key={name} aria-label={name || tab}>
              {name && (
                <h3 className="ac-task-group-label" data-overdue={name === "Overdue"}>
                  <span>{name}</span>
                  <small>{rows.length}</small>
                </h3>
              )}
              {layout === "Table" ? (
                <div className="ac-task-table-wrap">
                  <table className="ac-task-table">
                    <thead>
                      <tr>
                        <th aria-label="Status" />
                        <th>Task</th>
                        <th>Linked to</th>
                        <th>Due</th>
                        <th>Priority</th>
                        <th>Owner</th>
                        <th aria-label="Options" />
                      </tr>
                    </thead>
                    <tbody>{rows.map(renderItem)}</tbody>
                  </table>
                </div>
              ) : (
                <ul className="ac-task-cards">{rows.map(renderItem)}</ul>
              )}
            </section>
          ))}
          {!sections.length && (
            <div className="ac-worklist-empty">
              <CheckCheck size={24} />
              <p>{query ? "No tasks match your search" : "No tasks here"}</p>
            </div>
          )}
        </div>
      </div>
      {settings && (
        <CommDialog title="Manage View" className="ac-task-settings" onClose={() => setSettings(false)}>
          <div className="ac-comm-dialog-content">
            <label>
              Layout
              <select
                aria-label="Layout"
                value={layout}
                onChange={(e) =>
                  changePreferences((value) => ({ ...value, layout: e.target.value as Layout }))
                }
              >
                {modes.map(([name]) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <button
              className="ac-comm-btn"
              onClick={() => void navigator.clipboard?.writeText(location.href)}
            >
              Copy Link
            </button>
            <label>
              Filter
              <select aria-label="Filter" value={tab} onChange={(e) => setTab(e.target.value as Tab)}>
                {tabs.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Sort
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                {["None", "Due date", "Task", "Owner", "Priority"].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Group
              <select
                aria-label="Group by"
                value={group}
                onChange={(e) =>
                  changePreferences((value) => ({ ...value, group: e.target.value as Group }))
                }
              >
                {["Due date", "Owner", "Priority", "None"].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <SearchBox
              placeholder="Search tasks"
              label="Search tasks"
              value={query}
              onChange={(value) => {
                setQuery(value);
                setShowSearch(true);
              }}
            />
            <label>
              Assignee
              <select aria-label="Assignee" value={owner} onChange={(e) => setOwner(e.target.value)}>
                <option>Everyone</option>
                <option>Mine</option>
              </select>
            </label>
            <button
              className="ac-comm-btn"
              onClick={() =>
                downloadCsv("tasks", [
                  ["Task", "Linked to", "Due", "Priority", "Owner", "Status"],
                  ...visible.map((t) => [
                    t.title,
                    t.related,
                    t.due,
                    t.priority,
                    t.owner,
                    t.done ? "Done" : "Open",
                  ]),
                ])
              }
            >
              Export Table
            </button>
            <button
              className="ac-comm-btn ac-comm-black ac-task-new-mobile"
              onClick={() => {
                setSettings(false);
                setEditor("new");
              }}
            >
              <Plus size={15} />
              New task
            </button>
          </div>
        </CommDialog>
      )}
      {editor && (
        <TaskEditor
          task={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
          save={(next) => {
            save(next);
            if (editor === "new") {
              setTab("Open");
              setQuery("");
            }
            setEditor(null);
          }}
        />
      )}
      {remove && (
        <CommDialog title="Delete task" onClose={() => setRemove(null)}>
          <div className="ac-comm-dialog-content">
            <p>{remove.title}</p>
            <footer>
              <button className="ac-comm-btn" onClick={() => setRemove(null)}>
                Cancel
              </button>
              <button
                className="ac-comm-btn ac-comm-black"
                onClick={() => {
                  save({ ...remove, deleted: true });
                  setRemove(null);
                }}
              >
                Delete task
              </button>
            </footer>
          </div>
        </CommDialog>
      )}
    </div>
  );
}
