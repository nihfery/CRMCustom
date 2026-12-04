"use client";

import { useState } from "react";
import { Check, ChevronLeft } from "lucide-react";
import { CommAvatar, CommDialog, localTime, type CommThread } from "./CommunicationShared";

const topics = [
  "Check-in",
  "Renewal",
  "Billing",
  "Onboarding",
  "Support",
  "Contract change",
  "Feedback",
  "Other",
];

export function MessageWizard({
  threads,
  initialCompany,
  close,
  create,
}: {
  threads: CommThread[];
  initialCompany?: string;
  close: () => void;
  create: (row: CommThread) => void;
}) {
  const options = [...new Map(threads.map((thread) => [thread.company, thread])).values()].filter(
    (thread) => thread.company,
  );
  const [index, setIndex] = useState(1);
  const [customer, setCustomer] = useState(initialCompany || "");
  const [names, setNames] = useState<string[]>([]);
  const [topic, setTopic] = useState("");
  const [record, setRecord] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const template = options.find((row) => row.company === customer);
  function finish() {
    if (!template || !message.trim()) return;
    const time = localTime(),
      title = subject.trim() || topic || "New conversation";
    create({
      ...template,
      id: `TH-L-${crypto.randomUUID()}`,
      group: "Today",
      subject: title,
      time,
      unread: false,
      preview: `You: ${message.trim()}`,
      people: `${title}. Replies here go to ${template.sender.split(" ")[0]} by email, and stay on the customer's timeline.`,
      letters: [
        { sender: "Jane Moore", avatar: "avatar-03", date: time, body: message.trim(), group: "Today" },
      ],
    });
  }
  return (
    <CommDialog title="New Message" onClose={close}>
      <div className="ac-comm-dialog-content ac-msg-wizard">
        <div className="ac-wizard-progress">
          <button
            className="ac-comm-icon"
            aria-label="Back"
            onClick={() => (index === 1 ? close() : setIndex(index - 1))}
          >
            <ChevronLeft size={16} />
          </button>
          {index}/3
        </div>
        <div>
          <h2>
            {index === 1
              ? "Start a conversation"
              : index === 2
                ? "What's it about?"
                : "Write your message"}
          </h2>
          <p>
            {index === 1
              ? "Pick the customer, then who should be in it."
              : index === 2
                ? "A topic and a record keep it easy to find later."
                : `Your first message to ${template?.sender ?? customer}.`}
          </p>
        </div>
        {index === 1 && (
          <>
            <label>
              Customer
              <select
                aria-label="Choose a customer"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              >
                <option value="">Choose a customer</option>
                {options.map((row) => (
                  <option key={row.company}>{row.company}</option>
                ))}
              </select>
            </label>
            <div>
              Add teammates (optional)
              <div className="ac-comm-chips">
                {["Veronica Han", "John Harry", "Lily Sinh Katty", "James Karen Baker"].map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={names.includes(name)}
                    onClick={() =>
                      setNames(names.includes(name) ? names.filter((n) => n !== name) : [...names, name])
                    }
                  >
                    <CommAvatar
                      size={16}
                      value={threads.find((t) => t.sender === name)?.avatar || "avatar-03"}
                    />
                    {name}
                    {names.includes(name) && <Check size={13} />}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {index === 2 && (
          <>
            <div>
              Topic
              <div className="ac-comm-chips">
                {topics.map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={topic === value}
                    onClick={() => setTopic(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div>
              Related record (optional)
              <div className="ac-comm-chips">
                {template?.links
                  .filter((a) => /^\/(?:contracts|invoices)\//.test(a.url))
                  .map((a) => (
                    <button
                      type="button"
                      key={a.url}
                      aria-pressed={record === a.url}
                      onClick={() => setRecord(record === a.url ? "" : a.url)}
                    >
                      {a.text}
                      {record === a.url && <Check size={13} />}
                    </button>
                  ))}
              </div>
            </div>
            <label>
              Subject
              <input
                placeholder="What is this about?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
          </>
        )}
        {index === 3 && (
          <>
            <p>
              {customer} · {subject || topic || "New conversation"}
              {names.length ? ` · ${names.join(", ")}` : ""}
            </p>
            <label>
              Message
              <textarea
                rows={5}
                placeholder={`Write to ${template?.sender.split(" ")[0] ?? "customer"}…`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          </>
        )}
        <footer>
          {index === 2 && (
            <button type="button" className="ac-comm-plain" onClick={() => setIndex(3)}>
              Skip for now
            </button>
          )}
          <button
            className="ac-comm-btn ac-comm-black"
            disabled={!customer || (index === 3 && !message.trim())}
            onClick={() => (index === 3 ? finish() : setIndex(index + 1))}
          >
            {index === 3 ? "Send message" : "Continue"}
          </button>
        </footer>
      </div>
    </CommDialog>
  );
}
