"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Bug,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Lightbulb,
  Link2,
  MessagesSquare,
  Search,
  Sparkles,
  Type,
  Users,
  X,
} from "lucide-react";
import { Avatar, defaultTheme, staff, type Theme } from "./shell-data";
import "./shell-panels.css";

export function ShellDialog({
  title,
  subtitle,
  children,
  footer,
  onClose,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  className?: string;
}) {
  return (
    <div className="ac-shell-modal-layer">
      <button
        className="ac-shell-underlay"
        aria-label={`Dismiss ${title}`}
        onClick={onClose}
      />
      <section
        className={`ac-shell-dialog ac-standard-dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="ac-dialog-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            className="ac-shell-icon-button"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>
        <div className="ac-dialog-content">{children}</div>
        {footer && <footer className="ac-dialog-footer">{footer}</footer>}
      </section>
    </div>
  );
}

const palette = {
  Neutral: "#09090b",
  Blue: "#2563eb",
  Violet: "#7c3aed",
  Rose: "#e11d48",
  Orange: "#ea580c",
  Green: "#16a34a",
  Teal: "#0d9488",
};
const groupOptions: {
  key: keyof Theme;
  label: string;
  values: string[];
  note?: string;
}[] = [
  {
    key: "appearance",
    label: "Appearance",
    values: ["Light", "Dark", "System"],
  },
  { key: "color", label: "Theme colour", values: Object.keys(palette) },
  { key: "density", label: "Density", values: ["Comfortable", "Compact"] },
  {
    key: "layout",
    label: "Layout style",
    values: ["Modern", "Classic"],
    note: "Phones always use Classic.",
  },
  {
    key: "font",
    label: "Font",
    values: [
      "Inter",
      "Geist",
      "Geist Mono",
      "JetBrains Mono",
      "Source Serif 4",
      "Literata",
    ],
  },
];
export function ShellThemes({
  theme,
  onChange,
  onClose,
}: {
  theme: Theme;
  onChange: (t: Theme) => void;
  onClose: () => void;
}) {
  return (
    <ShellDialog
      title="Themes"
      subtitle="Changes apply straight away."
      onClose={onClose}
      className="ac-themes"
      footer={
        <>
          <button
            disabled={JSON.stringify(theme) === JSON.stringify(defaultTheme)}
            onClick={() => onChange(defaultTheme)}
          >
            Reset to defaults
          </button>
          <button className="ac-shell-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {groupOptions.map(({ key, label, values, note }) => (
        <section key={key}>
          <h3>
            {label}
            {note && <span>{note}</span>}
          </h3>
          <div
            className={`ac-theme-options ac-theme-${key}`}
            role="group"
            aria-label={label}
          >
            {values.map((v) => (
              <button
                key={v}
                aria-pressed={theme[key] === v}
                onClick={() => onChange({ ...theme, [key]: v })}
              >
                {key === "color" ? (
                  <i style={{ background: palette[v as keyof typeof palette] }}>
                    {theme.color === v && <Check size={15} />}
                  </i>
                ) : key === "font" ? (
                  <b>Aa</b>
                ) : (
                  <i data-preview={v}>
                    <b />
                    <span />
                    <span />
                    <em />
                  </i>
                )}
                <span>{v}</span>
                {key === "font" && (
                  <small>
                    {v.endsWith("Mono")
                      ? "Mono"
                      : ["Source Serif 4", "Literata"].includes(v)
                        ? "Serif"
                        : "Sans serif"}
                  </small>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </ShellDialog>
  );
}

const resources = [
  { title: "Glossary", href: "https://help.accordee.app/glossary", Icon: Type },
  {
    title: "Community",
    href: "https://help.accordee.app/community",
    Icon: Users,
  },
  {
    title: "New features",
    href: "https://help.accordee.app/changelog",
    Icon: Sparkles,
  },
];
const contactLinks = [
  {
    title: "Request a feature",
    href: "https://help.accordee.app/feature-requests",
    Icon: Lightbulb,
  },
];
export function ShellHelp({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("");
  const [topic, setTopic] = useState("Question");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const matching = (title: string) =>
    title.toLowerCase().includes(query.toLowerCase().trim());
  const contact = (title: string) => {
    setView(title);
    setMessage("");
    setSubmitted(false);
  };
  return (
    <>
      <button
        className="ac-help-underlay"
        aria-label="Dismiss help"
        onClick={onClose}
      />
      <aside className="ac-help" aria-label="Help">
        <div className="ac-help-top">
          {view && (
            <button onClick={() => setView("")}>
              <ChevronLeft size={16} /> Help
            </button>
          )}
          <button aria-label="Close help" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        {!view ? (
          <>
            <h2>
              Hi Jane,
              <br />
              How can we help?
            </h2>
            <label className="ac-help-search">
              <Search size={16} />
              <input
                aria-label="Search help articles"
                value={query}
                placeholder="Search for help"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {matching("Send us a message") && (
              <button
                className="ac-help-message"
                onClick={() => contact("Send us a message")}
              >
                <i>
                  <MessagesSquare size={20} />
                </i>
                <span>
                  Send us a message
                  <small>🟢&ensp;We typically reply in 5 minutes or less</small>
                </span>
                <ChevronRight size={14} />
              </button>
            )}
            <div className="ac-help-links">
              <h3>More resources</h3>
              {resources
                .filter((r) => matching(r.title))
                .map(({ title, href, Icon }) => (
                  <a href={href} target="_blank" rel="noopener" key={title}>
                    <Icon size={16} />
                    {title}
                    <ArrowUpRight size={14} />
                  </a>
                ))}
              <h3>Contact us</h3>
              {contactLinks
                .filter((r) => matching(r.title))
                .map(({ title, href, Icon }) => (
                  <a href={href} target="_blank" rel="noopener" key={title}>
                    <Icon size={16} />
                    {title}
                    <ArrowUpRight size={14} />
                  </a>
                ))}
              {matching("Report a bug") && (
                <button onClick={() => contact("Report a bug")}>
                  <Bug size={16} />
                  Report a bug
                  <ChevronRight size={14} />
                </button>
              )}
            </div>
            <footer>
              <a
                href="https://help.accordee.app/status"
                target="_blank"
                rel="noopener"
              >
                <i />
                Service status
              </a>
            </footer>
          </>
        ) : (
          <>
            <h2>{view}</h2>
            <p>
              Our team is online now and usually replies in about 5 minutes.
              We&apos;ll answer here and by email.
            </p>
            {submitted ? (
              <div className="ac-help-ack" role="status">
                <Check size={18} />
                Message saved in this demo.
              </div>
            ) : (
              <form
                className="ac-help-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (message.trim()) setSubmitted(true);
                }}
              >
                <label>Topic</label>
                <div>
                  {["Question", "Billing", "Account", "Something else"].map(
                    (v) => (
                      <button
                        type="button"
                        key={v}
                        aria-pressed={topic === v}
                        onClick={() => setTopic(v)}
                      >
                        {v}
                      </button>
                    ),
                  )}
                </div>
                <label htmlFor="accordee-help-message">Message</label>
                <textarea
                  id="accordee-help-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
                <button className="ac-shell-primary" disabled={!message.trim()}>
                  Send message
                </button>
              </form>
            )}
          </>
        )}
      </aside>
    </>
  );
}

const shareStaff = [
  ["Jane Moore", "Workspace admin"],
  ["John Harry", "Account manager"],
  ["Lily Sinh Katty", "Customer success"],
  ["Veronica Han", "Admin"],
];
function downloadText(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportConversation(title: string, format: string) {
  const conversation = document.querySelector<HTMLElement>(
    '.ac-conversation [role="log"],[role="log"],.ac-conversation,[data-chat-transcript]',
  );
  const content = conversation?.innerText.trim() || title;
  if (format === "PDF") {
    const ascii = content
      .normalize("NFKD")
      .replace(/[^ -~\n]/g, " ")
      .slice(0, 2700);
    const lines = (
      ascii.match(/[^\n]{1,84}(?:\s|$)|[^\n]{1,84}/g) || [title]
    ).slice(0, 48);
    const safe = (s: string) => s.trim().replace(/([\\()])/g, "\\$1");
    const stream =
      "BT /F1 11 Tf 48 760 Td 14 TL " +
      lines.map((s) => "(" + safe(s) + ") Tj T*").join("\n") +
      " ET";
    const parts = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    parts.forEach((part, i) => {
      offsets.push(pdf.length);
      pdf += i + 1 + " 0 obj\n" + part + "\nendobj\n";
    });
    const start = pdf.length;
    pdf +=
      "xref\n0 6\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((v) => String(v).padStart(10, "0") + " 00000 n \n")
        .join("") +
      `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
    downloadText(title + ".pdf", pdf, "application/pdf");
  } else if (format === "HTML") {
    const doc = document.implementation.createHTMLDocument(title);
    const pre = doc.createElement("pre");
    pre.textContent = content;
    doc.body.appendChild(pre);
    downloadText(
      title + ".html",
      "<!doctype html>" + doc.documentElement.outerHTML,
      "text/html;charset=utf-8",
    );
  } else downloadText(title + ".md", content, "text/markdown;charset=utf-8");
}
export function ShellShare({ title }: { title: string }) {
  const [mode, setMode] = useState("Specific people");
  const [added, setAdded] = useState(["Veronica Han"]);
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const shareUrl = typeof window === "undefined" ? "" : window.location.href;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="ac-share">
      <div className="ac-share-heading">
        <strong>Share chat</strong>
        <p>Send a link or export the conversation.</p>
      </div>
      <p>Share as link:</p>
      {[
        ["Specific people", "Only people you invite can open it"],
        ["Anyone with the link", "Public, no sign-in needed"],
      ].map(([name, desc]) => (
        <button
          role="radio"
          aria-checked={mode === name}
          key={name}
          onClick={() => setMode(name)}
        >
          <i />
          <span>
            <strong>{name}</strong>
            <em>{desc}</em>
          </span>
          {mode === name && <Check size={14} />}
        </button>
      ))}
      {mode === "Specific people" && (
        <>
          <div className="ac-share-people">
            {added.map((n) => (
              <span key={n}>
                <Avatar
                  file={staff.find((s) => s.name === n)?.avatar ?? "a03"}
                />
                {n}
                <button
                  aria-label={`Remove ${n}`}
                  onClick={() =>
                    setAdded((list) => list.filter((x) => x !== n))
                  }
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              placeholder="Add more..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ac-share-choices">
            {shareStaff
              .filter(
                ([n]) =>
                  !added.includes(n) &&
                  n.toLowerCase().includes(search.toLowerCase()),
              )
              .map(([n, role]) => (
                <button
                  key={n}
                  onClick={() => {
                    setAdded((list) => [...list, n]);
                    setSearch("");
                  }}
                >
                  <Avatar
                    file={staff.find((s) => s.name === n)?.avatar ?? "a03"}
                  />
                  <span>{n}</span>
                  <em>{role}</em>
                </button>
              ))}
          </div>
        </>
      )}
      <div className="ac-copy-link">
        <Link2 size={15} />
        <span>{shareUrl}</span>
        <button onClick={copy} className="ac-shell-primary">
          {copied
            ? "Copied"
            : mode === "Specific people"
              ? "Copy & invite"
              : "Copy link"}
        </button>
      </div>
      <hr />
      <p>Export as:</p>
      {[
        ["PDF", ".pdf"],
        ["HTML", ".html"],
        ["Markdown", ".md"],
      ].map(([name, ext]) => (
        <button
          className="ac-share-export"
          key={name}
          onClick={() => exportConversation(title, name)}
        >
          <FileText size={15} />
          <span>{name}</span>
          <em>{ext}</em>
        </button>
      ))}
    </div>
  );
}

const emailMatch = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function ShellInvite({
  workspace,
  onClose,
}: {
  workspace: string;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState("Member");
  const [people, setPeople] = useState<{ email: string; role: string }[]>([]);
  const [review, setReview] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = typeof window === "undefined" ? "" :
    window.location.origin + "/home?" + new URLSearchParams({ workspace });
  function add(value: string) {
    const tokens = value
      .split(/[,;\s]+/)
      .filter((email) => emailMatch.test(email));
    if (!tokens.length) return;
    setPeople((current) => [
      ...current,
      ...tokens
        .filter((email) => !current.some((p) => p.email === email))
        .map((email) => ({ email, role })),
    ]);
    setDraft("");
  }
  return (
    <ShellDialog
      title={review ? "Review invitations" : "Invite your team"}
      subtitle={
        review
          ? workspace
          : "Add emails one by one or paste a list. Pick what each person can do."
      }
      onClose={onClose}
      footer={
        <>
          <span>{review ? "2/2" : "1/2"}</span>
          <button
            className="ac-shell-primary"
            disabled={!people.length}
            onClick={() => (review ? onClose() : setReview(true))}
          >
            {review
              ? "Done"
              : people.length
                ? "Continue"
                : "Add at least one email"}
          </button>
        </>
      }
    >
      <div className="ac-workspace-form">
        {!review && (
          <>
            <label>
              Email addresses
              <input
                placeholder="name@company.com"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPaste={(e) => {
                  const v = e.clipboardData.getData("text");
                  if (v.includes(",") || v.includes("\n")) {
                    e.preventDefault();
                    add(v);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    add(draft);
                  }
                }}
              />
            </label>
            <select
              aria-label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {["Member", "Admin", "Guest"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <p>
              Press Enter or comma to add. Paste a whole list to add them all.
            </p>
          </>
        )}
        {people.length ? (
          people.map((p) => (
            <div className="ac-invite-row" key={p.email}>
              <span>{p.email}</span>
              <em>{p.role}</em>
              <button
                aria-label={`Remove ${p.email}`}
                onClick={() =>
                  setPeople((v) => v.filter((x) => x.email !== p.email))
                }
              >
                <X size={14} />
              </button>
            </div>
          ))
        ) : (
          <div className="ac-empty-invite">
            <Users size={24} />
            <strong>No one added yet</strong>
            <p>
              People you add show up here, and around {workspace} on the left.
            </p>
          </div>
        )}
        {!review && (
          <>
            <label>Local workspace link</label>
            <div className="ac-copy-link">
              <span>{link}</span>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </>
        )}
      </div>
    </ShellDialog>
  );
}
