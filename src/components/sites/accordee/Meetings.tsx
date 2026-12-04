"use client";

import Link from "next/link";
import { NoteEditor } from "./NoteEditor";
import { newNote, saveNote, useNotes } from "./support-model";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Plus,
  Video,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AgentMark } from "./shared";
import { Avatar } from "./shell-data";
import {
  AssistantOptions,
  MiniCalendar,
  calendarDate,
  currentMinutes,
  dateKey,
  fmtClock,
  fmtDate,
  labels,
  monday,
  monthDays,
  monthOf,
  offsetDay,
  sampleDay,
  timeRange,
  useMeetings,
  weekTitle,
  type Meeting,
} from "./meeting-data";
import { ScheduleMeeting } from "./ScheduleMeeting";
import "./meetings.css";

const hours = Array.from({ length: 13 }, (_, i) => i + 7);
const byTime = (a: Meeting, b: Meeting) =>
  a.date.localeCompare(b.date) || a.start - b.start;
type Selection = { day: string; start: number };
function CompanyMark({ meeting }: { meeting: Meeting }) {
  return <Avatar file={meeting.mesh} square />;
}
function DayGrid({
  days,
  selected,
  meetings,
  onSelect,
  onNew,
  onOpen,
}: {
  days: Date[];
  selected: string;
  meetings: Meeting[];
  onSelect: (key: string) => void;
  onNew: (v: Selection) => void;
  onOpen: (id: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const alignHours = () => {
      if (element.scrollHeight - element.clientHeight < 56) return false;
      element.scrollTop = 56;
      return true;
    };
    if (alignHours()) return;
    const observer = new ResizeObserver(() => {
      if (alignHours()) observer.disconnect();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="ac-week">
      <div className="ac-week-heading">
        <div />
        {days.map((d, i) => {
          const key = dateKey(d);
          return (
            <button
              key={key}
              onClick={() => onSelect(key)}
              data-current={key === sampleDay || undefined}
              data-selected={key === selected || undefined}
            >
              <small>{labels[i]}</small>
              <b>{d.getDate()}</b>
              <i data-dot={meetings.some((m) => m.date === key) || undefined} />
            </button>
          );
        })}
      </div>
      <div ref={viewport} className="ac-week-viewport">
        <div className="ac-week-grid">
          <div className="ac-hours">
            {hours.map((h) => (
              <span key={h} style={{ top: (h - 7) * 64 }}>
                {h % 12 || 12} {h < 12 ? "AM" : "PM"}
              </span>
            ))}
          </div>
          {days.map((d, i) => {
            const day = dateKey(d);
            const events = meetings.filter((m) => m.date === day).sort(byTime);
            return (
              <div
                key={day}
                className="ac-week-column"
                data-weekend={i >= 5 || undefined}
                data-selected={day === selected || undefined}
              >
                {hours.map((h) => (
                  <button
                    key={h}
                    className="ac-hour-slot"
                    style={{ top: (h - 7) * 64 }}
                    aria-label={`New meeting ${fmtDate(d, { weekday: "short", month: "short", day: "numeric" })} ${fmtClock(h * 60)}`}
                    onClick={() => onNew({ day, start: h * 60 })}
                  >
                    <Plus size={14} />
                  </button>
                ))}
                {events.map((m) => {
                  const length = (m.duration * 64) / 60 - 3;
                  const simultaneous = events.filter(
                    (other) =>
                      other.start < m.start + m.duration &&
                      other.start + other.duration > m.start,
                  );
                  const split = simultaneous.length,
                    position = simultaneous.findIndex(
                      (other) => other.id === m.id,
                    );
                  return (
                    <button
                      key={m.id}
                      className="ac-calendar-event"
                      data-color={m.color}
                      data-past={
                        m.date < sampleDay ||
                        (m.date === sampleDay &&
                          m.start + m.duration <= currentMinutes) ||
                        undefined
                      }
                      style={{
                        top: ((m.start - 420) * 64) / 60 + 1,
                        height: Math.max(20, length),
                        left: `calc(${(position / split) * 100}% + 3px)`,
                        width: `calc(${100 / split}% - 6px)`,
                      }}
                      onClick={() => onOpen(m.id)}
                    >
                      <strong>
                        <span>{m.title}</span>
                        {m.agent !== "None" && (
                          <AgentMark agent={m.agent} size={12} />
                        )}
                      </strong>
                      {length >= 34 && (
                        <small>
                          {timeRange(m)}
                          <span className="ac-day-company"> · {m.company}</span>
                        </small>
                      )}
                      {length >= 52 && (
                        <em>
                          <CompanyMark meeting={m} />
                          {m.company}
                        </em>
                      )}
                    </button>
                  );
                })}
                {day === sampleDay && (
                  <div
                    className="ac-now-line"
                    style={{ top: ((currentMinutes - 420) * 64) / 60 }}
                  >
                    <i />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthGrid({
  day,
  meetings,
  onSelect,
  onOpen,
}: {
  day: Date;
  meetings: Meeting[];
  onSelect: (key: string) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="ac-month">
      <div className="ac-month-head">
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
      <div className="ac-month-grid">
        {monthDays(day).map((d) => {
          const k = dateKey(d),
            items = meetings.filter((m) => m.date === k).sort(byTime);
          return (
            <div
              key={k}
              data-other={d.getMonth() !== day.getMonth() || undefined}
            >
              <button
                aria-label={fmtDate(d, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
                className="ac-month-number"
                data-current={k === sampleDay || undefined}
                onClick={() => onSelect(k)}
              >
                {d.getDate()}
              </button>
              {items.map((m) => (
                <button
                  key={m.id}
                  className="ac-month-event"
                  data-color={m.color}
                  onClick={() => onOpen(m.id)}
                >
                  <i />
                  <small>
                    {fmtClock(m.start).replace(" ", "").toLowerCase()}
                  </small>
                  <span>{m.title}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MeetingDetails({
  meeting: m,
  close,
  edit,
  remove,
}: {
  meeting: Meeting;
  close: () => void;
  edit: (patch: Partial<Meeting>) => void;
  remove: () => void;
}) {
  const notes = useNotes();
  const [note, setNote] = useState<string | null>(null);
  const href = "/meetings?meeting=" + encodeURIComponent(m.id);
  const linked = Object.values(notes).filter(
    (n) =>
      !n.deleted &&
      n.links.some(
        (link) =>
          link.kind === "Meeting" &&
          (link.href === href ||
            (link.label === m.title && n.company === m.company)),
      ),
  );
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        className="ac-meeting-backdrop"
        onClick={close}
        aria-label="Dismiss meeting details"
      />
      <aside className="ac-meeting-detail" aria-label="Meeting">
        <header>
          <Video size={16} />
          <span>Meeting</span>
          <button aria-label="Close" onClick={close}>
            <X size={16} />
          </button>
        </header>
        <div className="ac-meeting-details-body">
          <div className="ac-meet-summary" data-color={m.color}>
            <i />
            <div>
              <h2>{m.title}</h2>
              <p>
                <Clock3 size={14} />
                {fmtDate(calendarDate(m.date), {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}{" "}
                · {timeRange(m)}
              </p>
            </div>
          </div>
          <div className="ac-meet-room">
            <div className="ac-service-icon" data-service={m.service}>
              <Video size={18} />
            </div>
            <div>
              {m.service}
              <small>
                {m.room ? m.room.replace(/^https?:\/\//, "") : "Meeting link"}
              </small>
            </div>
            {m.room && (
              <>
                <button
                  aria-label="Copy link"
                  title="Copy link"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(m.room);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </button>
                <a
                  className="ac-shell-primary"
                  href={m.room}
                  target="_blank"
                  rel="noopener"
                >
                  <Video size={14} />
                  Join
                </a>
              </>
            )}
          </div>
          <section>
            <h3>Customer</h3>
            <Link href={m.href} className="ac-meet-company">
              <CompanyMark meeting={m} />
              {m.company}
            </Link>
          </section>
          <section>
            <h3>
              {m.people.length} {m.people.length === 1 ? "person" : "people"}
            </h3>
            {m.people.map((p) => (
              <div className="ac-meet-person" key={p.name + p.role}>
                <Avatar file={p.avatar} />
                <span>
                  {p.name}
                  <small>{p.role}</small>
                </span>
              </div>
            ))}
          </section>
          <section>
            <h3>AI assistant</h3>
            <AssistantOptions
              agent={m.agent}
              flags={m.flags}
              onAgent={(agent) => edit({ agent })}
              onFlags={(flags) => edit({ flags })}
            />
          </section>
          <section>
            <h3>
              Notes
              <button
                onClick={() => {
                  const created = newNote(m.company);
                  saveNote({
                    ...created,
                    links: [{ kind: "Meeting", label: m.title, href }],
                  });
                  setNote(created.id);
                }}
              >
                <Plus size={13} />
                Add note
              </button>
            </h3>
            {linked.length || m.notes.length ? (
              <>
                {linked.map((n) => (
                  <button
                    className="ac-meet-note"
                    key={n.id}
                    onClick={() => setNote(n.id)}
                  >
                    {n.title || "Untitled note"}
                  </button>
                ))}
                {m.notes
                  .filter((text) => !text.endsWith(" · notes"))
                  .map((text, i) => (
                    <div className="ac-meet-note" key={i}>
                      {text}
                    </div>
                  ))}
              </>
            ) : (
              <p className="ac-quiet">
                {m.agent === "None"
                  ? "Notes from this call collect here and in Notes."
                  : m.agent + " saves its notes here after the call."}
              </p>
            )}
            {note && notes[note] && !notes[note].deleted && (
              <NoteEditor
                note={notes[note]}
                onChange={(n) => saveNote({ ...n, changed: Date.now() })}
                onClose={() => setNote(null)}
              />
            )}
          </section>
          <section>
            <h3>Agenda</h3>
            <textarea
              aria-label="Agenda"
              placeholder="What do you want to cover?"
              value={m.agenda}
              onChange={(e) => edit({ agenda: e.target.value })}
            />
          </section>
          {confirm ? (
            <section className="ac-cancel-confirm">
              <p>Cancel this meeting?</p>
              <button onClick={() => setConfirm(false)}>Keep meeting</button>
              <button onClick={remove}>Cancel meeting</button>
            </section>
          ) : (
            <button
              className="ac-cancel-meeting"
              onClick={() => setConfirm(true)}
            >
              Cancel meeting
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

export function Meetings({ initialMeeting }: { initialMeeting?: string } = {}) {
  const { meetings, update, add } = useMeetings();
  const initialDate =
    meetings.find((item) => item.id === initialMeeting)?.date || sampleDay;
  const [selectedDay, setSelected] = useState<string | null>(null);
  const selected = selectedDay || initialDate;
  const [selectedMonth, setMonth] = useState<Date | null>(null);
  const month = selectedMonth || monthOf(calendarDate(initialDate));
  const [mode, setMode] = useState<"week" | "month">("week");
  const [open, setOpen] = useState<string | null>(initialMeeting || null);
  const [form, setForm] = useState<Selection | null>(null);
  const day = calendarDate(selected),
    first = monday(day),
    days = Array.from({ length: 7 }, (_, i) => offsetDay(first, i));
  const marked = useMemo(
    () => new Set(meetings.map((m) => m.date)),
    [meetings],
  );
  const upcoming = useMemo(
    () =>
      meetings
        .filter(
          (m) =>
            m.date > sampleDay ||
            (m.date === sampleDay && m.start >= currentMinutes),
        )
        .sort(byTime)
        .slice(0, 4),
    [meetings],
  );
  const event = meetings.find((m) => m.id === open);
  function pick(key: string) {
    setSelected(key);
    setMonth(monthOf(calendarDate(key)));
  }
  function move(dir: number) {
    if (mode === "month") {
      pick(dateKey(monthOf(day, dir)));
      return;
    }
    pick(
      dateKey(
        offsetDay(
          day,
          dir * (window.matchMedia("(max-width:767px)").matches ? 1 : 7),
        ),
      ),
    );
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setForm(null);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className="ac-meetings">
      <div className="ac-cal-toolbar">
        <div>
          <button className="ac-today" onClick={() => pick(sampleDay)}>
            Today
          </button>
          <button aria-label="Previous" onClick={() => move(-1)}>
            <ChevronLeft size={15} />
          </button>
          <button aria-label="Next" onClick={() => move(1)}>
            <ChevronRight size={15} />
          </button>
          <strong className="ac-calendar-range">
            {mode === "week"
              ? weekTitle(day)
              : fmtDate(day, { month: "long", year: "numeric" })}
          </strong>
          <strong className="ac-calendar-short">
            {fmtDate(
              day,
              mode === "week"
                ? { weekday: "short", month: "short", day: "numeric" }
                : { month: "short", year: "numeric" },
            )}
          </strong>
        </div>
        <div>
          <div role="tablist" aria-label="Calendar view">
            <button
              role="tab"
              aria-selected={mode === "week"}
              onClick={() => setMode("week")}
            >
              <span className="ac-calendar-range">Week</span>
              <span className="ac-calendar-short">Day</span>
            </button>
            <button
              role="tab"
              aria-selected={mode === "month"}
              onClick={() => setMode("month")}
            >
              Month
            </button>
          </div>
          <button
            className="ac-shell-primary"
            aria-label="New meeting"
            onClick={() => setForm({ day: selected, start: 600 })}
          >
            <Plus size={14} />
            <span>New meeting</span>
          </button>
        </div>
      </div>
      <div className="ac-cal-main">
        {mode === "week" ? (
          <DayGrid
            days={days}
            selected={selected}
            meetings={meetings}
            onSelect={pick}
            onNew={setForm}
            onOpen={setOpen}
          />
        ) : (
          <MonthGrid
            day={day}
            meetings={meetings}
            onSelect={(k) => {
              pick(k);
              setMode("week");
            }}
            onOpen={setOpen}
          />
        )}
        <aside className="ac-calendar-side">
          <MiniCalendar
            month={month}
            day={selected}
            marked={marked}
            onDay={pick}
            onMonth={(n) => setMonth(monthOf(month, n))}
          />
          <section>
            <h3>Up next</h3>
            {upcoming.length ? (
              upcoming.map((m) => (
                <button
                  className="ac-up-next"
                  key={m.id}
                  data-color={m.color}
                  onClick={() => setOpen(m.id)}
                >
                  <i />
                  <span>
                    <strong>{m.title}</strong>
                    <small>
                      {m.date === sampleDay
                        ? "Today"
                        : fmtDate(calendarDate(m.date), {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}{" "}
                      · {fmtClock(m.start)}
                    </small>
                    <em>
                      <CompanyMark meeting={m} />
                      {m.company}
                      {m.agent !== "None" && (
                        <AgentMark agent={m.agent} size={14} />
                      )}
                    </em>
                  </span>
                </button>
              ))
            ) : (
              <p className="ac-quiet">
                <CalendarDays size={14} />
                No upcoming meetings
              </p>
            )}
          </section>
        </aside>
      </div>
      {event && (
        <MeetingDetails
          key={event.id}
          meeting={event}
          close={() => setOpen(null)}
          edit={(patch) => update(event.id, (m) => ({ ...m, ...patch }))}
          remove={() => {
            update(event.id, () => null);
            setOpen(null);
          }}
        />
      )}
      {form && (
        <ScheduleMeeting
          meetings={meetings}
          initial={form}
          onClose={() => setForm(null)}
          onSave={(m) => {
            add(m);
            pick(m.date);
            setForm(null);
            setOpen(m.id);
          }}
        />
      )}
    </div>
  );
}
