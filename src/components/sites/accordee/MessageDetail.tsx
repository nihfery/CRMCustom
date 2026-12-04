"use client";

import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Check,
  ChevronDown,
  Copy,
  Download,
  Ellipsis,
  FileText,
  Forward,
  Link2,
  ListChecks,
  Mail,
  MessageSquare,
  MessageSquareReply,
  Mic,
  NotebookPen,
  Paperclip,
  Phone,
  Plus,
  SendHorizontal,
  SmilePlus,
  X,
} from "lucide-react";
import { ChatPopover } from "./ChatPopover";
import {
  addRelatedRecord,
  BackToList,
  CommAvatar,
  CommDialog,
  type CommThread,
  type Letter,
  useCommStorage,
} from "./CommunicationShared";
import { AgentMark } from "./shared";
import { dateFromOffset } from "./task-model";

const actionButtons = [
  ["Track a task", ListChecks],
  ["Share a document", FileText],
  ["Schedule a call", Phone],
] as const;

export function MessageDetail({
  thread,
  threads,
  active,
  back,
  post,
  patch,
  onRemove,
  forward,
}: {
  thread: CommThread;
  threads: CommThread[];
  active: boolean;
  back: () => void;
  post: (body: string, files?: string[], audio?: string, mode?: string) => void;
  patch: (update: Partial<CommThread>) => void;
  onRemove: () => void;
  forward: (id: string, body: string) => void;
}) {
  const [draft, saveDraft] = useCommStorage<string>(`accordee-local:message-draft:${thread.id}`, "");
  const [action, setAction] = useState("");
  const [formText, setFormText] = useState("");
  const [forwardId, setForwardId] = useState("");
  const [popover, setPopover] = useState("");
  const [kind, setKind] = useState("Message");
  const [replyTo, setReplyTo] = useState<Letter | null>(null);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [reactionState, changeReactions] = useCommStorage<Record<string, string[]>>(
    `accordee-local:reactions:${thread.id}`,
    {},
  );
  const [status, setStatus] = useState("");
  const [recording, setRecording] = useState(false);
  const recordingRef = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const clips = useRef<Blob[]>([]);
  const [voiceClip, setVoiceClip] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const actions = {
    "Track a task": `Turn this conversation into a task for ${thread.company}`,
    "Share a document": "Attach a proposal, contract or report from their files",
    "Schedule a call": `Add a call with ${thread.sender.split(" ")[0]} to tomorrow's tasks`,
  };
  const first = thread.sender.split(" ")[0];
  const localLinks = thread.links.filter(
    (link) => link.url.startsWith("/") && !link.text.startsWith("Open "),
  );
  const customerLink = localLinks.find((link) => link.url.startsWith("/customers/"));
  const composeLink = thread.links.find((link) => link.url.startsWith("mailto:"));
  const names = [
    ...new Set([
      "Jane Moore",
      "Veronica Han",
      "John Harry",
      "Lily Sinh Katty",
      "James Karen Baker",
      thread.sender,
    ]),
  ];

  useEffect(() => {
    return () => {
      if (recordingRef.current?.state === "recording") recordingRef.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!active || window.innerWidth >= 768) return;
    const frame = requestAnimationFrame(() => {
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, thread.id]);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2300);
    return () => clearTimeout(timer);
  }, [status]);
  function addAttachments(list: string[]) {
    setAttachments((current) => [...new Set([...current, ...list])]);
    setPopover("");
  }
  function send() {
    if (!draft.trim() && !attachments.length && !voiceClip) return;
    const body = [
      replyTo ? `↪ ${replyTo.sender}: ${replyTo.body.slice(0, 90)}` : "",
      kind === "Note" ? "Internal note" : "",
      draft.trim(),
    ]
      .filter(Boolean)
      .join("\n");
    post(body || (voiceClip ? "Voice note" : "Attachment"), attachments, voiceClip || undefined, kind);
    setReplyTo(null);
    setAttachments([]);
    setVoiceClip("");
    saveDraft(() => "");
    requestAnimationFrame(() => {
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
    });
  }
  function switchReact(key: string, icon: string) {
    changeReactions((current) => {
      const picked = current[key] ?? [];
      return {
        ...current,
        [key]: picked.includes(icon) ? picked.filter((emoji) => emoji !== icon) : [...picked, icon],
      };
    });
    setPopover("");
  }
  function openAction(label: string) {
    setAction(label);
    setFormText(
      label === "Track a task"
        ? thread.subject
        : label === "Schedule a call"
          ? `Call with ${thread.sender}`
          : "",
    );
  }
  async function voice() {
    if (recording) {
      recordingRef.current?.stop();
      return;
    }
    try {
      const feed = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = feed;
      const recorder = new MediaRecorder(feed);
      recordingRef.current = recorder;
      clips.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) clips.current.push(e.data);
      };
      recorder.onstop = () => {
        setRecording(false);
        feed.getTracks().forEach((track) => track.stop());
        const reader = new FileReader();
        reader.onload = () => setVoiceClip(typeof reader.result === "string" ? reader.result : "");
        reader.readAsDataURL(new Blob(clips.current, { type: recorder.mimeType }));
      };
      recorder.start();
      setRecording(true);
    } catch {
      setStatus("Microphone unavailable");
    }
  }
  function commitAction() {
    if (action === "Forward message") {
      if (forwardId) forward(forwardId, `Forwarded from ${thread.sender}\n${formText}`);
    } else if (action === "Share a document") {
      if (formText.trim()) addAttachments([formText.trim()]);
    } else {
      addRelatedRecord("/tasks", formText, {
        Company: thread.company,
        Owner: "Jane Moore",
        "Due date": dateFromOffset(action === "Schedule a call" ? 1 : 0),
        "Linked to": thread.subject,
        Link: "/messages#" + thread.id,
      });
      setStatus(action === "Schedule a call" ? "Call scheduled" : "Task added");
    }
    setAction("");
  }
  const menuChange = (key: string) => (open: boolean) => setPopover(open ? key : "");
  return (
    <section className="ac-comm-detail ac-msg-detail" aria-label="Conversation">
      <BackToList label="All conversations" onClick={back} />
      <div className="ac-msg-toolbar">
        <CommAvatar value={thread.avatar} />
        <strong>{thread.sender}</strong>
        <span>{thread.subject}</span>
        <div className="ac-msg-context">
          {localLinks.map((link) => (
            <a key={link.url} className="ac-comm-pill" title={link.title} href={link.url}>
              {link === customerLink ? (
                <CommAvatar value={thread.mesh || "mesh-g2"} size={14} />
              ) : (
                <FileText size={14} />
              )}
              {link.text}
            </a>
          ))}
        </div>
        <ChatPopover
          label="Conversation options"
          open={popover === "thread"}
          onOpenChange={menuChange("thread")}
          trigger={
            <button type="button" className="ac-comm-icon" aria-label="Conversation options">
              <Ellipsis />
            </button>
          }
        >
          <button
            className="ac-chat-simple-option"
            onClick={() => {
              patch({ unread: !thread.unread });
              setPopover("");
            }}
          >
            {thread.unread ? "Mark as read" : "Mark as unread"}
          </button>
          <button
            className="ac-chat-simple-option"
            onClick={() => {
              navigator.clipboard
                ?.writeText(location.origin + "/messages#" + thread.id)
                .then(() => setStatus("Link copied"))
                .catch(() => setStatus("Copy the address from the browser"));
              setPopover("");
            }}
          >
            <Link2 />
            Copy link
          </button>
          <button className="ac-chat-simple-option" onClick={onRemove}>
            Archive conversation
          </button>
        </ChatPopover>
      </div>
      <div className="ac-msg-log" ref={log}>
        <div className="ac-msg-intro">
          <header>
            <h2>Chat with {thread.sender}</h2>
            <p>{thread.people}</p>
          </header>
          <div className="ac-msg-intro-links">
            {customerLink && (
              <a className="ac-comm-btn" href={customerLink.url}>
                <CommAvatar size={16} value={thread.mesh || "mesh-g2"} />
                Open {thread.company}
              </a>
            )}
            {composeLink && (
              <a className="ac-comm-btn" href={composeLink.url}>
                <Mail size={16} />
                Email {first} directly
              </a>
            )}
          </div>
          <div className="ac-msg-actioncards">
            {actionButtons.map(([name, Icon]) => (
              <button type="button" key={name} onClick={() => openAction(name)}>
                <span>
                  <Icon size={20} />
                </span>
                <div>
                  <strong>{name}</strong>
                  <small>{actions[name]}</small>
                </div>
              </button>
            ))}
          </div>
        </div>
        {thread.letters.map((letter, i) => (
          <div key={i}>
            {(i === 0 || letter.group !== thread.letters[i - 1].group) && (
              <div className="ac-msg-day">
                <span>{letter.group || "Today"}</span>
              </div>
            )}
            <article className="ac-msg-entry">
              <CommAvatar value={letter.avatar} size={36} />
              <div>
                <header>
                  <strong>{letter.sender}</strong>
                  <time>{letter.date}</time>
                </header>
                <p>{letter.body}</p>
                {letter.files?.map((name) => (
                  <small key={name} className="ac-msg-file">
                    <Paperclip size={12} />
                    {name}
                  </small>
                ))}
                {letter.audio && <audio controls src={letter.audio} />}
                {reactionState[i]?.length > 0 && (
                  <div className="ac-msg-reactions">
                    {reactionState[i].map((icon) => (
                      <button key={icon} onClick={() => switchReact(String(i), icon)}>
                        {icon} 1
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="ac-msg-hover" role="toolbar" aria-label="Message actions">
                {["👍", "❤️", "🎉"].map((icon) => (
                  <button
                    aria-label={`React ${icon}`}
                    key={icon}
                    onClick={() => switchReact(String(i), icon)}
                  >
                    {icon}
                  </button>
                ))}
                <ChatPopover
                  label="Add reaction"
                  open={popover === `react${i}`}
                  onOpenChange={menuChange(`react${i}`)}
                  trigger={
                    <button aria-label="Add reaction">
                      <SmilePlus size={15} />
                    </button>
                  }
                >
                  <div className="ac-msg-emojis">
                    {["👍", "❤️", "🎉", "🙏", "😊", "👀", "✅", "🔥"].map((icon) => (
                      <button key={icon} onClick={() => switchReact(String(i), icon)}>
                        {icon}
                      </button>
                    ))}
                  </div>
                </ChatPopover>
                <button
                  aria-label="Reply in thread"
                  onClick={() => {
                    setReplyTo(letter);
                    input.current?.focus();
                  }}
                >
                  <MessageSquareReply size={15} />
                </button>
                <button
                  aria-label="Forward"
                  onClick={() => {
                    setAction("Forward message");
                    setFormText(letter.body);
                    setForwardId("");
                  }}
                >
                  <Forward size={15} />
                </button>
                <button
                  aria-label="Copy message"
                  onClick={() =>
                    navigator.clipboard
                      ?.writeText(letter.body)
                      .then(() => setStatus("Message copied"))
                      .catch(() => setStatus("Copy unavailable"))
                  }
                >
                  <Copy size={14} />
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
      <div className="ac-msg-compose-wrap">
        <div className="ac-msg-compose">
          {replyTo && (
            <div className="ac-msg-replyto">
              <span>
                Reply to {replyTo.sender} · {replyTo.body.slice(0, 82)}
              </span>
              <button aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
                <X size={14} />
              </button>
            </div>
          )}
          {attachments.length > 0 && (
            <div className="ac-comm-chips">
              {attachments.map((name) => (
                <button key={name} onClick={() => setAttachments(attachments.filter((a) => a !== name))}>
                  <Paperclip size={14} />
                  {name}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}
          {voiceClip && <audio controls src={voiceClip} />}
          <textarea
            ref={input}
            rows={1}
            aria-label={`Write to ${first}…`}
            placeholder={
              kind === "Note"
                ? "Write an internal note…"
                : kind === "Ask AI"
                  ? "Ask Rune about this thread…"
                  : `Write to ${first}…`
            }
            value={draft}
            onChange={(e) => {
              const value = e.target.value;
              saveDraft(() => value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="ac-msg-composetools">
            <input
              type="file"
              multiple
              hidden
              ref={files}
              onChange={(e) => addAttachments(Array.from(e.target.files ?? []).map((item) => item.name))}
            />
            <ChatPopover
              label="Add"
              open={popover === "attach"}
              onOpenChange={menuChange("attach")}
              trigger={
                <button type="button" aria-label="Add" className="ac-comm-icon">
                  <Plus />
                </button>
              }
            >
              <button
                className="ac-chat-simple-option"
                onClick={() => {
                  setPopover("");
                  openAction("Track a task");
                }}
              >
                <ListChecks />
                Add a task
              </button>
              <button
                className="ac-chat-simple-option"
                onClick={() => {
                  setPopover("");
                  openAction("Share a document");
                }}
              >
                <FileText />
                Attach a document
              </button>
              <button
                className="ac-chat-simple-option"
                onClick={() => {
                  setPopover("");
                  files.current?.click();
                }}
              >
                <Paperclip />
                Upload a file
              </button>
              <button className="ac-chat-simple-option" onClick={() => setPopover("compose-emoji")}>
                <SmilePlus />
                Insert an emoji
              </button>
            </ChatPopover>
            {popover === "compose-emoji" && (
              <div className="ac-msg-inline-emojis">
                {["👍", "❤️", "🎉", "😊", "🙏"].map((icon) => (
                  <button
                    key={icon}
                    onClick={() => {
                      saveDraft((value) => value + icon);
                      setPopover("");
                    }}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            )}
            <ChatPopover
              label="Mention"
              open={popover === "mention"}
              onOpenChange={menuChange("mention")}
              trigger={
                <button type="button" aria-label="Mention someone" className="ac-comm-icon">
                  <AtSign />
                </button>
              }
            >
              {names.map((name) => (
                <button
                  className="ac-chat-simple-option"
                  key={name}
                  onClick={() => {
                    saveDraft((v) => `${v}${v ? " " : ""}@${name} `);
                    setPopover("");
                    input.current?.focus();
                  }}
                >
                  {name}
                </button>
              ))}
            </ChatPopover>
            <span className="ac-msg-divider" />
            <ChatPopover
              label="Writing mode"
              open={popover === "kind"}
              onOpenChange={menuChange("kind")}
              trigger={
                <button type="button" className="ac-comm-plain" aria-label={`Writing a ${kind}`}>
                  <MessageSquare size={15} />
                  {kind}
                  <ChevronDown size={13} />
                </button>
              }
            >
              <div className="ac-chat-menu-heading">Write a</div>
              {["Message", "Note", "Ask AI"].map((value) => (
                <button
                  className="ac-chat-simple-option"
                  key={value}
                  onClick={() => {
                    setKind(value);
                    setPopover("");
                  }}
                >
                  {value === "Message" ? (
                    <MessageSquare />
                  ) : value === "Note" ? (
                    <NotebookPen />
                  ) : (
                    <AgentMark />
                  )}
                  {value}
                  {kind === value && <Check />}
                </button>
              ))}
            </ChatPopover>
            <button
              type="button"
              aria-label="Draft a reply with AI"
              className="ac-comm-plain ac-msg-ai-draft"
              onClick={() => {
                saveDraft(
                  () =>
                    `Hi ${first}, thanks for the update. I’ll follow up about ${thread.subject.toLowerCase()} and share the next steps with you.`,
                );
                input.current?.focus();
              }}
            >
              <AgentMark />
              <span>Draft</span>
            </button>
            <button
              type="button"
              className="ac-comm-icon ac-comm-right"
              aria-label={recording ? "Stop recording" : "Record a voice note"}
              aria-pressed={recording}
              onClick={voice}
            >
              <Mic />
            </button>
            <button
              type="button"
              className="ac-msg-send"
              aria-label="Send"
              disabled={!draft.trim() && !attachments.length && !voiceClip}
              onClick={send}
            >
              <SendHorizontal size={16} />
            </button>
          </div>
        </div>
      </div>
      {action && (
        <CommDialog title={action} onClose={() => setAction("")}>
          <div className="ac-comm-dialog-content">
            {action === "Forward message" ? (
              <label>
                Conversation
                <select value={forwardId} onChange={(e) => setForwardId(e.target.value)}>
                  <option value="">Choose a conversation</option>
                  {threads
                    .filter((item) => item.id !== thread.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.sender} · {item.company}
                      </option>
                    ))}
                </select>
              </label>
            ) : null}
            <label>
              {action === "Share a document"
                ? "Document"
                : action === "Forward message"
                  ? "Message"
                  : "Task"}
              <input
                value={formText}
                onChange={(e) => setFormText(e.target.value)}
                placeholder={action === "Share a document" ? "Document name" : ""}
              />
            </label>
            {action === "Share a document" && (
              <button
                className="ac-comm-btn"
                onClick={() => {
                  setAction("");
                  files.current?.click();
                }}
              >
                <Download size={15} />
                Choose a file
              </button>
            )}
            <footer>
              <button className="ac-comm-btn" onClick={() => setAction("")}>
                Cancel
              </button>
              <button
                className="ac-comm-btn ac-comm-black"
                disabled={!formText.trim() || (action === "Forward message" && !forwardId)}
                onClick={commitAction}
              >
                {action === "Forward message"
                  ? "Forward"
                  : action === "Share a document"
                    ? "Attach"
                    : "Add task"}
              </button>
            </footer>
          </div>
        </CommDialog>
      )}
      {status && (
        <div className="ac-comm-toast" role="status">
          {status}
        </div>
      )}
    </section>
  );
}
