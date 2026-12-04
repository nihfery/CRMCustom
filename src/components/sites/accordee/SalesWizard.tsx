"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  FileText,
  Globe,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  billingLabel,
  customerOptions,
  dayOffset,
  dealLine,
  emptySale,
  endDate,
  leadStages,
  money,
  nextSaleId,
  planPrices,
  pretty,
  salesTeam,
  type Sale,
  type SaleCompany,
  type SalesFamily,
} from "./sales-model";
import "./workspace-setup.css";
import "./customer-wizard.css";
import "./sales.css";

type Option = { value: string; label: string; detail?: string };
const values = (list: string[]): Option[] => list.map((v) => ({ value: v, label: v }));
function Picker({
  label,
  value,
  choices,
  placeholder,
  choose,
}: {
  label: string;
  value: string;
  choices: Option[];
  placeholder?: string;
  choose: (key: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [filter, setFilter] = useState("");
  const host = useRef<HTMLDivElement>(null),
    listId = useId();
  const selected = choices.find((v) => v.value === value);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !host.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="ac-sale-field ac-sale-picker" ref={host}>
      <span>{label}</span>
      <button
        type="button"
        role="combobox"
        aria-controls={listId}
        aria-label={label}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setFilter("");
        }}
      >
        {selected?.label || placeholder || "Choose"}
        {selected?.detail && <small>· {selected.detail}</small>}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        >
          {choices.length > 8 && (
            <input
              type="search"
              autoFocus
              aria-label={"Search " + label.toLowerCase()}
              placeholder="Search…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
          {choices
            .filter((v) =>
              (v.label + " " + (v.detail ?? "")).toLowerCase().includes(filter.toLowerCase()),
            )
            .map((v) => (
              <button
                type="button"
                role="option"
                aria-selected={v.value === value}
                key={v.value}
                onClick={() => {
                  choose(v.value);
                  setOpen(false);
                }}
              >
                {v.label}
                {v.detail && <small>· {v.detail}</small>}
                {v.value === value && <Check size={13} />}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ac-sale-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
const notes: Record<string, string> = {
  Starter: "Small teams getting started",
  Growth: "Most customers pick this",
  Scale: "Larger teams, priority support",
  Enterprise: "Custom terms, SSO and a DPA",
  Custom: "Name it and set your own price",
};
const screens: Record<string, [string, string][]> = {
  leads: [
    ["Who's the lead?", "A new company, or more business from a customer you already have."],
    ["Who you're talking to", "The main contact. You can add more people on the lead page."],
    [
      "The deal",
      "What they might buy and when. Rough numbers are fine; you can change them as you learn more.",
    ],
  ],
  quotes: [
    ["Who is it for?", "An open lead or one of your customers, and who receives it."],
    ["Plan and seats", "You can add services, a discount and tax on the quote."],
    ["Ready to write", "It starts as a draft. Nothing is sent yet."],
  ],
  contracts: [
    ["New contract", "Who it's for and what to call it."],
    ["Plan and seats", "Pick a plan and how many people will use it."],
    ["Billing and term", "When it starts, how long it runs and how often you invoice."],
    ["Who signs?", "The customer's signer and the owner on your side."],
    ["Review the draft", "Check the details. You can still edit everything after."],
  ],
  won: [
    ["Add the customer", "The lead becomes a customer account with its history and contacts."],
    ["Bring people across", "These contacts join the customer. The first one signs the contract."],
    [
      "Draft the contract",
      "Prefilled from the lead. It's created as a draft, ready to send for signature.",
    ],
  ],
};

export function SalesWizard({
  family,
  source,
  win = false,
  all,
  onClose,
  onComplete,
}: {
  family: SalesFamily;
  source?: Sale;
  win?: boolean;
  all: Record<string, Sale | null>;
  onClose: () => void;
  onComplete: (s: Sale) => void;
}) {
  const records = Object.values(all).filter((s): s is Sale => !!s);
  const companies = customerOptions(records);
  const [step, setStep] = useState(0),
    [branch, setBranch] = useState(
      family === "leads"
        ? "new"
        : family === "quotes" && !source?.customerId
          ? "lead"
          : family === "quotes" && source?.family === "leads"
            ? "lead"
            : "customer",
    );
  const [info, setInfo] = useState<Sale>(() => {
    const s = emptySale(family, nextSaleId(family, all));
    if (!source) return s;
    return {
      ...s,
      company: source.company,
      customerId: source.customerId,
      contact: source.contact,
      role: source.role,
      email: source.email,
      plan: source.plan,
      seats: source.seats,
      annual: source.annual,
      owner: source.owner,
      leadId: source.family === "leads" ? source.id : source.leadId,
      quoteId: source.family === "quotes" ? source.id : "",
      website: source.website,
      location: source.location,
      employees: source.employees,
      start: win ? dayOffset(0) : s.start,
    };
  });
  const [customName, setCustomName] = useState("Custom"),
    [customPrice, setCustomPrice] = useState(360);
  const [newContact, setNewContact] = useState(false);
  const scroll = useRef<HTMLDivElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = modal.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
  }, [step]);
  const patch = (v: Partial<Sale>) => setInfo((old) => ({ ...old, ...v }));
  const options = companies.map((c) => ({ value: c.id, label: c.name })),
    company = companies.find((c) => c.id === info.customerId);
  const leadOptions = records.filter((s) => s.family === "leads" && !["Won", "Lost"].includes(s.status));
  const people = company?.contacts ?? [];
  function chooseCompany(id: string) {
    const c = companies.find((x) => x.id === id);
    if (!c) return;
    const p = c.contacts[0];
    patch({
      customerId: id,
      company: c.name,
      website: c.site,
      location: c.location,
      employees: c.employees,
      leadId: "",
      contact: p?.name ?? "",
      role: p?.role ?? "",
      email: p?.email ?? "",
    });
    setNewContact(!p);
  }
  function chooseLead(id: string) {
    const s = all[id];
    if (s)
      patch({
        leadId: id,
        company: s.company,
        customerId: s.customerId,
        contact: s.contact,
        email: s.email,
        role: s.role,
        plan: s.plan,
        seats: s.seats,
        owner: s.owner,
      });
  }
  const totalCount = win ? 3 : family === "contracts" ? 5 : 3,
    surface = win ? "won" : family,
    head = screens[surface][step],
    price = info.plan === "Custom" ? customPrice : (planPrices[info.plan] ?? 0),
    annual = price * info.seats,
    displayPlan = info.plan === "Custom" ? customName : info.plan;
  const title =
    info.title.trim() ||
    (family === "quotes"
      ? displayPlan + " plan for " + info.company
      : displayPlan + " plan subscription");
  const next =
    step === totalCount - 1
      ? win
        ? "Mark won"
        : family === "leads"
          ? "Add lead"
          : family === "quotes"
            ? "Write quote"
            : "Create draft"
      : "Continue";
  const end = endDate(info.start, info.term);
  const valid = win
    ? info.seats > 0 && !!info.start
    : family === "leads"
      ? step === 0
        ? !!info.company.trim()
        : step === 1
          ? !!info.contact.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email)
          : info.seats > 0 && !!info.expected
      : step === 0
        ? !!info.company && !!(info.leadId || info.customerId)
        : step === 1
          ? info.seats > 0 && price >= 0 && !!displayPlan.trim()
          : family === "contracts" && step === 2
            ? !!info.start
            : family === "contracts" && step === 3
              ? !!info.contact.trim()
              : true;
  function advance() {
    if (!valid) return;
    if (step < totalCount - 1) {
      setStep(step + 1);
      return;
    }
    const record = {
      ...info,
      title: family === "leads" ? info.company : title,
      employees: info.employees || "11-100",
      plan: displayPlan,
      annual,
      total: annual,
      items: [dealLine(displayPlan, info.seats, price, info.term)],
      end,
    };
    onComplete(record);
  }
  const pick = (label: string, key: keyof Sale, values1: string[]) => (
    <Picker
      label={label}
      value={String(info[key])}
      choices={values(values1)}
      choose={(v) => patch({ [key]: v })}
    />
  );
  const text = (label: string, key: keyof Sale, placeholder = "", type = "text") => (
    <Field label={label}>
      <input
        aria-label={label}
        type={type}
        placeholder={placeholder}
        value={String(info[key] ?? "")}
        onChange={(e) => patch({ [key]: e.target.value })}
      />
    </Field>
  );
  const seats = (
    <Field label="Seats">
      <div className="ac-sale-seats">
        <button
          type="button"
          aria-label="Fewer seats"
          onClick={() => patch({ seats: Math.max(1, info.seats - 1) })}
        >
          <Minus size={14} />
        </button>
        <input
          aria-label="Seats"
          type="number"
          min="1"
          value={info.seats || ""}
          onChange={(e) => patch({ seats: Math.max(0, Number(e.target.value)) })}
        />
        <button type="button" aria-label="More seats" onClick={() => patch({ seats: info.seats + 1 })}>
          <Plus size={14} />
        </button>
      </div>
    </Field>
  );
  const segmented = (label: string, opts: string[], current: string, choose: (v: string) => void) => (
    <div className="ac-sale-field">
      <span>{label}</span>
      <div className="ac-sale-segment">
        {opts.map((o) => (
          <button type="button" key={o} aria-pressed={o === current} onClick={() => choose(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
  const companySelect = (
    <Picker
      label="Customer"
      placeholder="Choose a customer"
      choices={options}
      value={info.customerId}
      choose={chooseCompany}
    />
  );
  const contacts = (
    <div className="ac-sale-field">
      <span>{family === "contracts" ? "Signer at " + info.company : "Send to"}</span>
      {people.length ? (
        people.map((p) => (
          <button
            key={p.id}
            className="ac-sale-person"
            type="button"
            aria-pressed={info.contact === p.name && !newContact}
            onClick={() => {
              setNewContact(false);
              patch({ contact: p.name, role: p.role, email: p.email });
            }}
          >
            <strong>{p.name}</strong>
            <small>
              {p.role} · {p.email}
            </small>
          </button>
        ))
      ) : info.contact ? (
        <div className="ac-sale-person">
          <strong>{info.contact}</strong>
          <small>
            {info.role} · {info.email}
          </small>
        </div>
      ) : null}
    </div>
  );
  const planSelect = (
    <Picker
      label="Plan"
      choices={Object.entries(planPrices).map(([p, amount]) => ({
        value: p,
        label: p + " · " + money(amount) + "/seat",
      }))}
      value={info.plan}
      choose={(v) => patch({ plan: v })}
    />
  );
  const contractReview = [
    ["Customer", info.company, 0],
    ["Title", title, 0],
    ["Plan", displayPlan + " · " + info.seats + " seats", 1],
    ["Value", money(annual) + " / yr", 1],
    ["Term", pretty(info.start) + " – " + pretty(end), 2],
    ["Billing", info.billing + " · " + (info.autoRenew ? "auto-renews" : "manual renewal"), 2],
    ["Signer", info.contact + (info.role ? ", " + info.role : ""), 3],
    ["Owner", info.owner, 3],
  ] as const;
  const quoteReview = [
    ["For", info.company, 0],
    ["Send to", info.contact + " · " + info.email, 0],
    ["Plan", displayPlan + ", " + info.seats + " seats", 1],
    ["Billing", billingLabel(info.billing), 1],
    ["Total a year", money(annual), -1],
  ] as const;
  return (
    <dialog
      ref={modal}
      className="ac-sale-wizard"
      aria-label={win ? "Mark lead won" : "New " + family.slice(0, -1)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="ac-setup ac-company-wizard">
        <aside className="ac-setup-preview ac-sale-preview">
          <Preview
            family={family}
            step={step}
            info={info}
            title={title}
            annual={annual}
            win={win}
            company={company}
          />
        </aside>
        <div className="ac-setup-pane">
          <header>
            <button type="button" aria-label="Back" disabled={!step} onClick={() => setStep(step - 1)}>
              <ChevronLeft size={17} />
            </button>
            <div>
              {Array.from({ length: totalCount }, (_, i) => (
                <i key={i} data-done={i <= step || undefined} />
              ))}
            </div>
            <span>
              {step + 1}/{totalCount}
            </span>
            <button aria-label="Close" type="button" onClick={onClose}>
              <X size={16} />
            </button>
          </header>
          <div className="ac-setup-scroll" ref={scroll}>
            <h2>{win && step === 0 && info.customerId ? "Add to " + info.company : head[0]}</h2>
            <p>
              {win && step === 0 && info.customerId
                ? "This is more business from an existing customer, so the contract goes on their account."
                : head[1]}
            </p>
            {win ? (
              <>
                {step === 0 ? (
                  <div className="ac-sale-person">
                    <strong>{info.company}</strong>
                    <small>
                      {[
                        company?.site,
                        company?.location,
                        company?.employees && company.employees + " employees",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {info.customerId && <small>Existing customer</small>}
                  </div>
                ) : step === 1 ? (
                  <div className="ac-sale-person">
                    <strong>{info.contact}</strong>
                    <small>
                      {info.role} · {info.email}
                    </small>
                    <small>Signs</small>
                  </div>
                ) : (
                  <>
                    {planSelect}
                    {seats}
                    {pick("Billing", "billing", ["Annual", "Quarterly", "Monthly"])}
                    <Picker
                      label="Term"
                      value={String(info.term)}
                      choices={[12, 24, 36].map((m) => ({ value: String(m), label: m + " months" }))}
                      choose={(v) => patch({ term: Number(v) })}
                    />
                    {text("Start", "start", "", "date")}
                    <p>
                      Annual value <strong>{money(annual)}</strong>
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                {step === 0 && family === "leads" && (
                  <>
                    <div className="ac-sale-options">
                      {[
                        ["new", "New company", "Someone who isn't a customer yet"],
                        ["customer", "Existing customer", "More seats, a bigger plan, an add-on"],
                      ].map(([key, n, desc]) => (
                        <button
                          key={key}
                          aria-pressed={branch === key}
                          onClick={() => {
                            setBranch(key);
                            patch({ company: "", customerId: "", contact: "", email: "", role: "" });
                          }}
                        >
                          <strong>{n}</strong>
                          <small>{desc}</small>
                        </button>
                      ))}
                    </div>
                    {branch === "new" ? (
                      <>
                        {text("Company name", "company", "Northwind Trading")}
                        {text("Website", "website", "northwind.com")}
                        <div className="ac-sale-pair">
                          {text("Location", "location", "Amsterdam, Netherlands")}
                          <Picker
                            label="Employees"
                            value={info.employees || "11-100"}
                            choices={values([
                              "1-10",
                              "11-100",
                              "100-199",
                              "200-500",
                              "500-1000",
                              "1000+",
                            ])}
                            choose={(v) => patch({ employees: v })}
                          />
                        </div>
                      </>
                    ) : (
                      companySelect
                    )}
                  </>
                )}
                {step === 0 && family === "quotes" && (
                  <>
                    <div className="ac-sale-options">
                      {[
                        ["lead", "An open lead", "A new deal"],
                        ["customer", "A customer", "An upgrade or more seats"],
                      ].map(([key, n, desc]) => (
                        <button
                          key={key}
                          aria-pressed={branch === key}
                          onClick={() => {
                            setBranch(key);
                            patch({ leadId: "", customerId: "", company: "", contact: "", email: "" });
                          }}
                        >
                          <strong>{n}</strong>
                          <small>{desc}</small>
                        </button>
                      ))}
                    </div>
                    {branch === "lead" ? (
                      <Picker
                        label="Lead"
                        placeholder="Choose an open lead"
                        value={info.leadId}
                        choices={leadOptions.map((s) => ({
                          value: s.id,
                          label: s.company,
                          detail: s.status,
                        }))}
                        choose={chooseLead}
                      />
                    ) : (
                      companySelect
                    )}
                    {info.company && contacts}
                  </>
                )}
                {step === 0 && family === "contracts" && (
                  <>
                    {companySelect}
                    {text("Title", "title", title)}
                  </>
                )}
                {step === 1 && family === "leads" && (
                  <>
                    {branch === "customer" && people.length > 0 && (
                      <>
                        {contacts}
                        <button
                          className="ac-sale-add-contact"
                          onClick={() => {
                            setNewContact(true);
                            patch({ contact: "", email: "", role: "" });
                          }}
                        >
                          New contact
                        </button>
                      </>
                    )}
                    {(branch === "new" || !people.length || newContact) && (
                      <>
                        {text("Full name", "contact", "Priya Raman")}
                        {text("Role", "role", "Head of Operations")}
                        {text("Email", "email", "name@company.com", "email")}
                      </>
                    )}
                  </>
                )}
                {step === 2 && family === "leads" && (
                  <>
                    {planSelect}
                    <Field label="Seats">
                      <input
                        type="number"
                        aria-label="Seats"
                        min="1"
                        value={info.seats || ""}
                        onChange={(e) => patch({ seats: Number(e.target.value) })}
                      />
                    </Field>
                    <p>About {money(annual)} a year</p>
                    {text("Expected close", "expected", "", "date")}
                    <div className="ac-sale-pair">
                      {pick("Stage", "status", leadStages.slice(0, 4))}
                      {pick("Source", "source", [
                        "Website form",
                        "Referral",
                        "Outbound",
                        "Event",
                        "Partner",
                        "Other",
                      ])}
                    </div>
                    {pick("Owner", "owner", salesTeam)}
                  </>
                )}
                {step === 1 && family !== "leads" && (
                  <>
                    <div className={"ac-sale-plans " + family}>
                      {[...Object.keys(planPrices), ...(family === "contracts" ? ["Custom"] : [])].map(
                        (n) => (
                          <button
                            key={n}
                            aria-pressed={info.plan === n}
                            onClick={() => patch({ plan: n })}
                          >
                            <span>
                              <strong>{n}</strong>
                              <small>
                                {family === "quotes"
                                  ? money(planPrices[n]) + " a seat a year"
                                  : notes[n]}
                              </small>
                            </span>
                            {family === "contracts" && (
                              <span>
                                <strong>{n === "Custom" ? "Your price" : money(planPrices[n])}</strong>
                                <small>{n === "Custom" ? "set below" : "per seat / yr"}</small>
                              </span>
                            )}
                          </button>
                        ),
                      )}
                    </div>
                    {info.plan === "Custom" && (
                      <div className="ac-sale-pair">
                        <Field label="Plan name">
                          <input value={customName} onChange={(e) => setCustomName(e.target.value)} />
                        </Field>
                        <Field label="Price per seat">
                          <input
                            type="number"
                            min="0"
                            value={customPrice}
                            onChange={(e) => setCustomPrice(Number(e.target.value))}
                          />
                        </Field>
                      </div>
                    )}
                    {seats}
                    {family === "quotes" ? (
                      segmented(
                        "Billing",
                        ["Billed yearly", "Billed quarterly", "Billed monthly"],
                        billingLabel(info.billing),
                        (v) =>
                          patch({
                            billing: v.endsWith("monthly")
                              ? "Monthly"
                              : v.endsWith("quarterly")
                                ? "Quarterly"
                                : "Annual",
                          }),
                      )
                    ) : (
                      <p>{money(annual)} per year</p>
                    )}
                  </>
                )}
                {step === 2 && family === "contracts" && (
                  <>
                    {text("Start date", "start", "", "date")}
                    {segmented(
                      "Term",
                      ["12 months", "24 months", "36 months"],
                      info.term + " months",
                      (v) => patch({ term: parseInt(v) }),
                    )}
                    {segmented("Billing", ["Monthly", "Quarterly", "Annual"], info.billing, (v) =>
                      patch({ billing: v }),
                    )}
                    <button
                      className="ac-sale-person"
                      role="switch"
                      aria-label="Auto-renew"
                      aria-checked={info.autoRenew}
                      onClick={() => patch({ autoRenew: !info.autoRenew })}
                    >
                      <strong>Auto-renew</strong>
                      <small>
                        {info.autoRenew
                          ? "Renews on " + pretty(end) + " unless cancelled"
                          : "Ends on " + pretty(end)}
                      </small>
                    </button>
                  </>
                )}
                {step === 3 && family === "contracts" && (
                  <>
                    {contacts}
                    {!people.length && text("Signer", "contact", "Full name")}
                    {!people.length && text("Email", "email", "name@company.com", "email")}
                    <div className="ac-sale-field">
                      <span>Owner on your team</span>
                      <div className="ac-sale-options">
                        {salesTeam.map((person) => (
                          <button
                            key={person}
                            aria-pressed={person === info.owner}
                            onClick={() => patch({ owner: person })}
                          >
                            {person}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                {step === totalCount - 1 && family !== "leads" && (
                  <div className="ac-sale-review">
                    {(family === "quotes" ? quoteReview : contractReview).map(([n, v, i]) => (
                      <div key={n}>
                        <small>{n}</small>
                        <strong>{v}</strong>
                        {i >= 0 && <button onClick={() => setStep(i)}>Edit</button>}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <footer>
            <button className="ac-shell-primary" disabled={!valid} type="button" onClick={advance}>
              {next}
            </button>
          </footer>
        </div>
      </div>
    </dialog>
  );
}
function Preview({
  family,
  step,
  info,
  title,
  annual,
  win,
  company,
}: {
  family: SalesFamily;
  step: number;
  info: Sale;
  title: string;
  annual: number;
  win: boolean;
  company: SaleCompany | undefined;
}) {
  return (
    <div className={"ac-sale-preview-stack preview-" + family}>
      <div className="ac-sale-preview-card">
        {win || family === "leads" ? (
          <>
            <header>
              <i />
              <span>
                <strong>{info.company || "New company"}</strong>
                <small>● {win ? "Won" : info.status}</small>
              </span>
            </header>
            <div className="ac-sale-preview-person">
              {info.contact ? (
                <>
                  <Building2 size={18} />
                  {info.contact}
                </>
              ) : (
                <>
                  <i className="ac-sale-skeleton-circle" />
                  <i className="ac-sale-skeleton-line" />
                </>
              )}
            </div>
            {win ? (
              <dl>
                <dt>Customer account</dt>
                <dd>{info.company}</dd>
                <dt>Contacts</dt>
                <dd>1 person</dd>
                <dt>Draft contract</dt>
                <dd>{money(annual)} / yr</dd>
              </dl>
            ) : (
              <div className="ac-sale-amount">
                <small>Value</small>
                {step === 2 ? (
                  <strong>{money(annual) + " / yr"}</strong>
                ) : (
                  <i className="ac-sale-skeleton-line" />
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <small>{family === "quotes" ? "Quote" : company?.name || "Choose a customer"}</small>
            <h3>{family === "quotes" && !info.company ? "For…" : title}</h3>
            <div className="ac-sale-preview-person">
              {family === "quotes" ? <FileText size={16} /> : <Globe size={16} />}
              <span>
                {family === "quotes" ? "Prepared for" : "Order form · Draft"}
                <strong>{family === "quotes" && info.contact}</strong>
                <small>{info.role}</small>
              </span>
            </div>
            {step > 0 && (
              <dl>
                <dt>Plan</dt>
                <dd>
                  {info.plan} · {info.seats} seats
                </dd>
                <dt>{family === "quotes" ? "Total a year" : "Value"}</dt>
                <dd>{money(annual)}</dd>
                {family === "contracts" && step > 1 && (
                  <>
                    <dt>Term</dt>
                    <dd>
                      {pretty(info.start)} – {pretty(endDate(info.start, info.term))}
                    </dd>
                  </>
                )}
              </dl>
            )}
            {((family === "quotes" && step === 2) || (family === "contracts" && step === 4)) && (
              <b>DRAFT</b>
            )}
          </>
        )}
      </div>
      {!win && family === "leads" && (
        <div className="ac-sale-preview-stages">
          {leadStages.slice(0, 5).map((v, i) => (
            <span key={v} data-done={i <= leadStages.indexOf(info.status)}>
              <i />
              {v}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
