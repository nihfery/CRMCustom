"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp, Check, Ellipsis, SquarePen } from "lucide-react";
import data from "./communications-messages.json";
import { ChatPopover } from "./ChatPopover";
import {
  CommAvatar,
  CommHandle,
  localTime,
  paneStyle,
  SearchBox,
  useCommStorage,
  type CommThread,
} from "./CommunicationShared";
import { MessageDetail } from "./MessageDetail";
import { MessageWizard } from "./MessageWizard";
import { markConversationNotificationRead } from "./workspace-badges";

export function MessagesWorkspace() {
  const [threads, update] = useCommStorage<CommThread[]>("accordee-local:messages:v1", data.rows);
  const [selected, setSelected] = useState(data.rows[0].id);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("Newest first");
  const [menu, setMenu] = useState("");
  const [wizard, setWizard] = useState(false);
  const [width, setWidth] = useState(360);
  const unread = threads.filter((row) => row.unread);
  const query = search.toLowerCase().trim();
  const filtered = (tab === "Unread" ? unread : threads).filter(
    (row) =>
      !query ||
      [row.sender, row.company, row.subject, row.preview, ...row.letters.map((letter) => letter.body)]
        .join(" ")
        .toLowerCase()
        .includes(query),
  );
  const visible =
    sort === "Oldest first"
      ? filtered.toReversed()
      : sort === "Unread first"
        ? filtered.toSorted((a, b) => Number(b.unread) - Number(a.unread))
        : filtered;
  const thread = threads.find((item) => item.id === selected) ?? visible[0];

  useEffect(() => {
    const readHash = () => {
      let hash: string;
      try {
        hash = decodeURIComponent(location.hash.slice(1));
      } catch {
        hash = "";
      }
      const id = hash || new URLSearchParams(location.search).get("thread");
      if (id) {
        setSelected(id);
        setMobileOpen(true);
      } else setMobileOpen(false);
    };
    const frame = requestAnimationFrame(readHash);
    window.addEventListener("hashchange", readHash);
    window.addEventListener("popstate", readHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", readHash);
      window.removeEventListener("popstate", readHash);
    };
  }, []);
  useEffect(() => {
    if (!thread?.unread || (window.innerWidth < 768 && !mobileOpen)) return;
    const key = thread.id;
    const timer = setTimeout(() => {
      update((rows) => rows.map((row) => (row.id === key ? { ...row, unread: false } : row)));
      void markConversationNotificationRead(key);
    }, 950);
    return () => clearTimeout(timer);
  }, [thread?.id, thread?.unread, mobileOpen, update]);

  function choose(id: string) {
    setSelected(id);
    setMobileOpen(true);
    setMenu("");
    if (location.hash !== `#${id}`)
      window.history.pushState(
        null,
        "",
        `${location.pathname}${location.search}#${encodeURIComponent(id)}`,
      );
  }
  function back() {
    setMobileOpen(false);
    window.history.replaceState(null, "", location.pathname + location.search);
  }
  function patch(id: string, fields: Partial<CommThread>) {
    update((rows) => rows.map((row) => (row.id === id ? { ...row, ...fields } : row)));
    if (fields.unread === false) void markConversationNotificationRead(id);
  }
  function remove(id: string) {
    update((rows) => rows.filter((row) => row.id !== id));
    setMenu("");
    if (id === selected) {
      const next = threads.find((row) => row.id !== id);
      setSelected(next?.id ?? "");
      back();
    }
  }
  function post(id: string, body: string, files?: string[], audio?: string, mode?: string) {
    void markConversationNotificationRead(id);
    const time = localTime();
    update((rows) => {
      const row = rows.find((item) => item.id === id);
      if (!row) return rows;
      const letters = [
        ...row.letters,
        { sender: "Jane Moore", date: time, avatar: "avatar-03", body, group: "Today", files, audio },
      ];
      if (mode === "Ask AI")
        letters.push({
          sender: "Rune",
          date: time,
          avatar: "avatar-04",
          body: `Here’s the context for ${row.subject}: ${row.letters.at(-1)?.body || row.preview}`,
          group: "Today",
        });
      return [
        { ...row, time, group: "Today", unread: false, preview: `You: ${body}`, letters },
        ...rows.filter((other) => other.id !== id),
      ];
    });
  }
  return (
    <div className={`ac-communications ac-messages ${mobileOpen ? "ac-comm-open" : ""}`}>
      <div className="ac-comm-columns">
        <section className="ac-comm-list" aria-label="Conversations" style={paneStyle(width)}>
          <nav className="ac-msg-nav" aria-label="Message folders">
            <div role="tablist">
              {["All", "Unread"].map((value) => (
                <button
                  key={value}
                  className="ac-comm-tab"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => {
                    setTab(value);
                    setMenu("");
                  }}
                >
                  {value}
                  <small>{value === "All" ? threads.length : unread.length}</small>
                </button>
              ))}
            </div>
            <button type="button" className="ac-comm-btn ac-comm-right" onClick={() => setWizard(true)}>
              <SquarePen size={15} />
              New Message
            </button>
          </nav>
          <div className="ac-comm-searchrow">
            <SearchBox
              label="Search conversations"
              placeholder="Search people, companies, messages"
              value={search}
              onChange={setSearch}
            />
            <ChatPopover
              label="Sort"
              className="ac-chat-layout-menu"
              open={menu === "sort"}
              onOpenChange={(open) => setMenu(open ? "sort" : "")}
              trigger={
                <button type="button" className="ac-comm-btn">
                  <ArrowDownUp size={15} />
                  Sort
                </button>
              }
            >
              <div className="ac-chat-menu-heading">Sort by date</div>
              {["Newest first", "Oldest first", "Unread first"].map((value) => (
                <button
                  type="button"
                  className="ac-chat-simple-option"
                  key={value}
                  onClick={() => {
                    setSort(value);
                    setMenu("");
                  }}
                >
                  {value}
                  {sort === value && <Check />}
                </button>
              ))}
            </ChatPopover>
          </div>
          <div className="ac-comm-rows">
            {visible.map((row, i) => (
              <div key={row.id} className="ac-msg-listitem">
                {(i === 0 || visible[i - 1].group !== row.group) && (
                  <div className="ac-comm-date">{row.group}</div>
                )}
                <div className="ac-msg-rowwrap">
                  <button
                    className={`ac-comm-listrow ac-message-row ${row.unread ? "unread" : ""}`}
                    aria-current={thread?.id === row.id}
                    type="button"
                    onClick={() => choose(row.id)}
                  >
                    <span className="ac-msg-thumb">
                      <CommAvatar value={row.avatar} size={28} />
                      {row.mesh && <CommAvatar value={row.mesh} size={14} />}
                    </span>
                    <span className="ac-comm-rowcopy">
                      <span className="ac-comm-rowline">
                        <strong>{row.sender}</strong>
                        <small>{row.company}</small>
                        <time>{row.time}</time>
                      </span>
                      <span className="ac-comm-subject">{row.subject}</span>
                      <span className="ac-comm-preview">
                        <span>{row.preview}</span>
                        {row.unread && <i />}
                      </span>
                    </span>
                  </button>
                  <ChatPopover
                    label="Conversation actions"
                    open={menu === row.id}
                    onOpenChange={(open) => setMenu(open ? row.id : "")}
                    trigger={
                      <button
                        className="ac-comm-icon ac-msg-rowmore"
                        aria-label={`More for ${row.subject}`}
                      >
                        <Ellipsis size={15} />
                      </button>
                    }
                  >
                    <button
                      className="ac-chat-simple-option"
                      onClick={() => {
                        patch(row.id, { unread: !row.unread });
                        setMenu("");
                      }}
                    >
                      {row.unread ? "Mark as read" : "Mark as unread"}
                    </button>
                    <button className="ac-chat-simple-option" onClick={() => remove(row.id)}>
                      Archive conversation
                    </button>
                  </ChatPopover>
                </div>
              </div>
            ))}
            {!visible.length && <div className="ac-comm-empty">No conversations found</div>}
          </div>
          <CommHandle width={width} setWidth={setWidth} />
        </section>
        {thread ? (
          <MessageDetail
            key={thread.id}
            thread={thread}
            threads={threads}
            active={mobileOpen}
            back={back}
            post={(body, files, audio, mode) => post(thread.id, body, files, audio, mode)}
            patch={(fields) => patch(thread.id, fields)}
            onRemove={() => remove(thread.id)}
            forward={(id, body) => post(id, body)}
          />
        ) : (
          <div className="ac-comm-empty ac-comm-detail">Select a conversation</div>
        )}
      </div>
      {wizard && (
        <MessageWizard
          threads={threads}
          close={() => setWizard(false)}
          create={(row) => {
            update((rows) => [row, ...rows]);
            setWizard(false);
            setTab("All");
            setSearch("");
            choose(row.id);
          }}
        />
      )}
    </div>
  );
}
