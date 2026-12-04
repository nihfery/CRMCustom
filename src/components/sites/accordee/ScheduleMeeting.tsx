"use client";

import { useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { AgentMark } from "./shared";
import { Avatar, staff } from "./shell-data";
import {
  MiniCalendar,
  assistants,
  calendarDate,
  flagsDefault,
  fmtClock,
  fmtDate,
  flagDescriptions,
  monthOf,
  type Meeting,
  type Person,
} from "./meeting-data";
import index from "./shell-search-index.json";

const titles = [
  "Contract extension meeting",
  "Quarterly business review",
  "Renewal check-in",
  "Product demo",
  "Onboarding kickoff",
];
const companies = [
  ...new Map(
    index.filter((e) => e.group === "Customers").map((e) => [e.title, e]),
  ).values(),
].sort(
  (a, b) => Number(a.href.split("/").pop()) - Number(b.href.split("/").pop()),
);
const services = ["Google Meet", "Zoom", "Microsoft Teams"];
const descriptions = [
  ["Schedule a meeting", "What it's about and which customer it's with."],
  ["Who's joining?", "Pick people from the customer and from your team."],
  ["When?", "Choose a day and a time. Busy times are greyed out."],
  ["Video and AI assistant", "Where the call happens and who takes notes."],
];
export function serviceImage(service: string) {
  return (
    "/sites/accordee/discovery/" +
    (service === "Zoom"
      ? "zoom"
      : service === "Microsoft Teams"
        ? "teams"
        : "gmeet") +
    ".png"
  );
}

export function ScheduleMeeting({
  initial,
  initialCompany,
  meetings,
  onClose,
  onSave,
}: {
  initial: { day: string; start: number };
  initialCompany?: string;
  meetings: Meeting[];
  onClose: () => void;
  onSave: (m: Meeting) => void;
}) {
  const [step, setStep] = useState(0),
    [title, setTitle] = useState(""),
    [company, setCompany] = useState(initialCompany || "");
  const [attendees, setAttendees] = useState<Person[]>([]),
    [hosts, setHosts] = useState(["Jane Moore"]);
  const [day, setDay] = useState(initial.day),
    [month, setMonth] = useState(monthOf(calendarDate(initial.day))),
    [start, setStart] = useState(initial.start),
    [length, setLength] = useState(30);
  const [service, setService] = useState(services[0]),
    [agent, setAgent] = useState("Rune"),
    [flags, setFlags] = useState(flagsDefault);
  const [customerList, setCustomerList] = useState(false),
    [filter, setFilter] = useState("");
  const inCompany = meetings.filter((m) => m.company === company),
    c = companies.find((c) => c.title === company);
  const contacts: Person[] = [
    ...new Map(
      [
        ...inCompany.flatMap((m) =>
          m.people.filter((p) => p.role !== "Your team"),
        ),
        ...index
          .filter(
            (r) => r.group === "People" && r.detail.split(" · ")[1] === company,
          )
          .map((r, i) => ({
            name: r.title,
            role: r.detail.split(" · ")[0] + " · " + company,
            avatar: staff[i % staff.length].avatar,
          })),
      ].map((p) => [p.name, p]),
    ).values(),
  ];
  const date = calendarDate(day);
  const booked = meetings.filter((m) => m.date === day);
  const conflict = (time: number, duration = length) =>
    booked.some(
      (m) => time < m.start + m.duration && time + duration > m.start,
    );
  const ready = step !== 0 || !!(title.trim() && company);
  const selectedService = (name: string) => (
    <i
      className="ac-provider-logo"
      style={{ backgroundImage: `url("${serviceImage(name)}")` }}
    />
  );
  const people = [
    ...attendees,
    ...hosts.map((name) => ({
      name,
      role: "Your team",
      avatar: staff.find((p) => p.name === name)?.avatar || "a03",
    })),
  ];
  const pickCompany = (name: string) => {
    setCompany(name);
    setCustomerList(false);
    setFilter("");
    const previous = meetings
      .find((m) => m.company === name)
      ?.people.find((p) => p.role !== "Your team");
    const contact = index.find(
      (r) => r.group === "People" && r.detail.includes(" · " + name + " · "),
    );
    setAttendees(
      previous
        ? [previous]
        : contact
          ? [
              {
                name: contact.title,
                role: contact.detail.split(" · ")[0] + " · " + name,
                avatar: "a17",
              },
            ]
          : [],
    );
  };
  function save() {
    const color =
      service === "Zoom"
        ? "blue"
        : service === "Microsoft Teams"
          ? "violet"
          : "emerald";
    onSave({
      id: crypto.randomUUID(),
      title: title.trim(),
      company,
      href: c?.href || "/customers",
      mesh: inCompany[0]?.mesh || "g1",
      date: day,
      start,
      duration: length,
      service,
      room: "",
      color,
      people,
      agent,
      flags,
      agenda: "",
      notes: [],
    });
  }
  return (
    <div className="ac-schedule-overlay">
      <button aria-label="Dismiss scheduling" onClick={onClose} />
      <section
        className="ac-schedule"
        role="dialog"
        aria-label="Schedule a meeting"
        aria-modal="true"
      >
        <div className="ac-schedule-preview" data-step={step}>
          {step === 0 && (
            <>
              <div className="ac-invitation-card">
                <div className="ac-date-tile">
                  <b>{fmtDate(date, { month: "short" }).toUpperCase()}</b>
                  <span>{date.getDate()}</span>
                </div>
                <div>
                  <small>Invitation</small>
                  <strong>{title || "Untitled meeting"}</strong>
                  <p>
                    {fmtDate(date, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    · {fmtClock(start)} – {fmtClock(start + length)}
                  </p>
                </div>
              </div>
              <div className="ac-preview-company">
                <Avatar file={inCompany[0]?.mesh || "g1"} square />
                <span>
                  <small>With</small>
                  {company || "Choose a customer"}
                </span>
              </div>
            </>
          )}
          {step === 1 && (
            <div className="ac-invitation-people">
              {people.map((p) => (
                <div key={p.name + p.role}>
                  <Avatar file={p.avatar} />
                  <span>
                    {p.name === "Jane Moore" ? "You" : p.name.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="ac-invitation-agenda">
              <h3>
                {fmtDate(date, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
                <small>{booked.length} booked</small>
              </h3>
              {Array.from({ length: 11 }, (_, i) => (
                <div key={i}>
                  {(i + 8) % 12 || 12} {i + 8 < 12 ? "AM" : "PM"}
                  <i />
                </div>
              ))}
              {[...booked, { id: "new", start, title }].map((m) => (
                <span
                  key={m.id}
                  style={{ top: 14 + (m.start / 60 - 8) * 6.8 + "%" }}
                >
                  {m.title}
                </span>
              ))}
            </div>
          )}
          {step === 3 && (
            <div className="ac-call-preview">
              <b>
                {selectedService(service)}
                {service}
                <small>Live</small>
              </b>
              <div>
                {people.slice(0, 4).map((p) => (
                  <span key={p.name + p.role}>
                    <Avatar file={p.avatar} />
                    {p.name.split(" ")[0]}
                  </span>
                ))}
              </div>
              {agent !== "None" && (
                <p>
                  <AgentMark agent={agent} />
                  Taking notes
                </p>
              )}
            </div>
          )}
        </div>
        <div className="ac-schedule-form">
          <header>
            <button
              aria-label="Back"
              disabled={step === 0}
              onClick={() => setStep((v) => v - 1)}
            >
              <ArrowLeft size={16} />
            </button>
            <div className="ac-step-lines">
              {descriptions.map((d, i) => (
                <i key={d[0]} data-filled={i <= step || undefined} />
              ))}
            </div>
            <span>{step + 1}/4</span>
            <button aria-label="Close" onClick={onClose}>
              <X size={16} />
            </button>
          </header>
          <div className="ac-schedule-scroll">
            <h2>{descriptions[step][0]}</h2>
            <p>{descriptions[step][1]}</p>
            {step === 0 && (
              <>
                <label htmlFor="ac-meeting-title">Title</label>
                <input
                  id="ac-meeting-title"
                  autoFocus
                  placeholder="e.g. Contract extension meeting"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <div className="ac-wizard-pills">
                  {titles.map((n) => (
                    <button key={n} onClick={() => setTitle(n)}>
                      {n}
                    </button>
                  ))}
                </div>
                <label>Customer</label>
                <div className="ac-customer-select">
                  <button
                    role="combobox"
                    aria-label="Customer"
                    aria-expanded={customerList}
                    aria-controls="ac-schedule-customers"
                    onClick={() => setCustomerList((v) => !v)}
                  >
                    {company || "Choose a customer"}
                    <span>⌄</span>
                  </button>
                  {customerList && (
                    <div
                      id="ac-schedule-customers"
                      role="listbox"
                      aria-label="Customers"
                    >
                      <input
                        aria-label="Filter customers"
                        autoFocus
                        placeholder="Search customers"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      />
                      {companies
                        .filter((c) =>
                          c.title.toLowerCase().includes(filter.toLowerCase()),
                        )
                        .map((c) => (
                          <button
                            key={c.href}
                            role="option"
                            aria-selected={c.title === company}
                            onClick={() => pickCompany(c.title)}
                          >
                            {c.title}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <label>From {company}</label>
                <div className="ac-choose-people">
                  {contacts.map((p) => {
                    const picked = attendees.some((a) => a.name === p.name);
                    return (
                      <button
                        key={p.name}
                        role="checkbox"
                        aria-checked={picked}
                        onClick={() =>
                          setAttendees((l) =>
                            picked
                              ? l.filter((a) => a.name !== p.name)
                              : [...l, p],
                          )
                        }
                      >
                        <Avatar file={p.avatar} />
                        <span>
                          {p.name}
                          <small>{p.role}</small>
                        </span>
                        {picked && <Check size={16} />}
                      </button>
                    );
                  })}
                </div>
                <label>From your team</label>
                <div className="ac-wizard-pills">
                  {staff.slice(0, 4).map((p) => (
                    <button
                      key={p.name}
                      aria-pressed={hosts.includes(p.name)}
                      onClick={() =>
                        setHosts((l) =>
                          l.includes(p.name)
                            ? l.filter((x) => x !== p.name)
                            : [...l, p.name],
                        )
                      }
                    >
                      <Avatar file={p.avatar} />
                      {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <MiniCalendar
                  month={month}
                  day={day}
                  marked={new Set(booked.map((m) => m.date))}
                  onMonth={(n) => setMonth((m) => monthOf(m, n))}
                  onDay={setDay}
                />
                <label>Length</label>
                <div className="ac-wizard-pills">
                  {[15, 30, 45, 60].map((t) => (
                    <button
                      key={t}
                      aria-pressed={length === t}
                      onClick={() => setLength(t)}
                    >
                      {t}m
                    </button>
                  ))}
                </div>
                <label>Start time</label>
                <div className="ac-wizard-times">
                  {Array.from(
                    new Set([
                      initial.start,
                      ...Array.from({ length: 21 }, (_, i) => 480 + i * 30),
                    ]),
                  )
                    .sort((a, b) => a - b)
                    .map((t) => (
                      <button
                        key={t}
                        disabled={conflict(t) && t !== start}
                        aria-pressed={start === t}
                        onClick={() => setStart(t)}
                      >
                        {fmtClock(t)}
                      </button>
                    ))}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <label>Video</label>
                <div className="ac-choose-service">
                  {services.map((n) => (
                    <button
                      key={n}
                      aria-pressed={service === n}
                      onClick={() => setService(n)}
                    >
                      {selectedService(n)}
                      <span>
                        {n}
                        <small>Connected</small>
                      </span>
                      {service === n && <Check size={15} />}
                    </button>
                  ))}
                </div>
                <label>AI assistant</label>
                <div className="ac-wizard-pills">
                  {assistants.map((a) => (
                    <button
                      key={a}
                      aria-pressed={agent === a}
                      onClick={() => setAgent(a)}
                    >
                      {a !== "None" && <AgentMark agent={a} size={14} />}{" "}
                      {a === "None" ? "No assistant" : a}
                    </button>
                  ))}
                </div>
                {agent !== "None" &&
                  Object.entries(flagDescriptions).map(([k, desc]) => (
                    <div className="ac-meeting-switch" key={k}>
                      <span>
                        {k}
                        <small>{desc}</small>
                      </span>
                      <button
                        role="switch"
                        aria-label={k}
                        aria-checked={flags[k]}
                        onClick={() => setFlags((v) => ({ ...v, [k]: !v[k] }))}
                      >
                        <i />
                      </button>
                    </div>
                  ))}
              </>
            )}
          </div>
          <footer>
            <button
              className="ac-shell-primary"
              disabled={!ready}
              onClick={() => (step === 3 ? save() : setStep((n) => n + 1))}
            >
              {step === 3 ? "Schedule meeting" : "Continue"}
            </button>
          </footer>
        </div>
      </section>
    </div>
  );
}
