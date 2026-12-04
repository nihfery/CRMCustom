"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownRight,
  Download,
  ExternalLink,
  FileText,
  Minus,
  PanelsTopLeft,
  PanelRight,
  RefreshCw,
  Share2,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";
import { AgentMark, type Agent } from "./shared";
import { ChatPopover } from "./ChatPopover";
import { MessageInput } from "./MessageInput";
import { sampleMessages, type ChatTurn, type Conversation } from "./chat-data";

export type ChatLayout = "side" | "popup" | "full" | "minimized";
const layoutOptions = [
  ["Side Drawer", "side", PanelRight],
  ["Full Page", "full", PanelsTopLeft],
  ["Pop Up", "popup", ExternalLink],
  ["Minimize", "minimized", Minus],
] as const;

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function downloadReport() {
  // PDF byte offsets below refer only to the ASCII document stream.
  const lines = [
    "Quarterly sales report for Acme Corp",
    "Sample workspace",
    "",
    "Company: Acme Corp",
    "Report type: Quarterly sales report",
    "",
    "Conversation summary",
    "The sample workspace matched two companies: Acme Corp and New Acme Corp.",
    "Jane selected Acme Corp for this report.",
  ];
  const stream =
    "BT /F1 14 Tf 52 754 Td 22 TL " +
    lines
      .map((line, i) => (i ? "T* " : "") + "(" + line.replace(/[()\\]/g, "\\$&") + ") Tj")
      .join("\n") +
    " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => String(offset).padStart(10, "0") + " 00000 n \n")
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  link.href = url;
  link.download = "Quarterly sales report for Acme Corp.pdf";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReplyCard({ turn, onSend }: { turn: ChatTurn; onSend: (text: string) => void }) {
  const [vote, setVote] = useState("");
  const [shared, setShared] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const card = turn.reply.card;
  if (card === "customers")
    return (
      <div className="ac-reply-options">
        {["Acme Corp", "New Acme Corp"].map((name) => (
          <button type="button" key={name} onClick={() => onSend(name)}>
            {name}
          </button>
        ))}
      </div>
    );
  if (card === "report")
    return (
      <div className="ac-report-card">
        <FileText size={20} />
        <div>
          <strong>Quarterly sales report for Acme Corp.pdf</strong>
          <p>
            Explore your Stripe data thoroughly to uncover vital insights that can shape your business
            strategies. By analyzing trends and patterns, you can make informed decisions.
          </p>
          {showLink && (
            <input
              aria-label="Report share link"
              readOnly
              value={`${window.location.origin}/?chat=Quarterly+sales+report`}
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
          <div className="ac-report-actions">
            <button
              type="button"
              onClick={async () => {
                const result = await copyText(`${window.location.origin}/?chat=Quarterly+sales+report`);
                setShared(result);
                setShowLink(!result);
              }}
            >
              {shared ? <Check /> : <Share2 />}
              {shared ? "Copied" : "Share"}
            </button>
            <button type="button" onClick={downloadReport}>
              <Download />
              Download
            </button>
          </div>
        </div>
      </div>
    );
  if (card === "poll")
    return (
      <div className="ac-result-card">
        <strong>Team poll: How should we re-engage Acme Corp?</strong>
        <small>{vote ? 14 : 13} votes · closes Friday</small>
        {[
          "Schedule an executive check-in",
          "Offer an integration walkthrough",
          "Send a renewal discount",
          "Wait until next quarter",
        ].map((label) => (
          <button
            type="button"
            key={label}
            className="ac-poll-choice"
            aria-pressed={vote === label}
            onClick={() => setVote(label)}
          >
            <span>{label}</span>
            {vote === label && <Check size={14} />}
          </button>
        ))}
      </div>
    );
  if (card === "emails")
    return (
      <div className="ac-result-card">
        <div className="ac-results-header">
          <strong>5 emails</strong>
          <Link prefetch={false} href="/emails">
            Open Emails <ExternalLink size={13} />
          </Link>
        </div>
        {sampleMessages.map(([person, time, subject, preview]) => (
          <details className="ac-email-result" key={subject}>
            <summary>
              <small>
                {person} · {time}
              </small>
              <strong>{subject}</strong>
            </summary>
            <p>{preview}</p>
          </details>
        ))}
      </div>
    );
  if (card === "contracts")
    return (
      <div className="ac-result-card">
        <div className="ac-results-header">
          <strong>Scale plan subscription</strong>
          <Link prefetch={false} href="/contracts">
            Open Contracts <ExternalLink size={13} />
          </Link>
        </div>
        <small>Global Dynamics Corp · CT-1001</small>
        <p>Scale · 99 seats · $47,520 per year</p>
      </div>
    );
  return null;
}

function ChatExchange({
  agent,
  turn,
  onSend,
  onRegenerate,
  thinking,
}: {
  agent: Agent;
  turn: ChatTurn;
  onSend: (text: string) => void;
  onRegenerate: () => void;
  thinking: boolean;
}) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const [copied, setCopied] = useState(false);
  const { tools, text } = turn.reply;
  return (
    <article className="ac-chat-exchange">
      <div className="ac-user-message">{turn.question}</div>
      <div className="ac-respond">
        <button
          type="button"
          className="ac-tools-used"
          aria-expanded={thinking || toolsOpen}
          onClick={() => setToolsOpen(!toolsOpen)}
        >
          <AgentMark agent={agent} />
          {thinking ? "Thinking…" : `${tools.length} ${tools.length === 1 ? "tool" : "tools"} used`}
          {!thinking && (toolsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        </button>
        {(toolsOpen || thinking) && (
          <ol className="ac-chat-work">
            <li>
              <strong>Working</strong>
              <p>
                I’m reading “
                {turn.question.length > 76 ? turn.question.slice(0, 76) + "…" : turn.question}” as a
                question about your live workspace data.
              </p>
            </li>
            {!thinking && tools.map((tool) => <li key={tool}>{tool}</li>)}
            {!thinking && (
              <li>
                <strong>Processing</strong>
                <p>Putting it together: {text}</p>
              </li>
            )}
          </ol>
        )}
        {!thinking && (
          <>
            <p className="ac-agent-response">{text}</p>
            <ReplyCard turn={turn} onSend={onSend} />
            <div className="ac-chat-response-actions">
              <button
                type="button"
                aria-label="Copy response"
                title="Copy"
                onClick={async () => setCopied(await copyText(text))}
              >
                {copied ? <Check /> : <Copy />}
              </button>
              <button
                type="button"
                aria-label="Like response"
                title="Like"
                aria-pressed={liked}
                onClick={() => setLiked(!liked)}
              >
                <ThumbsUp />
              </button>
              <button
                type="button"
                aria-label="Regenerate response"
                title="Regenerate"
                onClick={onRegenerate}
              >
                <RefreshCw />
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export function ChatConversation({
  agent,
  thread,
  layout,
  onLayout,
  onClose,
  onSend,
  onFavorite,
}: {
  agent: Agent;
  thread: Conversation;
  layout: ChatLayout;
  onLayout: (layout: ChatLayout) => void;
  onClose: () => void;
  onSend: (text: string) => void;
  onFavorite: () => void;
}) {
  const [options, setOptions] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      if (timeout.current !== null) clearTimeout(timeout.current);
    },
    [],
  );
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread.turns.length, thread.title, layout, pending]);

  function animate(index: number) {
    if (timeout.current !== null) clearTimeout(timeout.current);
    setPending(index);
    timeout.current = setTimeout(() => setPending(null), 700);
  }
  function send(text: string) {
    animate(thread.turns.length);
    onSend(text);
  }
  const suggestions =
    thread.title === "Quarterly sales report"
      ? ["Update contract liability time range to 5.5 years", "Draft updated description for Acme Corp"]
      : ["Go into more detail", "Turn this into tasks"];
  const appName = thread.title.startsWith("Ask about ") ? thread.title.slice(10) : null;

  if (layout === "minimized")
    return (
      <button type="button" className="ac-chat-minibar" onClick={() => onLayout("popup")}>
        <AgentMark agent={agent} />
        {thread.title}
        <ChevronRight size={14} />
      </button>
    );

  return (
    <section
      className={`ac-chat-conversation ac-chat-${layout}`}
      role={layout === "full" ? "region" : "dialog"}
      aria-label={thread.title}
      onKeyDown={(event) => {
        if (event.key === "Escape" && layout !== "full" && !options && !event.defaultPrevented)
          onClose();
      }}
    >
      {layout !== "full" && (
        <div className="ac-chat-panelbar">
          <div className="ac-chat-trail">
            <span>Agent</span>
            <i>/</i>
            <span>{agent.name}</span>
            <i>/</i>
            <strong>{thread.title}</strong>
          </div>
          <button
            type="button"
            className="ac-chat-favorite"
            aria-pressed={Boolean(thread.favorite)}
            title={thread.favorite ? "Remove from favorites" : "Add to favorites"}
            onClick={onFavorite}
          >
            <Star size={16} fill={thread.favorite ? "currentColor" : "none"} />
            <span>Favorite</span>
          </button>
          <span className="ac-chat-panel-divider" />
          <ChatPopover
            label="Switch layout"
            className="ac-chat-layout-menu"
            open={options}
            onOpenChange={setOptions}
            trigger={
              <button type="button" aria-label="Switch layout" title="Switch layout">
                <PanelsTopLeft size={16} />
              </button>
            }
          >
            <div className="ac-chat-menu-heading">Switch layout</div>
            {layoutOptions.map(([name, value, Icon]) => (
              <button
                type="button"
                role="menuitem"
                className="ac-chat-simple-option"
                key={value}
                onClick={() => {
                  setOptions(false);
                  onLayout(value);
                }}
              >
                <Icon size={16} />
                {name}
                {value === layout && <Check size={13} />}
              </button>
            ))}
          </ChatPopover>
          <button type="button" aria-label="Close chat" title="Close chat" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="ac-chat-log" ref={scroller}>
        {thread.turns.length === 0 ? (
          <div className="ac-quick-welcome">
            <AgentMark agent={agent} size={24} />
            <h2>{appName ? thread.title : `New chat with ${agent.name}`}</h2>
            <p>
              {appName
                ? "I know what it does, which functions it adds to your agents and how to set it up."
                : "Ask anything about your customers, contracts or reports."}
            </p>
            {appName && (
              <div className="ac-reply-options">
                {[
                  `What can ${appName} do?`,
                  `How do I connect ${appName}?`,
                  `Which agents can use ${appName}?`,
                ].map((question) => (
                  <button key={question} type="button" onClick={() => send(question)}>
                    {question}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="ac-chat-turns">
            {thread.turns.map((turn, index) => (
              <ChatExchange
                key={index}
                agent={agent}
                turn={turn}
                thinking={pending === index}
                onSend={send}
                onRegenerate={() => animate(index)}
              />
            ))}
            {pending === null && (
              <div className="ac-followups">
                <span>Conversation suggestions:</span>
                {suggestions.map((text) => (
                  <button type="button" key={text} onClick={() => send(text)}>
                    <CornerDownRight size={15} />
                    {text}
                    <AgentMark agent={agent} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="ac-followup-composer">
        <MessageInput initial={!thread.turns.length} onSend={send} />
      </div>
    </section>
  );
}
