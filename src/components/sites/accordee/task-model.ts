import taskData from "./task-samples.json";
import type { LocalRecord } from "./catalog-types";

export type Task = (typeof taskData)[number] & {
  done: boolean;
  company?: string;
  date?: string;
  deleted?: boolean;
};
export const owners = ["Jane Moore", "Veronica Han", "John Harry", "Lily Sinh Katty"];
export const avatars = Object.fromEntries(taskData.map((row) => [row.owner, row.avatar]));
const demoDate = new Date(2026, 9, 27);
const dayLength = 86_400_000;
const format = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function asInput(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
function fromInput(value: string) {
  return new Date(value + "T12:00:00");
}
function dayNumber(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayLength;
}
function deltaOf(label: string) {
  if (label === "Yesterday") return -1;
  if (label === "Today") return 0;
  if (label === "Tomorrow") return 1;
  if (label.endsWith("late")) return -Number(label.match(/\d+/)?.[0] || 0);
  if (label.startsWith("In ")) return Number(label.match(/\d+/)?.[0] || 0);
  const parsed = new Date(label);
  return Number.isNaN(parsed.valueOf()) ? 0 : dayNumber(parsed) - dayNumber(demoDate);
}
export function dateFromOffset(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return asInput(date);
}
function groupForDays(offset: number) {
  return offset < 0 ? "Overdue" : offset === 0 ? "Today" : offset < 7 ? "This week" : "Later";
}
function dueForDays(offset: number, date: Date) {
  if (offset < -1) return Math.abs(offset) + " days late";
  if (offset === -1) return "Yesterday";
  if (!offset) return "Today";
  if (offset === 1) return "Tomorrow";
  return offset < 7 ? "In " + offset + " days" : format(date);
}
export function sampleTask(row: (typeof taskData)[number]): Task {
  return {
    ...row,
    done: row.group === "Done",
    group: row.group === "Done" ? groupForDays(deltaOf(row.due)) : row.group,
  };
}
export function fromRecord(record: LocalRecord): Task {
  const fields = record.fields || {};
  const date = /^\d{4}-\d{2}-\d{2}$/.test(fields["Due date"] ?? "")
    ? fields["Due date"]
    : dateFromOffset(deltaOf(fields["Due date"] || "Today"));
  const offset = dayNumber(fromInput(date)) - dayNumber(new Date());
  const owner = fields.Owner || owners[0];
  return {
    id: record.id,
    date,
    title: record.title,
    group: groupForDays(offset),
    done: fields.Status === "Done",
    avatar: avatars[owner] || "avatar-03",
    owner,
    due: dueForDays(offset, fromInput(date)),
    company: fields.Company || "",
    related: fields["Linked to"] || fields.Company || "",
    url: fields.Link || "",
    priority: fields.Priority || "",
  };
}
export function asRecord(task: Task): LocalRecord {
  return {
    id: task.id,
    title: task.title,
    fields: {
      Company: task.company ?? "",
      "Due date": task.date || dateFromOffset(deltaOf(task.due)),
      Owner: task.owner,
      Status: task.done ? "Done" : "Open",
      Priority: task.priority,
      "Linked to": task.related,
      Link: task.url,
    },
  };
}

export function moveDue(task: Task, days: number): Task {
  const date = dateFromOffset(days);
  return { ...task, date, due: dueForDays(days, fromInput(date)), group: groupForDays(days) };
}
export function dueOrder(task: Task) {
  return task.date ? dayNumber(fromInput(task.date)) - dayNumber(new Date()) : deltaOf(task.due);
}

export function taskDate(task?: Task) {
  return task?.date || dateFromOffset(task ? deltaOf(task.due) : 0);
}
export function describeDue(date: string) {
  const when = fromInput(date);
  const offset = dayNumber(when) - dayNumber(new Date());
  return { date, due: dueForDays(offset, when), group: groupForDays(offset) };
}

export function savedTask(task: Task) {
  return task.date ? { ...task, ...describeDue(task.date) } : task;
}
