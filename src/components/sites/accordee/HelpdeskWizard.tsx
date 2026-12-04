"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Phone,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { AgentMark } from "./shared";
import { Avatar, avatarSrc } from "./shell-data";
import {
  assignees,
  ticketAvatars,
  channels,
  useCompanies,
  findCompany,
  priorities,
  queues,
  type Ticket,
} from "./support-model";
import { positionMenu, SupportMenu, type MenuPosition } from "./SupportView";
import "./workspace-setup.css";
import "./customer-wizard.css";

const steps = [
  ["Who needs help?", "The customer and the person asking."],
  ["What do they need?", "In their words, or a summary of the call."],
  ["Sort it", "Where it goes and how fast it needs an answer."],
];
const samples = [
  "Can't sign in",
  "Question about an invoice",
  "Integration stopped working",
  "Import failed",
  "How do I…?",
];
function suggestion(value: string) {
  const queue = /invoice|billing|payment|charge|refund/i.test(value)
    ? "Billing"
    : /integrat|import|\bapi\b|sync|error|bug|outage/i.test(value)
      ? "Technical"
      : "Support";
  const reason = "reads like a " + queue.toLowerCase() + " question";
  if (/outage|everyone.*down|urgent/i.test(value))
    return [queue, "Urgent", "Needs immediate attention; " + reason];
  if (/can't|cannot|fail|stopped|broken|not working/i.test(value))
    return [queue, "High", "Something has stopped working; " + reason];
  if (/how (do|can|to)|question about/i.test(value))
    return [queue, "Low", "A how-to question; " + reason];
  return [queue, "Normal", reason[0].toUpperCase() + reason.slice(1)];
}
const targets: Record<string, [number, number]> = {
  Starter: [24, 72],
  Growth: [8, 40],
  Scale: [4, 24],
  Enterprise: [1, 8],
};
export function HelpdeskWizard({
  onClose,
  onSave,
  customer,
}: {
  onClose: () => void;
  onSave: (t: Omit<Ticket, "id">) => void;
  customer?: string;
}) {
  const companies = useCompanies();
  const initial = findCompany(customer ?? "");
  const [step, setStep] = useState(0),
    [companyId, setCompanyId] = useState(initial?.id ?? ""),
    [person, setPerson] = useState(initial?.contacts[0]?.name ?? "");
  const [subject, setSubject] = useState(""),
    [body, setBody] = useState(""),
    [channel, setChannel] = useState("Phone");
  const [queue, setQueue] = useState("Support"),
    [priority, setPriority] = useState("Normal"),
    [assignee, setAssignee] = useState("Unassigned"),
    [menu, setMenu] = useState<MenuPosition | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const company = findCompany(companyId),
    contact = company?.contacts.find((p) => p.name === person);
  const idea = suggestion(subject + " " + body);
  const plan = company?.contract?.title.split(" ")[0] ?? "Standard";
  const [hours, resolutionHours] = targets[plan] || targets.Growth;
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !menu) onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu, onClose]);
  function advance() {
    if (!company || (step > 0 && (!subject.trim() || !body.trim()))) return;
    if (step === 1) {
      setQueue(idea[0]);
      setPriority(idea[1]);
    }
    if (step < 2) {
      setStep(step + 1);
      scroller.current?.scrollTo(0, 0);
      return;
    }
    onSave({
      subject: subject.trim(),
      customer: company.name,
      requester: person || company.name,
      description: body.trim(),
      status: "New",
      priority,
      target: "Reply in " + hours + "h",
      assignee,
      queue,
      channel,
      updated: "Now",
      tags: [],
      events: [],
    });
  }
  function choices(
    label: string,
    values: string[],
    current: string,
    set: (v: string) => void,
  ) {
    return (
      <div className="ac-ticket-choices">
        <small>{label}</small>
        <div>
          {values.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={current === v}
              onClick={() => set(v)}
            >
              {label === "Priority" && <i data-tone={v} />}{" "}
              {label === "Who takes it" &&
                (ticketAvatars[v] ? (
                  <Avatar file={ticketAvatars[v]} />
                ) : (
                  <i className="ac-ticket-unassigned" />
                ))}
              {v}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div
      className="ac-setup-layer ac-company-layer"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        className="ac-setup-underlay"
        aria-label="Dismiss new ticket"
        onClick={onClose}
      />
      <section
        className="ac-setup ac-company-wizard"
        role="dialog"
        aria-modal="true"
        aria-label="New ticket"
      >
        <div className="ac-setup-preview ac-cw-preview" aria-hidden="true">
          <div
            className="ac-cw-glow"
            style={{
              backgroundImage:
                'url("' + avatarSrc(company?.mesh || "g1") + '")',
            }}
          />
          <div className="ac-ticket-preview">
            <div className="ac-ticket-preview-card">
              <header>
                {company ? (
                  <Avatar file={company.mesh} square />
                ) : (
                  <TicketIcon size={34} />
                )}
                <span>
                  <small>New ticket</small>
                  {company?.name || "Choose a customer"}
                </span>
                <small>
                  <Phone size={13} />
                  {channel}
                </small>
              </header>
              {step > 0 && <strong>{subject || "What's it about?"}</strong>}
              {contact && (
                <p>
                  <small>
                    {contact.name} · {contact.role}
                  </small>
                  {step === 0 ? "Needs a hand with something…" : body || "…"}
                </p>
              )}
            </div>
            {step === 2 && (
              <div className="ac-ticket-preview-foot">
                <i data-tone={priority} />
                {priority}　·　{queue}
                <span>
                  <Clock3 size={14} />
                  Reply in {hours}h
                </span>
              </div>
            )}
          </div>
        </div>
        <form
          className="ac-setup-pane"
          onSubmit={(e) => {
            e.preventDefault();
            advance();
          }}
        >
          <header>
            <button
              type="button"
              aria-label="Back"
              disabled={!step}
              onClick={() => setStep(step - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            <div>
              {steps.map(([label], i) => (
                <i key={label} data-done={i <= step || undefined} />
              ))}
            </div>
            <span>{step + 1}/3</span>
            <button aria-label="Close" type="button" onClick={onClose}>
              <X size={15} />
            </button>
          </header>
          <div className="ac-setup-scroll" ref={scroller}>
            <h2>{steps[step][0]}</h2>
            <p>{steps[step][1]}</p>
            {!step && (
              <>
                <label>Customer</label>
                <button
                  type="button"
                  role="combobox"
                  aria-controls="ac-ticket-contact-menu"
                  aria-label="Customer"
                  aria-expanded={menu?.key === "customer"}
                  className="ac-support-picker"
                  onClick={(e) =>
                    setMenu(positionMenu("customer", e.currentTarget, 300))
                  }
                >
                  {company && <Avatar file={company.mesh} square />}
                  {company?.name || "Choose a customer"}
                  <ChevronDown size={14} />
                </button>
                {company && (
                  <>
                    <label>Who&apos;s asking</label>
                    <button
                      type="button"
                      role="combobox"
                      aria-controls="ac-ticket-contact-menu"
                      aria-label="Who's asking"
                      aria-expanded={menu?.key === "person"}
                      className="ac-support-picker"
                      onClick={(e) =>
                        setMenu(positionMenu("person", e.currentTarget, 300))
                      }
                    >
                      <span>
                        {contact?.name || "Choose a person"}
                        {contact && (
                          <small>
                            {contact.role} · {contact.email}
                          </small>
                        )}
                      </span>
                      <ChevronDown size={14} />
                    </button>
                  </>
                )}
              </>
            )}
            {step === 1 && (
              <>
                <label>
                  Subject
                  <input
                    autoFocus
                    placeholder="e.g. Can't sign in after the password reset"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </label>
                <div className="ac-ticket-samples">
                  {samples.map((s) => (
                    <button type="button" key={s} onClick={() => setSubject(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <label>
                  What they need
                  <textarea
                    placeholder="In their words, or a summary of the call"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </label>
                {choices("How it came in", channels, channel, setChannel)}
              </>
            )}
            {step === 2 && (
              <>
                <div className="ac-ticket-suggestion">
                  <AgentMark agent="rune" size={16} />
                  <span>
                    Rune suggests {idea[0]} · {idea[1]}
                    <small>{idea[2]}</small>
                  </span>
                </div>
                {choices("Queue", queues, queue, setQueue)}
                {choices("Priority", priorities, priority, setPriority)}
                {choices("Who takes it", assignees, assignee, setAssignee)}
                <p className="ac-ticket-plan">
                  {company?.name} is on the {plan} plan: a first reply within{" "}
                  {hours} business hours and a fix within {resolutionHours}.
                </p>
              </>
            )}
          </div>
          <footer>
            <button
              disabled={
                !company || (step > 0 && (!subject.trim() || !body.trim()))
              }
              type="submit"
            >
              {step === 2 ? "Create ticket" : "Continue"}
            </button>
          </footer>
        </form>
      </section>
      {menu && (
        <SupportMenu
          id="ac-ticket-contact-menu"
          menu={menu}
          width={300}
          search={
            menu.key === "customer" ? "Search customers" : "Search people"
          }
          onClose={() => setMenu(null)}
          items={
            menu.key === "customer"
              ? [...companies]
                  .sort((a, b) => Number(a.id) - Number(b.id))
                  .map((c) => ({
                    label: c.name,
                    active: c.id === companyId,
                    icon: <Avatar file={c.mesh} square />,
                    onClick: () => {
                      setCompanyId(c.id);
                      setPerson(c.contacts[0]?.name || "");
                      setMenu(null);
                    },
                  }))
              : (company?.contacts ?? []).map((p) => ({
                  label: p.name,
                  detail: p.role + " · " + p.email,
                  icon: p.name === person ? <Check size={13} /> : undefined,
                  onClick: () => {
                    setPerson(p.name);
                    setMenu(null);
                  },
                }))
          }
        />
      )}
    </div>
  );
}
