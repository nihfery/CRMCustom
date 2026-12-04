"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  ChevronDown,
  Inbox,
  ListFilter,
  Paperclip,
  Settings,
  Sparkles,
  SquarePen,
  Star,
  X,
} from "lucide-react";
import { applyMailDraft, mailSeed, type Folder, type MailState } from "./mail-model";
import emailData from "./communications-emails.json";
import { ChatPopover } from "./ChatPopover";
import {
  CommAvatar,
  CommDialog,
  CommHandle,
  localTime,
  paneStyle,
  SearchBox,
  useCommStorage,
  type CommThread,
  type ThreadAction,
} from "./CommunicationShared";
import { emptyMail, MailComposer, type MailDraft } from "./MailComposer";
import { MailDetail } from "./MailDetail";
import { assetRoot } from "./shared";

const folders: Folder[] = ["Inbox", "Starred", "Sent", "Drafts", "Archive"];
const dates = ["Any time", "Last 7 days", "Last 30 days", "Last 3 months"];
const noFilter = { from: "", to: "", domain: "", date: dates[0], company: "", files: false };

function inFolder(data: MailState, folder: Folder) {
  return folder === "Starred"
    ? data.rows.filter((row) => row.starred)
    : data.folders[folder]
        .map((id) => data.rows.find((row) => row.id === id))
        .filter((row): row is CommThread => Boolean(row));
}

function withinDateRange(thread: CommThread, period: string) {
  if (period === "Any time" || thread.id.startsWith("EM-L-")) return true;
  const stamp = thread.letters.at(-1)?.date.match(/([A-Z][a-z]{2}) (\d{1,2}),/);
  if (!stamp) return true;
  const age =
    (Date.UTC(2026, 9, 27) - Date.parse(stamp[1] + " " + stamp[2] + ", 2026 UTC")) / 86_400_000;
  return age < (period === "Last 7 days" ? 7 : period === "Last 30 days" ? 30 : 92);
}

export function EmailWorkspace() {
  const [data, update] = useCommStorage<MailState>("accordee-local:mailbox:v1", mailSeed);
  const [folder, setFolder] = useState<Folder>("Inbox");
  const [selected, setSelected] = useState(emailData.folders.Inbox[0]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(noFilter);
  const [popup, setPopup] = useState<"filters" | "folders" | "suggested" | null>(null);
  const [composer, setComposer] = useState<MailDraft | null>(null);
  const [width, setWidth] = useState(440);
  const [notice, setNotice] = useState("");
  const [suggested, updateSuggested] = useCommStorage<string[]>(
    "accordee-local:suggested-email-records",
    [],
  );
  const initialQuery = useRef(false);
  const lastViewed = useRef("");
  const buttons = inFolder(data, folder);
  const visible = buttons.filter((row) => {
    const record = [row.sender, row.subject, row.preview, row.company, ...row.letters.map((l) => l.body)]
      .join(" ")
      .toLowerCase();
    const match = (a: string, b: string) => a.toLowerCase().includes(b.trim().toLowerCase());
    if (
      !match(record, search) ||
      !match(row.sender + row.letters.map((l) => l.addr).join(" "), filters.from) ||
      !match(row.letters.map((l) => l.to).join(" "), filters.to) ||
      !match(row.letters.map((l) => l.addr).join(" "), filters.domain)
    )
      return false;
    if (filters.company && row.company !== filters.company) return false;
    if (filters.files && !row.files) return false;
    return withinDateRange(row, filters.date);
  });
  const thread = visible.find((item) => item.id === selected) ?? visible[0];
  const addresses = [
    ...new Set(
      data.rows.flatMap((row) => row.letters.map((letter) => letter.addr ?? "")).filter(Boolean),
    ),
  ];
  const companies = [...new Set(data.rows.map((row) => row.company).filter(Boolean))].sort();
  const filterCount = [
    filters.from,
    filters.to,
    filters.domain,
    filters.company,
    filters.files,
    filters.date !== dates[0],
  ].filter(Boolean).length;

  useEffect(() => {
    if (initialQuery.current) return;
    initialQuery.current = true;
    const params = new URLSearchParams(location.search);
    const id = params.get("thread") || params.get("id") || location.hash.slice(1);
    if (id)
      requestAnimationFrame(() => {
        const pick = mailSeed.rows.find((row) => row.id === id);
        if (pick) {
          setSelected(id);
          setFolder(
            folders.find((name) => name !== "Starred" && mailSeed.folders[name].includes(id)) ?? "Inbox",
          );
          setMobileOpen(true);
        }
      });
    const to = params.get("to");
    if (to) requestAnimationFrame(() => setComposer({ ...emptyMail, to }));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const id = thread?.id;
    if (!id || id === lastViewed.current || (window.innerWidth < 768 && !mobileOpen)) return;
    const timer = setTimeout(() => {
      lastViewed.current = id;
      update((state) =>
        state.rows.some((row) => row.id === id && row.unread)
          ? {
              ...state,
              rows: state.rows.map((row) => (row.id === id ? { ...row, unread: false } : row)),
            }
          : state,
      );
    }, 650);
    return () => clearTimeout(timer);
  }, [thread?.id, mobileOpen, update]);

  function chooseFolder(value: Folder) {
    setFolder(value);
    setSearch("");
    setChecked([]);
    setPopup(null);
    setMobileOpen(false);
    const first = inFolder(data, value)[0];
    setSelected(first?.id ?? "");
  }
  function choose(row: CommThread) {
    setSelected(row.id);
    setMobileOpen(true);
    if (row.unread)
      update((current) => ({
        ...current,
        rows: current.rows.map((item) => (item.id === row.id ? { ...item, unread: false } : item)),
      }));
  }
  function action(kind: ThreadAction, ids: string[]) {
    update((current) => {
      const nextFolders = { ...current.folders };
      let rows = current.rows;
      if (kind === "star" || kind === "unread")
        rows = rows.map((r) =>
          !ids.includes(r.id)
            ? r
            : kind === "star"
              ? { ...r, starred: !r.starred }
              : { ...r, unread: ids.length > 1 ? false : !r.unread },
        );
      else {
        for (const f of folders) nextFolders[f] = current.folders[f].filter((id) => !ids.includes(id));
        if (kind === "archive") {
          const destination = folder === "Archive" ? "Inbox" : "Archive";
          nextFolders[destination] = [...ids, ...nextFolders[destination]];
        } else rows = rows.filter((r) => !ids.includes(r.id));
      }
      return { rows, folders: nextFolders };
    });
    setChecked([]);
    if (kind === "archive" || kind === "delete") {
      setMobileOpen(false);
      setNotice(
        kind === "delete" ? "Email deleted" : folder === "Archive" ? "Moved to Inbox" : "Email archived",
      );
    }
  }
  function storeDraft(draft: MailDraft, sent: boolean) {
    setComposer(null);
    update((current) => applyMailDraft(current, draft, sent));
    setNotice(sent ? "Email sent" : "Draft saved");
  }
  function reply(body: string, mode: string, recipient: string) {
    if (!thread) return;
    const time = localTime();
    update((current) => ({
      ...current,
      folders: {
        ...current.folders,
        Sent: [thread.id, ...current.folders.Sent.filter((id) => id !== thread.id)],
      },
      rows: current.rows.map((item) =>
        item.id !== thread.id
          ? item
          : {
              ...item,
              badge: String(item.letters.length + 1),
              preview: body,
              time,
              letters: [
                ...item.letters,
                {
                  sender: "You",
                  addr: "jane@locally.inc",
                  to: `to ${recipient || item.sender}`,
                  date: time,
                  avatar: "avatar-03",
                  body,
                  files: [],
                },
              ],
            },
      ),
    }));
    setNotice(mode === "Forward" ? "Email forwarded" : "Reply sent");
  }
  function folderCount(name: Folder) {
    return name === "Inbox"
      ? inFolder(data, name).filter((r) => r.unread).length
      : inFolder(data, name).length;
  }

  return (
    <div className={`ac-communications ac-emails ${mobileOpen ? "ac-comm-open" : ""}`}>
      <nav className="ac-mail-nav" aria-label="Mail folders">
        <div className="ac-mail-tabs" role="tablist">
          {folders.map((name) => (
            <button
              role="tab"
              aria-selected={folder === name}
              className="ac-comm-tab"
              key={name}
              onClick={() => chooseFolder(name)}
            >
              {name}
              <small>{folderCount(name)}</small>
            </button>
          ))}
        </div>
        <div className="ac-mobile-folders">
          <ChatPopover
            label="Mail folders"
            open={popup === "folders"}
            onOpenChange={(open) => setPopup(open ? "folders" : null)}
            trigger={
              <button className="ac-comm-plain" type="button">
                <Inbox size={16} />
                {folder}
                <ChevronDown size={13} />
              </button>
            }
          >
            {folders.map((name) => (
              <button key={name} className="ac-chat-simple-option" onClick={() => chooseFolder(name)}>
                {name} {folderCount(name)}
                {folder === name && <Check />}
              </button>
            ))}
          </ChatPopover>
        </div>
        <button
          type="button"
          className="ac-comm-plain ac-mail-suggested"
          title="New people and companies found in your emails"
          onClick={() => setPopup("suggested")}
        >
          <Sparkles size={15} />
          Suggested records <small>{Math.max(0, 3 - suggested.length)}</small>
        </button>
        <button
          type="button"
          className="ac-comm-btn ac-comm-black"
          onClick={() => setComposer({ ...emptyMail })}
        >
          <SquarePen size={15} />
          New email
        </button>
      </nav>
      <div className="ac-comm-columns">
        <section aria-label={folder} className="ac-comm-list" style={paneStyle(width)}>
          <div className="ac-comm-searchrow">
            <SearchBox
              label="Search emails"
              placeholder="Search mail"
              value={search}
              onChange={setSearch}
            />
            <ChatPopover
              label="Filters"
              className="ac-mail-filters"
              open={popup === "filters"}
              onOpenChange={(open) => setPopup(open ? "filters" : null)}
              trigger={
                <button className="ac-comm-btn" type="button">
                  <ListFilter size={16} />
                  Filters{filterCount > 0 && <small>{filterCount}</small>}
                </button>
              }
            >
              {(["from", "to", "domain"] as const).map((field) => (
                <label key={field}>
                  {field[0].toUpperCase() + field.slice(1)}
                  <input
                    placeholder={field === "domain" ? "summit.com" : "Name or email"}
                    value={filters[field]}
                    onChange={(e) => setFilters({ ...filters, [field]: e.target.value })}
                  />
                </label>
              ))}
              <div>
                Date
                <div className="ac-filter-dates">
                  {dates.map((date) => (
                    <button
                      className="ac-comm-btn"
                      aria-pressed={date === filters.date}
                      key={date}
                      onClick={() => setFilters({ ...filters, date })}
                    >
                      {date}
                    </button>
                  ))}
                </div>
              </div>
              <label>
                Linked customer
                <select
                  value={filters.company}
                  onChange={(e) => setFilters({ ...filters, company: e.target.value })}
                >
                  <option value="">Any customer</option>
                  {companies.map((company) => (
                    <option key={company}>{company}</option>
                  ))}
                </select>
              </label>
              <label className="ac-filter-check">
                <input
                  type="checkbox"
                  checked={filters.files}
                  onChange={(e) => setFilters({ ...filters, files: e.target.checked })}
                />
                Has attachments
              </label>
              {filterCount > 0 && (
                <button className="ac-comm-btn" onClick={() => setFilters(noFilter)}>
                  Clear filters
                </button>
              )}
            </ChatPopover>
          </div>
          <div className="ac-comm-rows">
            {visible.map((row, index) => (
              <div key={row.id}>
                {(index === 0 || visible[index - 1].group !== row.group) && (
                  <div className="ac-comm-date">{row.group}</div>
                )}
                <div
                  role="button"
                  tabIndex={0}
                  aria-current={thread?.id === row.id}
                  className={`ac-comm-listrow ac-email-row ${row.unread ? "unread" : ""}`}
                  onClick={() => choose(row)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && ["Enter", " "].includes(e.key)) {
                      e.preventDefault();
                      choose(row);
                    }
                  }}
                >
                  <span className="ac-email-thumb">
                    <CommAvatar value={row.avatar} size={32} />
                    <input
                      type="checkbox"
                      aria-label={`Select “${row.subject}”`}
                      checked={checked.includes(row.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() =>
                        setChecked((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id],
                        )
                      }
                    />
                  </span>
                  <span className="ac-comm-rowcopy">
                    <span className="ac-comm-rowline">
                      <strong>{row.sender}</strong>
                      {row.badge && <small>{row.badge}</small>}
                      {row.starred && <Star className="ac-yellow-star" size={14} />}
                      <time>{row.time}</time>
                    </span>
                    <span className="ac-comm-subject">{row.subject}</span>
                    <span className="ac-comm-preview">
                      <span>{row.preview}</span>
                      {row.files && <Paperclip size={14} />}
                      {row.unread && <i />}
                    </span>
                    {row.company && (
                      <span className="ac-comm-pill ac-row-pill">
                        <CommAvatar size={14} value={row.mesh || "mesh-g2"} />
                        {row.company}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            ))}
            {!visible.length && <div className="ac-comm-empty">No emails found</div>}
          </div>
          {checked.length > 0 && (
            <div className="ac-mail-bulk">
              {checked.length} selected{" "}
              <button className="ac-comm-btn" onClick={() => action("archive", checked)}>
                <Archive size={14} />
                Archive
              </button>
              <button className="ac-comm-btn" onClick={() => action("unread", checked)}>
                Mark read
              </button>
              <button aria-label="Clear selection" onClick={() => setChecked([])}>
                <X size={15} />
              </button>
            </div>
          )}
          <Link prefetch={false} className="ac-mail-account" href="/settings/email">
            <Image
              src={`${assetRoot}/communications/google.png`}
              unoptimized
              width={28}
              height={28}
              alt=""
            />
            <span>
              jane@locally.inc<small>● Gmail · synced</small>
            </span>
            <Settings size={14} />
          </Link>
          <CommHandle width={width} setWidth={setWidth} />
        </section>
        {thread ? (
          <MailDetail
            key={thread.id}
            thread={thread}
            back={() => setMobileOpen(false)}
            isDraft={data.folders.Drafts.includes(thread.id)}
            archived={data.folders.Archive.includes(thread.id)}
            onAct={(kind) => action(kind, [thread.id])}
            onReply={reply}
            onDraft={() => {
              const letter = thread.letters.at(-1);
              setComposer({
                id: thread.id,
                to: letter?.to?.replace(/^to\s+/i, "") || thread.sender.replace(/^Draft to /, ""),
                subject: thread.subject,
                body: letter?.body || thread.preview,
                attachments: letter?.files ?? [],
              });
            }}
          />
        ) : (
          <div className="ac-comm-empty ac-comm-detail">Select an email</div>
        )}
      </div>
      {composer && (
        <MailComposer
          initial={composer}
          addresses={addresses}
          save={(draft) => storeDraft(draft, false)}
          send={(draft) => storeDraft(draft, true)}
          discard={(id) => {
            if (id) action("delete", [id]);
            setComposer(null);
          }}
        />
      )}
      {notice && (
        <div className="ac-comm-toast" role="status">
          {notice}
        </div>
      )}
      {popup === "suggested" && (
        <CommDialog title="Suggested records" onClose={() => setPopup(null)}>
          <div className="ac-comm-dialog-content">
            <p>New people and companies found in your emails.</p>
            {["Priya Raman", "Northpeak Labs", "Marta Kowalska"]
              .filter((name) => !suggested.includes(name))
              .map((name) => (
                <div className="ac-comm-suggestion" key={name}>
                  <span>{name}</span>
                  <button
                    className="ac-comm-btn"
                    onClick={() => updateSuggested((current) => [...current, name])}
                  >
                    Add record
                  </button>
                </div>
              ))}
            {suggested.length >= 3 && <p>All suggestions reviewed.</p>}
          </div>
        </CommDialog>
      )}
    </div>
  );
}
