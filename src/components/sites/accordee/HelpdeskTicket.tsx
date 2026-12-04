"use client";

import { useRouter } from "next/navigation";
import { pageTitle } from "@/lib/branding";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent,
} from "react";
import {
  Check,
  ChevronDown,
  Clock3,
  FileText,
  MoreHorizontal,
  Plus,
  Tag,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import {
  partText,
  readLocalRecords,
  type WorkspaceView,
} from "./catalog-types";
import { Avatar } from "./shell-data";
import {
  assignees,
  ticketAvatars,
  findCompany,
  freshEvent,
  isClosed,
  priorities,
  queues,
  savedReplies,
  saveTicket,
  saveTickets,
  statuses,
  type Ticket,
  type TicketEvent,
} from "./support-model";
import {
  childParts,
  findParts,
  positionMenu,
  SupportMenu,
  SupportView,
  type MenuItem,
  type MenuPosition,
  type ViewOverride,
} from "./SupportView";
import { attachFile, openAttachment, type TicketFile } from "./HelpdeskFiles";
import { dateFromOffset } from "./task-model";
import historyFiles from "./helpdesk-history.json";
import ticketOrder from "./helpdesk-order.json";

const fields = {
  Status: statuses,
  Priority: priorities,
  Queue: queues,
  Assignee: [...assignees.slice(1), assignees[0]],
};
type Field = keyof typeof fields;
const keys: Record<Field, "status" | "priority" | "queue" | "assignee"> = {
  Status: "status",
  Priority: "priority",
  Queue: "queue",
  Assignee: "assignee",
};
const tagList = [
  "API",
  "Access",
  "Account",
  "Billing",
  "Bug",
  "Feature request",
  "Import",
  "Integration",
  "Performance",
  "Security",
];

function Marker({ field, value }: { field: string; value: string }) {
  const owner = ticketAvatars[value];
  if (field === "Assignee" && owner) return <Avatar file={owner} />;
  return <i className="ac-ticket-dot" data-tone={value} />;
}
function EventRow({ event, person }: { event: TicketEvent; person: string }) {
  if (event.kind === "Change")
    return (
      <li className="ac-ticket-change">
        <Clock3 size={13} />
        {event.text}
        <time>Now</time>
      </li>
    );
  const name = event.kind === "Request" ? person : "Jane Moore";
  return (
    <li className="ac-ticket-event">
      <Avatar
        file={event.kind === "Request" ? "a12" : ticketAvatars["Jane Moore"]}
      />
      <div>
        <header>
          <strong>{name}</strong>
          {event.kind !== "Request" && (
            <small>
              {event.kind === "Reply" ? "Replied" : "Internal note"}
            </small>
          )}
          <time>Now</time>
        </header>
        <p data-internal={event.kind === "Internal note" || undefined}>
          {event.text}
          {event.files?.map((f) =>
            typeof f === "string" ? (
              <span className="ac-ticket-file" key={f}>
                <FileText size={14} />
                {f}
              </span>
            ) : (
              <button
                className="ac-ticket-file"
                key={f.id}
                onClick={() => void openAttachment(f)}
              >
                <FileText size={14} />
                {f.name}
              </button>
            ),
          )}
        </p>
      </div>
    </li>
  );
}
function MergedHistory({ ticket }: { ticket: Ticket }) {
  const [view, setView] = useState<WorkspaceView | null>(null);
  const file = (historyFiles as Record<string, string>)[ticket.id];
  useEffect(() => {
    if (!file || ticket.created) return;
    let alive = true;
    fetch("/sites/accordee/views/" + file)
      .then((r) => (r.ok ? r.json() : null))
      .then((v: WorkspaceView | null) => {
        if (alive) setView(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [file, ticket.created]);
  const list = view
    ? findParts(view, view.body, (e) => e.tag === "ol")[0]
    : null;
  return (
    <>
      <li className="ac-ticket-change">
        <TicketIcon size={13} />
        <a href={"/helpdesk/" + ticket.id}>
          {ticket.id} · {ticket.subject}
        </a>
      </li>
      {ticket.created ? (
        <EventRow
          person={ticket.requester}
          event={{
            id: "request",
            kind: "Request",
            text: ticket.description || ticket.subject,
            time: ticket.created,
          }}
        />
      ) : (
        view && list && <SupportView view={view} parts={childParts(list)} />
      )}
      {ticket.events
        ?.filter((e) => !e.text.startsWith("Jane Moore merged this ticket"))
        .map((e) => (
          <EventRow key={e.id} event={e} person={ticket.requester} />
        ))}
    </>
  );
}
export function HelpdeskTicket({
  ticket,
  all,
  view,
}: {
  ticket: Ticket;
  all: Record<string, Ticket>;
  view: WorkspaceView;
}) {
  const router = useRouter();
  const go = (id: string) => router.push("/helpdesk/" + encodeURIComponent(id));
  const [mode, setMode] = useState<"Reply" | "Internal note">("Reply"),
    [draft, setDraft] = useState(""),
    [files, setFiles] = useState<TicketFile[]>([]),
    [fileError, setFileError] = useState(""),
    [menu, setMenu] = useState<MenuPosition | null>(null);
  const [summary, setSummary] = useState(true),
    [tag, setTag] = useState(""),
    [dialog, setDialog] = useState(""),
    [merge, setMerge] = useState("");
  const [taskTitle, setTaskTitle] = useState(""),
    [taskOwner, setTaskOwner] = useState("Jane Moore"),
    [taskDue, setTaskDue] = useState(1);
  const [width, setWidth] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null),
    attachment = useRef<HTMLInputElement>(null),
    draftRef = useRef<HTMLTextAreaElement>(null);
  const company = findCompany(ticket.customer),
    person = company?.contacts.find((p) => p.name === ticket.requester);
  const seedTags = [
    ...new Set(
      findParts(
        view,
        view.body,
        (d) =>
          d.tag === "button" &&
          String(d.props?.["aria-label"] ?? "").startsWith("Remove "),
      ).map((n) =>
        Array.isArray(n)
          ? String(view.elements[n[0]].props?.["aria-label"]).slice(7)
          : "",
      ),
    ),
  ];
  const tags = ticket.tags ?? seedTags;
  const related = Object.values(all).filter(
    (t) => !t.deleted && t.customer === ticket.customer && t.id !== ticket.id,
  );
  const body = childParts(view.body[0]),
    section = childParts(body[2])[0],
    sections = childParts(section),
    mobileMeta = sections[2],
    scrollable = sections[0];
  const summaryBlock = findParts(
    view,
    [scrollable],
    (d) =>
      d.tag === "div" &&
      (d.className ?? "").includes(
        "rounded-lg border border-borderDark bg-card px-3.5",
      ),
  )[0];
  const timeline = findParts(view, [scrollable], (d) => d.tag === "ol")[0];
  const lists = useMemo(() => {
    const local = Object.values(all)
      .filter((row) => row.created)
      .sort((a, b) => (b.created || "").localeCompare(a.created || ""))
      .map((row) => row.id);
    return [...local, ...ticketOrder].filter(
      (id) => all[id] && !all[id].deleted,
    );
  }, [all]);
  useEffect(() => {
    const index = lists.indexOf(ticket.id);
    const previous = document.querySelector<HTMLButtonElement>(
      '.ac-crm-header [aria-label="Previous ticket"]',
    );
    const next = document.querySelector<HTMLButtonElement>(
      '.ac-crm-header [aria-label="Next ticket"]',
    );
    if (previous) previous.disabled = index <= 0;
    if (next) next.disabled = index < 0 || index >= lists.length - 1;
    const controller = (e: globalThis.MouseEvent) => {
      const button = (e.target as HTMLElement)?.closest("button");
      if (!button) return;
      const key = button.getAttribute("aria-label");
      if (
        key !== "Close ticket" &&
        key !== "Next ticket" &&
        key !== "Previous ticket"
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (key === "Close ticket") router.push("/helpdesk");
      else {
        const i = lists.indexOf(ticket.id);
        const next = lists[i + (key === "Next ticket" ? 1 : -1)];
        if (next) router.push("/helpdesk/" + encodeURIComponent(next));
      }
    };
    document.addEventListener("click", controller, true);
    return () => document.removeEventListener("click", controller, true);
  }, [ticket.id, lists, router]);
  useEffect(() => {
    if (!ticket.created) return;
    const main = wrapper.current?.closest("main");
    const header =
      main?.querySelector("header,[data-ac-header]") ?? main?.firstElementChild;
    if (!header) return;
    const match = Array.from(header.querySelectorAll("*")).find(
      (x) => !x.children.length && /^TK-\d+$/.test(x.textContent?.trim() || ""),
    );
    if (match)
      match.textContent = header.classList.contains("ac-compact-header-only")
        ? ticket.id + " · " + ticket.subject
        : ticket.id;
    document.title = pageTitle(ticket.id + " · " + ticket.subject);
  }, [ticket.id, ticket.subject, ticket.created]);
  const openMenu = (key: string, target: Element) => {
    setTag("");
    setMenu(positionMenu(key, target, key === "saved" ? 300 : 230));
  };
  const store = (update: Partial<Ticket>, events: TicketEvent[] = []) =>
    saveTicket({
      ...ticket,
      ...update,
      updated: "Now",
      events: [...(ticket.events ?? []), ...events],
    });
  function fieldChange(field: Field, value: string) {
    const k = keys[field];
    if (ticket[k] !== value)
      store({ [k]: value }, [
        freshEvent(
          "Change",
          "Jane Moore set " + field.toLowerCase() + " to " + value,
        ),
      ]);
    setMenu(null);
  }
  function send(status?: string) {
    if (!draft.trim() && !files.length) return;
    const events = [freshEvent(mode, draft.trim(), files)];
    if (status && ticket.status !== status)
      events.push(freshEvent("Change", "Jane Moore set status to " + status));
    const nextStatus =
      status ||
      (mode === "Reply" && ticket.status === "New" ? "Open" : ticket.status);
    store({ status: nextStatus }, events);
    setDraft("");
    setFiles([]);
    setMenu(null);
    requestAnimationFrame(() =>
      document
        .querySelector(".ac-ticket-event:last-child")
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  function updateTags(next: string[]) {
    store({ tags: next });
    setMenu(null);
  }
  function fieldButton(field: Field, className?: string) {
    const value = ticket[keys[field]];
    return (
      <button
        type="button"
        className={className || "ac-ticket-field"}
        aria-label={field + ": " + value}
        onClick={(e) => openMenu(field, e.currentTarget)}
      >
        <Marker field={field} value={value} />
        <span>{value}</span>
        <ChevronDown size={12} />
      </button>
    );
  }
  function tagEditor() {
    return (
      <div className="ac-ticket-tags">
        {tags.map((t) => (
          <span key={t}>
            {t}
            <button
              aria-label={"Remove " + t}
              onClick={() => updateTags(tags.filter((v) => v !== t))}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <button
          aria-label="Add a tag"
          onClick={(e) => openMenu("tag", e.currentTarget)}
        >
          <Plus size={13} />
        </button>
      </div>
    );
  }
  const action = (label: string, button: HTMLElement) => {
    if (label === "Solve") fieldChange("Status", "Solved");
    else if (label === "Reopen") fieldChange("Status", "Open");
    else if (label === "Set to pending" || label === "Pending")
      fieldChange("Status", "Pending");
    else if (label === "Summary") setSummary(!summary);
    else if (label === "More actions") openMenu("more", button);
    else if (label === "Attach files") attachment.current?.click();
    else if (label === "Saved replies") openMenu("saved", button);
    else if (label === "Draft a reply with Rune") {
      setMode("Reply");
      setDraft(
        "Hi " +
          ticket.requester.split(" ")[0] +
          ", thanks for reaching out about " +
          ticket.subject.toLowerCase() +
          ". I'm looking into this now and will follow up with an update.",
      );
      draftRef.current?.focus();
    } else if (label === "Reply" || label === "Internal note") {
      setMode(label);
      draftRef.current?.focus();
    } else if (label.startsWith("Send (")) send();
    else if (label === "Send and change the status") openMenu("send", button);
  };
  function localMeta() {
    return (
      <div className="ac-ticket-meta">
        <h3>
          Targets · {company?.contract?.title.split(" ")[0] || "Standard"} plan
        </h3>
        <p>
          First reply <span>{ticket.target}</span>
        </p>
        <h3>Ticket</h3>
        {(Object.keys(fields) as Field[]).map((f) => (
          <div key={f}>
            <span>{f}</span>
            {fieldButton(f)}
          </div>
        ))}
        <p>
          ID <span>{ticket.id}</span>
        </p>
        <p>
          Channel <span>{ticket.channel}</span>
        </p>
        <p>
          Created <span>Today</span>
        </p>
        <div>
          <span>Tags</span>
          {tagEditor()}
        </div>
        <h3>Customer</h3>
        <p>
          Company <a href={"/customers/" + company?.id}>{ticket.customer}</a>
        </p>
        {company?.contract && (
          <p>
            Contract{" "}
            <a href={company.contract.href}>{company.contract.title}</a>
          </p>
        )}
        <h3>Requester</h3>
        <p>
          Person <a href={person?.href}>{ticket.requester}</a>
        </p>
        {person && (
          <p>
            Email <span>{person.email}</span>
          </p>
        )}
        {related.length > 0 && (
          <>
            <h3>Other tickets from {ticket.customer}</h3>
            {related.slice(0, 4).map((t) => (
              <a key={t.id} href={"/helpdesk/" + t.id}>
                {t.subject}
              </a>
            ))}
          </>
        )}
      </div>
    );
  }
  function actions() {
    return (
      <div className="ac-ticket-actions">
        {isClosed(ticket.status) ? (
          <button onClick={() => fieldChange("Status", "Open")}>Reopen</button>
        ) : (
          <>
            <button onClick={() => fieldChange("Status", "Solved")}>
              <Check size={14} />
              Solve
            </button>
            {ticket.status !== "Pending" && (
              <button
                aria-label="Set to pending"
                onClick={() => fieldChange("Status", "Pending")}
              >
                <Clock3 size={14} />
                Pending
              </button>
            )}
          </>
        )}
        <button
          aria-label="More actions"
          onClick={(e) => openMenu("more", e.currentTarget)}
        >
          <MoreHorizontal size={15} />
        </button>
      </div>
    );
  }
  const draw: ViewOverride = (part, d, children, props) => {
    const cls = d.className ?? "";
    if (ticket.created) {
      if (d.tag === "aside")
        return (
          <aside className={cls}>
            <div className="ac-ticket-local-top">
              <i>
                <TicketIcon size={24} />
              </i>
              <h1>{ticket.subject}</h1>
              <small>
                {ticket.id}　·　{ticket.channel}　·　Today　·　{ticket.target}
              </small>
              <p>
                {ticket.requester} <span>at</span>{" "}
                <a href={"/customers/" + company?.id}>{ticket.customer}</a>
              </p>
              {actions()}
            </div>
            <div className="hidden lg:block">{localMeta()}</div>
          </aside>
        );
      if (part === mobileMeta) return <div className={cls}>{localMeta()}</div>;
    }
    if (d.tag === "aside" && width) props.style = { width };
    if (d.props?.role === "separator") {
      props.onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
        if (window.innerWidth < 1024) return;
        const startX = e.clientX,
          old =
            wrapper.current?.querySelector("aside")?.getBoundingClientRect()
              .width ?? 340;
        e.preventDefault();
        const move = (event: PointerEvent) =>
          setWidth(Math.max(240, Math.min(580, old + event.clientX - startX)));
        const end = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", end);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
      };
      props.onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          setWidth(
            Math.min(
              580,
              Math.max(
                240,
                (width || 320) + (e.key === "ArrowLeft" ? -12 : 12),
              ),
            ),
          );
        }
      };
    }
    if (part === summaryBlock) {
      if (ticket.created)
        return (
          <div className={cls}>
            <button
              className="ac-ticket-summary"
              onClick={() => setSummary(!summary)}
            >
              <FileText size={15} />
              Summary
              <ChevronDown size={14} />
            </button>
            {summary && <p>{ticket.description || ticket.subject}</p>}
          </div>
        );
      if (!summary)
        return (
          <div className={cls}>
            <SupportView
              view={view}
              parts={childParts(part).slice(0, 1)}
              override={draw}
            />
          </div>
        );
    }
    if (
      d.tag === "li" &&
      cls.includes("text-label leading-5") &&
      partText(part).startsWith("Now:") &&
      ticket.events?.some((e) => e.kind === "Change")
    ) {
      const name =
        ticket.assignee === "Unassigned"
          ? "unassigned"
          : "with " + ticket.assignee.split(" ")[0];
      return (
        <li className={cls}>
          Now: {ticket.status.toLowerCase()}, {name}
          {isClosed(ticket.status)
            ? "."
            : ", waiting on " + ticket.requester.split(" ")[0] + "."}
        </li>
      );
    }
    if (part === timeline)
      return (
        <ol className={cls}>
          {ticket.created ? (
            <EventRow
              person={ticket.requester}
              event={{
                id: "first",
                kind: "Request",
                text: ticket.description || ticket.subject,
                time: ticket.created,
              }}
            />
          ) : (
            children()
          )}
          {ticket.events?.map((event) => (
            <EventRow key={event.id} event={event} person={ticket.requester} />
          ))}
          {ticket.merged?.map(
            (id) => all[id] && <MergedHistory key={id} ticket={all[id]} />,
          )}
          {ticket.mergedInto && (
            <li className="ac-ticket-change">
              Merged into{" "}
              <a href={"/helpdesk/" + ticket.mergedInto}>{ticket.mergedInto}</a>
            </li>
          )}
        </ol>
      );
    if (
      cls === "flex flex-wrap items-center gap-1" &&
      childParts(part).some(
        (n) =>
          Array.isArray(n) &&
          view.elements[n[0]].props?.["aria-label"] === "Add a tag",
      )
    )
      return tagEditor();
    if (
      d.tag === "div" &&
      cls === "flex flex-wrap items-center gap-1.5" &&
      childParts(part).some(
        (n) =>
          Array.isArray(n) &&
          view.elements[n[0]].props?.["aria-label"] === "More actions",
      )
    )
      return actions();
    if (d.tag === "input" && props.type === "file") {
      props.ref = attachment;
      props.onChange = async (e: ChangeEvent<HTMLInputElement>) => {
        const pending = Array.from(e.target.files || []);
        e.target.value = "";
        try {
          const attached = await Promise.all(pending.map(attachFile));
          setFiles((old) => [...old, ...attached]);
          setFileError("");
        } catch {
          setFileError("This attachment could not be saved.");
        }
      };
    }
    if (d.tag === "textarea" && d.props?.["aria-label"] === "Your reply")
      return (
        <>
          <textarea
            ref={draftRef}
            className={cls}
            rows={3}
            placeholder={
              mode === "Reply"
                ? "Reply to " + ticket.requester.split(" ")[0] + "…"
                : "Add an internal note…"
            }
            aria-label={mode === "Reply" ? "Your reply" : "Internal note"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                send();
              }
            }}
          />
          {files.map((f, i) => (
            <button
              key={i}
              className="ac-ticket-file"
              onClick={() => setFiles(files.filter((_, j) => j !== i))}
            >
              <FileText size={13} />
              {f.name}
              <X size={12} />
            </button>
          ))}
          {fileError && <small role="alert">{fileError}</small>}
        </>
      );
    if (
      d.tag === "span" &&
      cls.includes("min-w-0 flex-1 truncate text-caption") &&
      partText(part).startsWith("To ")
    )
      return (
        <span className={cls}>
          {mode === "Internal note"
            ? "Only your team can see this"
            : "To " +
              ticket.requester +
              (person?.email ? " · " + person.email : "")}
        </span>
      );
    if (d.tag === "button") {
      const label = String(
        d.props?.["aria-label"] || d.props?.title || partText(part),
      );
      const field = label.split(": ")[0] as Field;
      if (fields[field]) return fieldButton(field, cls);
      if (
        d.props?.role === "radio" &&
        (label === "Reply" || label === "Internal note")
      ) {
        props["aria-checked"] = mode === label;
        props.className =
          cls.replace(/bg-card|shadow-sm/g, "") + " ac-ticket-mode";
        props["data-current"] = mode === label;
      }
      if (label.startsWith("Send (") || label === "Send and change the status")
        props.disabled = !draft.trim() && !files.length;
      props.onClick = (e: MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        action(label, e.currentTarget);
      };
    }
    return undefined;
  };
  const select = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };
  let options: MenuItem[] = [];
  if (menu) {
    if (menu.key in fields) {
      const k = menu.key as Field;
      options = fields[k].map((value) => ({
        label: value,
        active: ticket[keys[k]] === value,
        icon: <Marker field={k} value={value} />,
        onClick: () => fieldChange(k, value),
      }));
    }
    if (menu.key === "saved")
      options = savedReplies.map((r) => ({
        label: r.label,
        detail: r.text,
        onClick: () => {
          setMenu(null);
          setDraft(r.text);
          document
            .querySelector<HTMLTextAreaElement>(".ac-ticket-root textarea")
            ?.focus();
        },
      }));
    if (menu.key === "send")
      options = ["Pending", "On hold", "Solved", "Just send"].map((v, i) => ({
        label: v,
        detail: ["Waiting on them", "Waiting on us", "", ""][i],
        onClick: () => send(i === 3 ? undefined : v),
      }));
    if (menu.key === "more")
      options = [
        "Merge with another ticket",
        "Create task",
        "Delete ticket",
      ].map((v, i) => ({
        label: v,
        danger: i === 2,
        onClick: select(() => {
          setMerge("");
          setTaskTitle("Follow up on " + ticket.subject);
          setDialog(v);
        }),
      }));
    if (menu.key === "tag")
      options = [...new Set([tag.trim(), ...tagList])]
        .filter(
          (t) =>
            t &&
            !tags.includes(t) &&
            t.toLowerCase().includes(tag.toLowerCase()),
        )
        .map((v) => ({ label: v, onClick: () => updateTags([...tags, v]) }));
  }
  const closeDialog = () => setDialog("");
  function confirm() {
    if (dialog === "Delete ticket") {
      saveTicket({ ...ticket, deleted: true });
      router.push("/helpdesk");
    }
    if (dialog === "Merge with another ticket" && merge) {
      const other = all[merge];
      const sorted = [ticket, other].sort(
        (a, b) => Number(a.id.slice(3)) - Number(b.id.slice(3)),
      );
      const [older, newer] = sorted;
      saveTickets([
        {
          ...older,
          updated: "Now",
          merged: [
            ...new Set([
              ...(older.merged ?? []),
              newer.id,
              ...(newer.merged ?? []),
            ]),
          ],
          events: [
            ...(older.events ?? []),
            freshEvent(
              "Change",
              "Jane Moore merged " + newer.id + " into this ticket",
            ),
          ],
        },
        {
          ...newer,
          status: "Closed",
          mergedInto: older.id,
          updated: "Now",
          events: [
            ...(newer.events ?? []),
            freshEvent(
              "Change",
              "Jane Moore merged this ticket into " + older.id,
            ),
          ],
        },
      ]);
      closeDialog();
      go(older.id);
    }
    if (dialog === "Create task" && taskTitle.trim()) {
      const records = readLocalRecords("/tasks");
      const task = {
        id: "local-" + crypto.randomUUID(),
        title: taskTitle.trim(),
        fields: {
          Company: ticket.customer,
          "Due date": dateFromOffset(taskDue),
          Owner: taskOwner,
          Status: "Open",
          "Linked to": ticket.id,
          Link: "/helpdesk/" + ticket.id,
          Priority: ticket.priority,
        },
      };
      localStorage.setItem(
        "accordee.records:/tasks",
        JSON.stringify([...records, task]),
      );
      store({}, [
        freshEvent("Change", "Jane Moore created a task: " + task.title),
      ]);
      closeDialog();
    }
  }
  return (
    <div
      ref={wrapper}
      data-ac-rendered=""
      className="ac-support-root ac-ticket-root"
      onClick={(e) => e.stopPropagation()}
    >
      <SupportView view={view} override={draw} />
      {menu && (
        <SupportMenu
          key={menu.key}
          menu={menu}
          width={menu.key === "saved" ? 300 : 230}
          title={
            menu.key === "send"
              ? "Send and set"
              : menu.key === "saved"
                ? "Saved replies"
                : menu.key in fields
                  ? menu.key
                  : undefined
          }
          items={options}
          onClose={() => setMenu(null)}
        >
          {menu.key === "tag" && (
            <label>
              <Tag size={13} />
              <input
                autoFocus
                placeholder="Add a tag"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tag.trim())
                    updateTags([...new Set([...tags, tag.trim()])]);
                }}
              />
            </label>
          )}
        </SupportMenu>
      )}
      {dialog && (
        <div
          className="ac-support-dialog-layer"
          onKeyDown={(e) => {
            if (e.key === "Escape") closeDialog();
          }}
        >
          <button aria-label="Close dialog" onClick={closeDialog} />
          <section role="dialog" aria-modal="true" aria-label={dialog}>
            <h2>
              {dialog === "Merge with another ticket"
                ? "Merge " + ticket.id + " with…"
                : dialog === "Create task"
                  ? "Create a task"
                  : "Delete ticket?"}
            </h2>
            {dialog === "Merge with another ticket" ? (
              <>
                <p>
                  Messages move into the older ticket. The other one closes with
                  a link to it.
                </p>
                <div className="ac-ticket-related">
                  {related.map((t) => (
                    <button
                      key={t.id}
                      aria-pressed={merge === t.id}
                      onClick={() => setMerge(t.id)}
                    >
                      <span>
                        {t.subject}
                        <small>
                          {t.id} · {t.requester}
                        </small>
                      </span>
                      {merge === t.id ? <Check size={14} /> : t.status}
                    </button>
                  ))}
                </div>
              </>
            ) : dialog === "Create task" ? (
              <>
                <p>It goes on {ticket.customer}&apos;s record and in Tasks.</p>
                <label>
                  Task
                  <input
                    autoFocus
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                  />
                </label>
                <label>
                  For
                  <select
                    value={taskOwner}
                    onChange={(e) => setTaskOwner(e.target.value)}
                  >
                    {assignees.slice(1).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Due
                  <select
                    value={taskDue}
                    onChange={(e) => setTaskDue(Number(e.target.value))}
                  >
                    {["Tomorrow", "In 3 days", "Next week"].map((s, i) => (
                      <option key={s} value={[1, 3, 7][i]}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <p>
                {ticket.id} · {ticket.subject}
              </p>
            )}
            <footer>
              <button onClick={closeDialog}>Cancel</button>
              <button
                disabled={
                  (dialog === "Merge with another ticket" && !merge) ||
                  (dialog === "Create task" && !taskTitle.trim())
                }
                onClick={confirm}
              >
                {dialog === "Merge with another ticket" ? "Merge" : dialog}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
