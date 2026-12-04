"use client";

import { useRef, useState } from "react";
import {
  Copy,
  FileText,
  Maximize2,
  Minimize2,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ChatPopover } from "./ChatPopover";
import { CommDialog } from "./CommunicationShared";

export type MailDraft = {
  id?: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  attachments: string[];
};

export const emptyMail: MailDraft = { to: "", subject: "", body: "", attachments: [] };

export function MailComposer({
  initial,
  addresses,
  save,
  send,
  discard,
}: {
  initial: MailDraft;
  addresses: string[];
  save: (draft: MailDraft) => void;
  send: (draft: MailDraft) => void;
  discard: (id?: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [cc, setCc] = useState(Boolean(initial.cc || initial.bcc));
  const [large, setLarge] = useState(false);
  const [menu, setMenu] = useState<"templates" | "ai" | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const change = (key: keyof MailDraft, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  function insert(template: string) {
    const first = draft.to.split(/[ @,]/)[0] || "there";
    const bodies: Record<string, string> = {
      "Meeting follow-up": `Hi ${first},\n\nThank you for meeting with us. Here’s a quick recap and the next steps we discussed.\n\nBest,\nJane`,
      "Renewal check-in": `Hi ${first},\n\nYour subscription is coming up for renewal. Could we set aside time to review your plan?\n\nBest,\nJane`,
      "Payment reminder": `Hi ${first},\n\nCould you confirm the status of your latest invoice? I’m happy to help with any questions.\n\nThanks,\nJane`,
    };
    setDraft((current) => ({
      ...current,
      subject: current.subject || template,
      body: bodies[template] ?? current.body,
    }));
    setMenu(null);
  }
  return (
    <CommDialog
      title="New email"
      className={`ac-mail-compose-layer ${large ? "ac-mail-compose-max" : ""}`}
      onClose={() => save(draft)}
    >
      <button
        type="button"
        className="ac-comm-icon ac-mail-expand"
        title="Layout"
        aria-label="Layout"
        onClick={() => setLarge(!large)}
      >
        {large ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
      </button>
      <form
        className="ac-mail-compose-body"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.to.trim()) send(draft);
        }}
      >
        <label>
          To
          <input
            list="ac-mail-addresses"
            placeholder="Name or email"
            aria-label="To recipients"
            value={draft.to}
            onChange={(e) => change("to", e.target.value)}
          />
          <button type="button" onClick={() => setCc(!cc)}>
            Cc/Bcc
          </button>
        </label>
        <datalist id="ac-mail-addresses">
          {addresses.filter(Boolean).map((address) => (
            <option key={address} value={address} />
          ))}
        </datalist>
        {cc && (
          <>
            <label>
              Cc
              <input
                aria-label="Cc recipients"
                placeholder="Name or email"
                value={draft.cc ?? ""}
                list="ac-mail-addresses"
                onChange={(e) => change("cc", e.target.value)}
              />
            </label>
            <label>
              Bcc
              <input
                aria-label="Bcc recipients"
                placeholder="Name or email"
                value={draft.bcc ?? ""}
                list="ac-mail-addresses"
                onChange={(e) => change("bcc", e.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Subject
          <input
            placeholder="What's it about?"
            value={draft.subject}
            onChange={(e) => change("subject", e.target.value)}
          />
        </label>
        <textarea
          aria-label="Email body"
          placeholder="Write your email…"
          value={draft.body}
          onChange={(e) => change("body", e.target.value)}
        />
        {draft.attachments.length > 0 && (
          <div className="ac-comm-chips">
            {draft.attachments.map((name) => (
              <button
                type="button"
                key={name}
                onClick={() =>
                  setDraft({ ...draft, attachments: draft.attachments.filter((n) => n !== name) })
                }
              >
                <Paperclip size={14} />
                {name}
                <X size={12} />
              </button>
            ))}
          </div>
        )}
        <footer>
          <button
            className="ac-comm-btn ac-comm-black"
            disabled={!draft.to.trim()}
            type="submit"
            title={draft.to.trim() ? "Send" : "Add a recipient to send"}
          >
            <Send size={14} />
            Send
          </button>
          <ChatPopover
            label="Draft with AI"
            open={menu === "ai"}
            onOpenChange={(open) => setMenu(open ? "ai" : null)}
            trigger={
              <button type="button" className="ac-comm-plain">
                <Sparkles size={15} />
                Draft with AI
              </button>
            }
          >
            <div className="ac-chat-menu-heading">Draft with AI</div>
            {["Meeting follow-up", "Renewal check-in", "Payment reminder"].map((name) => (
              <button
                className="ac-chat-simple-option"
                type="button"
                key={name}
                onClick={() => insert(name)}
              >
                <Sparkles />
                {name}
              </button>
            ))}
          </ChatPopover>
          <ChatPopover
            label="Templates"
            open={menu === "templates"}
            onOpenChange={(open) => setMenu(open ? "templates" : null)}
            trigger={
              <button type="button" className="ac-comm-plain">
                <FileText size={15} />
                Templates
              </button>
            }
          >
            <div className="ac-chat-menu-heading">Templates</div>
            {["Meeting follow-up", "Renewal check-in", "Payment reminder"].map((name) => (
              <button
                className="ac-chat-simple-option"
                type="button"
                key={name}
                onClick={() => insert(name)}
              >
                <Copy />
                {name}
              </button>
            ))}
          </ChatPopover>
          <button
            type="button"
            aria-label="Attach files"
            className="ac-comm-icon"
            onClick={() => file.current?.click()}
          >
            <Paperclip size={15} />
          </button>
          <input
            hidden
            type="file"
            multiple
            ref={file}
            onChange={(e) => {
              const chosen = Array.from(e.target.files ?? []).map((a) => a.name);
              setDraft({ ...draft, attachments: [...new Set([...draft.attachments, ...chosen])] });
            }}
          />
          <button
            type="button"
            aria-label="Discard"
            className="ac-comm-icon ac-comm-right"
            onClick={() => discard(draft.id)}
          >
            <Trash2 size={15} />
          </button>
        </footer>
      </form>
    </CommDialog>
  );
}
