"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  ArrowDownLeft,
  CheckCheck,
  Clock3,
  Eye,
  FileText,
  Hourglass,
  Inbox,
  LifeBuoy,
  MessageSquareReply,
  PenLine,
  RefreshCw,
  SquareCheck,
  Star,
  Target,
  Timer,
} from "lucide-react";
import notifications from "./inbox-samples.json";
import { CommAvatar, useCommStorage } from "./CommunicationShared";
import { TaskBoard } from "./TaskBoard";
import "./communications.css";
import "./tasks-inbox.css";

const categories = ["All", "Unread", "Messages", "Money", "Leads", "Contracts", "Tasks", "Helpdesk"];
const symbols = {
  "lucide-alarm-clock": AlarmClock,
  "lucide-arrow-down-left": ArrowDownLeft,
  "lucide-clock-3": Clock3,
  "lucide-eye": Eye,
  "lucide-hourglass": Hourglass,
  "lucide-life-buoy": LifeBuoy,
  "lucide-message-square-reply": MessageSquareReply,
  "lucide-pen-line": PenLine,
  "lucide-refresh-cw": RefreshCw,
  "lucide-square-check": SquareCheck,
  "lucide-star": Star,
  "lucide-target": Target,
  "lucide-timer": Timer,
};
const seed = notifications.map((row, index) => ({ ...row, id: String(index) }));

function Notifications() {
  const router = useRouter();
  const [tab, setTab] = useState("All");
  const [read, changeRead] = useCommStorage<Record<string, boolean>>(
    "accordee-local:notification-read:v1",
    {},
  );
  const all = seed.map((item) => ({ ...item, unread: read[item.id] ?? item.unread }));
  const current = all.filter(
    (item) => tab === "All" || (tab === "Unread" ? item.unread : item.category === tab),
  );
  const counts = Object.fromEntries(
    categories.map((category) => [
      category,
      all.filter((row) => row.unread && (category === "Unread" || category === row.category)).length,
    ]),
  );
  const changeOne = (id: string, unread: boolean) => changeRead((state) => ({ ...state, [id]: unread }));
  function open(id: string, href: string) {
    changeOne(id, false);
    router.push(href);
  }
  function readAll() {
    changeRead(() => Object.fromEntries(all.map((row) => [row.id, false])));
  }
  return (
    <div className="ac-worklist ac-notifications">
      <div className="ac-list-toolbar">
        <div className="ac-list-tabs" role="tablist" aria-label="Inbox filter">
          {categories.map((name) => (
            <button
              key={name}
              className="ac-comm-tab"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
            >
              {name}
              {name !== "All" && counts[name] > 0 && <small>{counts[name]}</small>}
            </button>
          ))}
          <button
            className="ac-comm-plain ac-mobile-mark-all"
            aria-label="Mark all as read"
            disabled={!counts.Unread}
            onClick={readAll}
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>
        </div>
        <button
          type="button"
          className="ac-comm-plain ac-mark-all"
          aria-label="Mark all as read"
          disabled={!counts.Unread}
          onClick={readAll}
        >
          <CheckCheck size={16} />
          <span>Mark all as read</span>
        </button>
      </div>
      <div className="ac-list-scroll">
        <div className="ac-inbox-groups">
          {[...new Set(current.map((row) => row.group))].map((group) => (
            <section aria-label={group} key={group}>
              <h3>{group}</h3>
              <ul>
                {current
                  .filter((row) => row.group === group)
                  .map((row) => {
                    const Icon = symbols[row.icon as keyof typeof symbols] || Inbox;
                    const RelatedIcon = row.link.startsWith("/leads/") ? Target : FileText;
                    return (
                      <li key={row.id}>
                        <div
                          role="link"
                          tabIndex={0}
                          className="ac-notice-row"
                          data-unread={row.unread}
                          onClick={() => open(row.id, row.target)}
                          onKeyDown={(e) => {
                            if (e.currentTarget === e.target && (e.key === "Enter" || e.key === " ")) {
                              e.preventDefault();
                              open(row.id, row.target);
                            }
                          }}
                        >
                          <div className="ac-notice-title">
                            <Icon size={16} data-color={row.color} />
                            <span>{row.title}</span>
                          </div>
                          <p>{row.detail}</p>
                          <div className="ac-inbox-meta">
                            {row.link && (
                              <Link
                                prefetch={false}
                                href={row.link}
                                title={row.relatedTitle}
                                className="ac-comm-pill ac-notice-link"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {row.mesh ? (
                                  <CommAvatar value={row.mesh} size={14} />
                                ) : (
                                  <RelatedIcon size={14} />
                                )}
                                {row.company}
                              </Link>
                            )}
                            <button
                              type="button"
                              className="ac-notice-read"
                              aria-label={row.unread ? "Mark as read" : "Mark as unread"}
                              title={row.unread ? "Mark as read" : "Mark as unread"}
                              onClick={(e) => {
                                e.stopPropagation();
                                changeOne(row.id, !row.unread);
                              }}
                            >
                              <i />
                            </button>
                            <time>{row.time}</time>
                          </div>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
          {!current.length && (
            <div className="ac-worklist-empty">
              <Inbox size={24} />
              <p>{tab === "Unread" ? "You're all caught up" : "No notifications"}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TasksInbox({ page }: { page: "tasks" | "inbox" }) {
  return page === "tasks" ? <TaskBoard /> : <Notifications />;
}
