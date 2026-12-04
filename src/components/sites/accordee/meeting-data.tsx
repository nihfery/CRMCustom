import { useMemo, useSyncExternalStore } from "react";
import seed from "./meeting-samples.json";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AgentMark } from "./shared";

export type Person = { name: string; role: string; avatar: string };
type MeetingFlags = Partial<Record<string, boolean>>;
export type Meeting = {
  id: string;
  title: string;
  date: string;
  start: number;
  duration: number;
  company: string;
  href: string;
  mesh: string;
  service: string;
  room: string;
  color: string;
  people: Person[];
  agent: string;
  flags: MeetingFlags;
  notes: string[];
  agenda: string;
};
export const sampleDay = "2026-10-27";
export const currentMinutes = 11 * 60 + 5;
export const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const assistants = ["None", "Rune", "Aether", "Syntax", "Theo", "Clara"];
export const flagsDefault: Record<string, boolean> = {
  "Summarize the call": true,
  "Capture action items": true,
  "Assist live": false,
};
export const flagDescriptions: Record<string, string> = {
  "Summarize the call": "A short recap on the customer's timeline",
  "Capture action items": "Turns next steps into tasks with owners",
  "Assist live": "Answers questions with account data during the call",
};
export const calendarDate = (iso: string) => new Date(iso + "T12:00:00");
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const offsetDay = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
export const monthOf = (d: Date, offset = 0) =>
  new Date(d.getFullYear(), d.getMonth() + offset, 1, 12);
export const monday = (d: Date) => offsetDay(d, -((d.getDay() + 6) % 7));
export const fmtDate = (d: Date, options: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString("en-US", options);
export const fmtClock = (minutes: number) =>
  `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${Math.floor(minutes / 60) % 24 < 12 ? "AM" : "PM"}`;
export function monthDays(month: Date) {
  const first = monday(monthOf(month));
  return Array.from({ length: 42 }, (_, i) => offsetDay(first, i));
}
export function timeRange(m: Meeting) {
  return fmtClock(m.start) + " – " + fmtClock(m.start + m.duration);
}
export function weekTitle(day: Date) {
  const first = monday(day),
    last = offsetDay(first, 6);
  const start = fmtDate(first, {
    month: "long",
    day: "numeric",
    ...(first.getFullYear() !== last.getFullYear()
      ? { year: "numeric" as const }
      : {}),
  });
  const end =
    first.getMonth() === last.getMonth()
      ? last.getDate() + ", " + last.getFullYear()
      : fmtDate(last, { month: "long", day: "numeric", year: "numeric" });
  return start + " – " + end;
}

const key = "accordee.calendar.v1";
const change = "accordee-calendar-update";
let fallback: string | null = null;
function snap() {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function read(s: string | null): Meeting[] {
  try {
    if (s) {
      const list: unknown = JSON.parse(s);
      if (Array.isArray(list))
        return list.filter(
          (v: Meeting) =>
            v && typeof v.id === "string" && v.date && Array.isArray(v.people),
        );
    }
  } catch {}
  return seed;
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(change, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(change, cb);
  };
}
export function useMeetings() {
  const raw = useSyncExternalStore(subscribe, snap, () => null);
  const meetings = useMemo(() => read(raw), [raw]);
  const update = (id: string, apply: (m: Meeting) => Meeting | null) => {
    const current = read(snap());
    const result = current.flatMap((m) => {
      if (m.id !== id) return [m];
      const next = apply(m);
      return next ? [next] : [];
    });
    save(result);
  };
  const add = (m: Meeting) => save([...read(snap()), m]);
  function save(list: Meeting[]) {
    fallback = JSON.stringify(list);
    try {
      localStorage.setItem(key, fallback);
    } catch {}
    window.dispatchEvent(new Event(change));
  }
  return { meetings, update, add };
}

export function MiniCalendar({
  month,
  day,
  marked,
  onMonth,
  onDay,
}: {
  month: Date;
  day: string;
  marked: Set<string>;
  onMonth: (n: number) => void;
  onDay: (key: string) => void;
}) {
  return (
    <div className="ac-mini-cal">
      <div className="ac-mini-head">
        <strong>{fmtDate(month, { month: "long", year: "numeric" })}</strong>
        <button aria-label="Previous month" onClick={() => onMonth(-1)}>
          <ChevronLeft size={14} />
        </button>
        <button aria-label="Next month" onClick={() => onMonth(1)}>
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="ac-mini-grid">
        {labels.map((n) => (
          <span key={n}>{n[0]}</span>
        ))}
        {monthDays(month).map((d) => {
          const key = dateKey(d);
          return (
            <button
              key={key}
              aria-label={fmtDate(d, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
              aria-pressed={day === key}
              data-other={d.getMonth() !== month.getMonth() || undefined}
              data-mark={marked.has(key) || undefined}
              onClick={() => onDay(key)}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AssistantOptions({
  agent,
  flags,
  onAgent,
  onFlags,
}: {
  agent: string;
  flags: MeetingFlags;
  onAgent: (name: string) => void;
  onFlags: (v: MeetingFlags) => void;
}) {
  return (
    <div className="ac-meeting-ai">
      <div className="ac-meet-pills">
        {assistants.map((a) => (
          <button key={a} aria-pressed={agent === a} onClick={() => onAgent(a)}>
            {a !== "None" && <AgentMark agent={a} size={14} />} {a}
          </button>
        ))}
      </div>
      {agent !== "None" &&
        Object.entries(flagDescriptions).map(([name, desc]) => (
          <div className="ac-meeting-switch" key={name}>
            <span>
              {name}
              <small>{desc}</small>
            </span>
            <button
              role="switch"
              aria-label={name}
              aria-checked={!!flags[name]}
              onClick={() => onFlags({ ...flags, [name]: !flags[name] })}
            >
              <i />
            </button>
          </div>
        ))}
    </div>
  );
}
