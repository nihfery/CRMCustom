"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Check, ChevronLeft, Plus, Upload, X } from "lucide-react";
import {
  Avatar,
  avatarSrc,
  readWorkspaceLogo,
  countries,
  staff,
  type WorkspaceProfile,
} from "./shell-data";
import "./workspace-setup.css";

const topics = [
  "Sales",
  "Customer success",
  "Renewals",
  "Invoicing",
  "Collections",
  "Onboarding",
  "Support",
  "Marketing",
  "Partnerships",
  "Procurement",
  "Legal & contracts",
  "Finance",
  "Analytics",
  "AI automation",
  "Recruiting",
  "Fundraising",
];
const stages = [
  [
    "Create your workspace",
    "Name it and pick a logo. You can change both later.",
  ],
  [
    "What does your team work on?",
    "Pick a few. Agents and dashboards start from these.",
  ],
  ["Invite your team", "Add the people who'll work in this workspace."],
  [
    "Connect your apps",
    "Bring in payments, calendars and messages from day one.",
  ],
];
const apps = [
  [
    "Stripe MCP",
    "Import payments and refunds into Transactions",
    "apps/stripe",
  ],
  [
    "Google Calendar",
    "Book check-ins and see meetings on records",
    "apps/gcal",
  ],
  ["Slack", "Post workflow updates and alerts to channels", "apps/slack"],
  [
    "Google Drive",
    "Attach Drive files to customers and contracts",
    "discovery/gdrive",
  ],
  [
    "QuickBooks",
    "Sync invoices and payments with QuickBooks",
    "discovery/quickbooks",
  ],
  ["Notion", "Publish digests and link pages to records", "apps/notion"],
];
const initials = (name: string) => (name.trim()[0] || "Y").toUpperCase();
const toggle = (values: string[], value: string) =>
  values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];
function appIcon(asset: string) {
  return (
    <i
      className="ac-setup-app-icon"
      style={{ backgroundImage: 'url("/sites/accordee/' + asset + '.png")' }}
    />
  );
}
export function WorkspaceSetup({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, logo: string, profile: WorkspaceProfile) => void;
}) {
  const [step, setStep] = useState(0),
    [name, setName] = useState(""),
    [handle, setHandle] = useState(""),
    [manualHandle, setManualHandle] = useState(false),
    [logo, setLogo] = useState("a01"),
    [country, setCountry] = useState("United States");
  const [focus, setFocus] = useState<string[]>([]),
    [email, setEmail] = useState(""),
    [role, setRole] = useState("Member"),
    [invites, setInvites] = useState<WorkspaceProfile["invites"]>([]),
    [connected, setConnected] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  function go(next: number) {
    setStep(next);
    scroll.current?.scrollTo(0, 0);
  }
  const invite = (value: string) => {
    setInvites((items) =>
      items.some((v) => v.name === value)
        ? items.filter((v) => v.name !== value)
        : [...items, { name: value, role }],
    );
  };
  const currentLogo = (
    <i
      className="ac-setup-logo"
      style={{ backgroundImage: `url("${avatarSrc(logo)}")` }}
    >
      {initials(name)}
    </i>
  );
  const suggested = staff.slice(1);
  return (
    <div className="ac-setup-layer">
      <button
        className="ac-setup-underlay"
        aria-label="Dismiss workspace setup"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={stages[step][0]}
        className="ac-setup"
      >
        <div className="ac-setup-preview" data-step={step} aria-hidden="true">
          {step === 0 && (
            <div className="ac-setup-demo">
              <div>
                {currentLogo}
                <strong>{name || "Your workspace"}</strong>
              </div>
              <span />
              <i />
              <i />
              <i />
              <aside>
                <i />
                <i />
                <i />
              </aside>
            </div>
          )}
          {step === 1 && (
            <div className="ac-setup-topic-cloud">
              {topics.slice(0, 12).map((t, i) => (
                <span
                  key={t}
                  data-selected={focus.includes(t) || undefined}
                  style={
                    { "--tilt": ((i % 3) - 1) * 4 + "deg" } as CSSProperties
                  }
                >
                  {t}
                </span>
              ))}
            </div>
          )}
          {(step === 2 || step === 3) && (
            <div className="ac-setup-orbit">
              {currentLogo}
              {(step === 2
                ? [
                    {
                      icon: <Avatar file={staff[0].avatar} />,
                      name: "Jane Moore",
                    },
                    ...invites.slice(0, 5).map((p, i) => ({
                      icon: (
                        <Avatar
                          file={
                            staff.find((s) => s.name === p.name)?.avatar ||
                            staff[(i + 1) % staff.length].avatar
                          }
                        />
                      ),
                      name: p.name,
                    })),
                  ]
                : apps.map(([name, , asset]) => ({
                    name,
                    icon: appIcon(asset),
                  }))
              ).map(({ icon, name }, i) => (
                <span
                  key={name}
                  data-connected={
                    step === 2 || connected.includes(name) || undefined
                  }
                  style={
                    {
                      "--angle":
                        360 *
                          (i /
                            (step === 2
                              ? Math.max(3, invites.length + 1)
                              : 6)) +
                        "deg",
                    } as CSSProperties
                  }
                >
                  {icon}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="ac-setup-pane">
          <header>
            <button
              aria-label="Back"
              disabled={step === 0}
              onClick={() => go(step - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <div>
              {stages.map(([t], i) => (
                <i key={t} data-done={i <= step || undefined} />
              ))}
            </div>
            <span>{step + 1}/{stages.length}</span>
            <button aria-label="Close" onClick={onClose}>
              <X size={15} />
            </button>
          </header>
          <div className="ac-setup-scroll" ref={scroll}>
            <h2>{stages[step][0]}</h2>
            <p>{stages[step][1]}</p>
            {step === 0 && (
              <>
                <div className="ac-setup-brand">
                  {currentLogo}
                  <div>
                    <strong>Company logo</strong>
                    <div className="ac-setup-logos">
                      {Array.from(
                        { length: 10 },
                        (_, i) => "a" + String(i + 1).padStart(2, "0"),
                      ).map((v) => (
                        <button
                          aria-label="Use this logo"
                          aria-pressed={logo === v}
                          key={v}
                          onClick={() => setLogo(v)}
                          style={{ backgroundImage: `url("${avatarSrc(v)}")` }}
                        />
                      ))}
                    </div>
                    <input
                      type="file"
                      hidden
                      ref={file}
                      accept="image/png,image/jpeg,image/gif"
                      onChange={async (e) => {
                        const img = e.target.files?.[0];
                        if (img) {
                          const loaded = await readWorkspaceLogo(img).catch(() => "");
                          if (loaded) setLogo(loaded);
                        }
                      }}
                    />
                    <button
                      className="ac-setup-small"
                      onClick={() => file.current?.click()}
                    >
                      <Upload size={13} />
                      Upload
                    </button>
                    <small>
                      PNG, JPEG or GIF under 10MB, ideally 400×400px.
                    </small>
                  </div>
                </div>
                <label>
                  Company name
                  <input
                    autoFocus
                    value={name}
                    placeholder="Enter your company name…"
                    maxLength={40}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!manualHandle)
                        setHandle(
                          e.target.value
                            .toLowerCase()
                            .trim()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/-$/, ""),
                        );
                    }}
                  />
                </label>
                <label>
                  Workspace handle
                  <span className="ac-setup-handle">
                    <span aria-hidden="true">@</span>
                    <input
                      aria-label="Workspace handle"
                      value={handle}
                      placeholder="my-workspace"
                      onChange={(e) => {
                        setManualHandle(true);
                        setHandle(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, ""),
                        );
                      }}
                    />
                  </span>
                </label>
                <label>
                  Billing country
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {countries.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {step === 1 && (
              <div className="ac-setup-pills">
                {topics.map((t) => (
                  <button
                    aria-pressed={focus.includes(t)}
                    key={t}
                    onClick={() => setFocus((v) => toggle(v, t))}
                  >
                    {focus.includes(t) && <Check size={13} />} {t}
                  </button>
                ))}
              </div>
            )}
            {step === 2 && (
              <>
                <form
                  className="ac-setup-invite-entry"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      email.trim() &&
                      !invites.some((p) => p.name === email.trim())
                    )
                      setInvites((v) => [...v, { name: email.trim(), role }]);
                    setEmail("");
                  }}
                >
                  <input
                    aria-label="Email address"
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <select
                    aria-label="Role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    {["Admin", "Member", "Guest"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <button className="ac-setup-small">Add</button>
                </form>
                {invites.length > 0 && (
                  <div className="ac-setup-invite-list">
                    {invites.map((p) => (
                      <div key={p.name}>
                        <span>{p.name}</span>
                        {p.role}
                        <button
                          aria-label={"Remove " + p.name}
                          onClick={() => invite(p.name)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <label>People you work with</label>
                <div className="ac-setup-pills">
                  {suggested.map((p) => (
                    <button
                      key={p.name}
                      aria-pressed={invites.some((r) => r.name === p.name)}
                      onClick={() => invite(p.name)}
                    >
                      <Avatar file={p.avatar} />
                      {p.name}
                      {invites.some((r) => r.name === p.name) ? (
                        <Check size={13} />
                      ) : (
                        <Plus size={13} />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 3 && (
              <div className="ac-setup-app-list">
                {apps.map(([name, description, asset]) => (
                  <div key={name}>
                    {appIcon(asset)}
                    <span>
                      {name}
                      <small>{description}</small>
                    </span>
                    <button
                      aria-pressed={connected.includes(name)}
                      className="ac-setup-small"
                      onClick={() => setConnected((v) => toggle(v, name))}
                    >
                      {connected.includes(name) ? "Connected" : "Connect"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <footer>
            <button
              className="ac-shell-primary"
              disabled={step === 0 && (!name.trim() || !handle.trim())}
              onClick={() =>
                step === stages.length - 1
                  ? onCreate(name.trim(), logo, {
                      handle,
                      country,
                      focus,
                      invites,
                      apps: connected,
                    })
                  : go(step + 1)
              }
            >
              {step === stages.length - 1 ? "Create " + name : "Continue"}
            </button>
            {step > 0 && step < stages.length - 1 && (
              <button onClick={() => go(step + 1)}>Skip for now</button>
            )}
          </footer>
        </div>
      </section>
    </div>
  );
}
