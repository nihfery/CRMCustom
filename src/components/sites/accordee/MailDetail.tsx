"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  CornerUpLeft,
  Forward,
  LifeBuoy,
  Mail,
  MailOpen,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Reply,
  ReplyAll,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AgentMark } from "./shared";
import {
  addRelatedRecord,
  BackToList,
  CommAvatar,
  type CommThread,
  type Letter,
  type ThreadAction,
} from "./CommunicationShared";
import { ChatPopover } from "./ChatPopover";

type ReplyMode = "" | "Reply" | "Reply all" | "Forward";
function LetterBlock({
  letter,
  previous,
  defaultOpen,
}: {
  letter: Letter;
  previous?: Letter;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [quote, setQuote] = useState(false);
  const date = letter.date.includes(",") ? letter.date.split(",")[0] : letter.date;
  return (
    <div className="ac-mail-letter">
      {open ? (
        <article>
          <button type="button" className="ac-mail-letterline" onClick={() => setOpen(false)}>
            <CommAvatar value={letter.avatar} size={32} />
            <span className="ac-mail-who">
              <strong>{letter.sender}</strong>
              <small>{letter.addr}</small>
              <small>{letter.to}</small>
            </span>
            <time>{letter.date}</time>
          </button>
          <div className="ac-mail-bodycopy">
            <p>{letter.body}</p>
            {letter.files?.map((name) => (
              <details key={name} className="ac-mail-file">
                <summary>
                  <Paperclip size={15} />
                  {name}
                </summary>
                <small>Attachment in this email</small>
              </details>
            ))}
            {previous && (
              <>
                <button
                  type="button"
                  title="Show quoted text"
                  aria-label="Show quoted text"
                  className="ac-mail-quote-toggle"
                  onClick={() => setQuote(!quote)}
                >
                  <MoreHorizontal size={13} />
                </button>
                {quote && (
                  <blockquote>
                    On {previous.date}, {previous.sender} wrote:
                    <br />
                    {previous.body}
                  </blockquote>
                )}
              </>
            )}
          </div>
        </article>
      ) : (
        <button type="button" className="ac-mail-collapsed" onClick={() => setOpen(true)}>
          <CommAvatar value={letter.avatar} />
          <span>{letter.sender}</span>
          <small>{letter.body.replace(/\s+/g, " ")}</small>
          <time>{date}</time>
        </button>
      )}
    </div>
  );
}

export function MailDetail({
  thread,
  isDraft,
  archived,
  back,
  onDraft,
  onAct,
  onReply,
}: {
  thread: CommThread;
  isDraft: boolean;
  archived: boolean;
  back: () => void;
  onDraft: () => void;
  onAct: (action: ThreadAction) => void;
  onReply: (body: string, mode: string, recipient: string) => void;
}) {
  const [replyMode, setReplyMode] = useState<ReplyMode>("");
  const [replyText, setReplyText] = useState("");
  const [recipient, setRecipient] = useState("");
  const [ai, setAi] = useState(false);
  const [ticket, setTicket] = useState(false);
  const [ticketId, setTicketId] = useState("");
  const [quoted, setQuoted] = useState(false);
  const last = thread.letters.at(-1);
  const people =
    thread.people || [...new Set(thread.letters.map((l) => l.sender))].join(", ") || thread.sender;
  const avatars =
    "participants" in thread && Array.isArray(thread.participants)
      ? (thread.participants as string[])
      : [...new Set(thread.letters.map((l) => l.avatar))].slice(0, 3);
  function send() {
    if (!replyText.trim() || (replyMode === "Forward" && !recipient.trim())) return;
    onReply(replyText.trim(), replyMode, recipient);
    setReplyText("");
    setRecipient("");
    setReplyMode("");
  }
  function start(mode: ReplyMode) {
    setReplyMode(mode);
    setRecipient(
      mode === "Forward" ? "" : last?.sender === "You" ? thread.sender : (last?.sender ?? thread.sender),
    );
  }
  return (
    <section aria-label="Email" className="ac-mail-detail ac-comm-detail">
      <BackToList onClick={back} />
      <div className="ac-mail-detail-scroll">
        <div className="ac-mail-detail-inner">
          {isDraft ? (
            <>
              <small>Draft · {thread.time}</small>
              <h1>{thread.subject}</h1>
              <p>{last?.to || thread.sender.replace("Draft to", "To")}</p>
              <p className="ac-comm-preline">{last?.body || thread.preview}</p>
              <div>
                <button type="button" className="ac-comm-btn" onClick={onDraft}>
                  <Pencil size={15} />
                  Continue writing
                </button>
              </div>
            </>
          ) : (
            <>
              <header>
                <div className="ac-mail-subject">
                  <h1>{thread.subject}</h1>
                  <div className="ac-mail-actions">
                    <button
                      type="button"
                      aria-label="Create ticket"
                      title="Create ticket"
                      className="ac-comm-icon"
                      onClick={() => setTicket(!ticket)}
                    >
                      <LifeBuoy />
                    </button>
                    <button
                      type="button"
                      aria-label={archived ? "Move to Inbox" : "Archive"}
                      title={archived ? "Move to Inbox" : "Archive"}
                      className="ac-comm-icon"
                      onClick={() => onAct("archive")}
                    >
                      {archived ? <ArchiveRestore /> : <Archive />}
                    </button>
                    <button
                      type="button"
                      aria-label={thread.unread ? "Mark as read" : "Mark as unread"}
                      title={thread.unread ? "Mark as read" : "Mark as unread"}
                      className="ac-comm-icon"
                      onClick={() => onAct("unread")}
                    >
                      {thread.unread ? <Mail /> : <MailOpen />}
                    </button>
                    <button
                      type="button"
                      aria-label={thread.starred ? "Remove star" : "Star"}
                      title={thread.starred ? "Remove star" : "Star"}
                      className="ac-comm-icon"
                      onClick={() => onAct("star")}
                    >
                      <Star className={thread.starred ? "ac-yellow-star" : ""} />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete"
                      title="Delete"
                      className="ac-comm-icon"
                      onClick={() => onAct("delete")}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
                <div className="ac-mail-linked">
                  <span className="ac-mail-avatar-stack">
                    {avatars.map((value, i) => (
                      <CommAvatar key={i} value={value} size={22} />
                    ))}
                  </span>
                  <span className="ac-mail-people">{people}</span>
                  <div className="ac-mail-link-pills">
                    {thread.links
                      .filter((link) => link.url.startsWith("/"))
                      .map((link) => (
                        <a key={link.url} className="ac-comm-pill" href={link.url}>
                          <CommAvatar value={thread.mesh || "mesh-g2"} size={16} />
                          {link.text.endsWith("Qualified") ? (
                            <>
                              {link.text.replace(/Qualified$/, "")}
                              <small>● Qualified</small>
                            </>
                          ) : (
                            link.text
                          )}
                        </a>
                      ))}
                  </div>
                </div>
              </header>
              {ticket && (
                <div className="ac-result-card">
                  <strong>{ticketId ? "Ticket created" : "Create ticket"}</strong>
                  <p>{thread.subject}</p>
                  {!ticketId && (
                    <button
                      className="ac-comm-btn"
                      onClick={() =>
                        setTicketId(
                          addRelatedRecord("/helpdesk", thread.subject, {
                            Customer: thread.company,
                            Requester: thread.sender,
                            Status: "Open",
                            Description: thread.preview,
                            Email: thread.id,
                          }),
                        )
                      }
                    >
                      Create ticket
                    </button>
                  )}
                  <Link
                    prefetch={false}
                    className="ac-comm-btn"
                    href={ticketId ? "/helpdesk?record=" + ticketId : "/helpdesk"}
                  >
                    Open Helpdesk
                  </Link>
                </div>
              )}
              <div className="ac-mail-letters">
                {thread.letters.map((letter, i) => (
                  <LetterBlock
                    key={i}
                    previous={thread.letters[i - 1]}
                    letter={letter}
                    defaultOpen={i === thread.letters.length - 1}
                  />
                ))}
              </div>
              {replyMode ? (
                <div className="ac-mail-reply-form">
                  <header>
                    <CornerUpLeft size={15} />
                    {replyMode}
                    <input
                      aria-label="Reply recipients"
                      value={recipient}
                      placeholder="Name or email"
                      onChange={(e) => setRecipient(e.target.value)}
                    />
                    <button
                      type="button"
                      className="ac-comm-icon"
                      aria-label="Close reply"
                      onClick={() => setReplyMode("")}
                    >
                      <X size={15} />
                    </button>
                  </header>
                  <textarea
                    autoFocus
                    aria-label="Your reply"
                    placeholder={`Reply to ${thread.sender.split(" ")[0]}…`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        send();
                      }
                    }}
                  />
                  {last && (
                    <>
                      <button
                        type="button"
                        className="ac-mail-quote-toggle"
                        aria-label="Show quoted text"
                        onClick={() => setQuoted(!quoted)}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                      {quoted && (
                        <blockquote>
                          On {last.date}, {last.sender} wrote:
                          <br />
                          {last.body}
                        </blockquote>
                      )}
                    </>
                  )}
                  <footer>
                    <button
                      className="ac-comm-btn"
                      onClick={() =>
                        setReplyText(
                          `Hi ${thread.sender.split(" ")[0]},\n\nThanks for the update about ${thread.subject.toLowerCase()}. I’ll follow up shortly.\n\nJane`,
                        )
                      }
                    >
                      <AgentMark />
                      Draft
                    </button>
                    <button
                      type="button"
                      className="ac-comm-btn ac-comm-black"
                      disabled={!replyText.trim() || (!recipient && replyMode === "Forward")}
                      onClick={send}
                    >
                      <Send size={14} />
                      Send
                    </button>
                  </footer>
                </div>
              ) : (
                <div className="ac-mail-reply-actions">
                  {(
                    [
                      ["Reply", Reply],
                      ["Reply all", ReplyAll],
                      ["Forward", Forward],
                    ] as const
                  ).map(([mode, Icon]) => (
                    <button key={mode} type="button" className="ac-comm-btn" onClick={() => start(mode)}>
                      <Icon size={15} />
                      {mode}
                    </button>
                  ))}
                  <ChatPopover
                    label="Ask AI"
                    open={ai}
                    onOpenChange={setAi}
                    trigger={
                      <button type="button" className="ac-comm-btn">
                        <AgentMark />
                        Ask AI
                        <ChevronDown size={13} />
                      </button>
                    }
                  >
                    {["Summarise thread", "Draft a reply", "Find action items"].map((name) => (
                      <button
                        key={name}
                        type="button"
                        className="ac-chat-simple-option"
                        onClick={() => {
                          setAi(false);
                          start("Reply");
                          setReplyText(
                            name === "Draft a reply"
                              ? `Hi ${thread.sender.split(" ")[0]},\n\nThanks for the update. I’ll follow up about ${thread.subject.toLowerCase()}.\n\nJane`
                              : (last?.body ?? thread.preview),
                          );
                        }}
                      >
                        <AgentMark />
                        {name}
                      </button>
                    ))}
                  </ChatPopover>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
