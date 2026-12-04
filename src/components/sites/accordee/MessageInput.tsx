"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AtSign,
  AudioLines,
  Building2,
  CalendarDays,
  Check,
  CircleDollarSign,
  Clock,
  FileText,
  Link2,
  Mail,
  Mic,
  NotebookPen,
  Paperclip,
  Plus,
  Search,
  Send,
  SquareChartGantt,
  SquareCode,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { AgentMark, assetRoot, defaultAgents } from "./shared";
import { ChatPopover } from "./ChatPopover";
import {
  agentRoles,
  chatPeople,
  chatSkills,
  contracts,
  customers,
  demoModels,
  followupExamples,
  homeExamples,
  starterPrompts,
} from "./chat-data";

type Menu = "add" | "records" | "mention" | "skills" | "models" | null;
type Choice = { name: string; detail: string; group: string; icon: ReactNode };
const exampleIcons = [CircleDollarSign, Clock, CalendarDays, Mail, NotebookPen];
const skillIcons = [
  FileText,
  SquareChartGantt,
  Mail,
  CircleDollarSign,
  CalendarDays,
  SquareChartGantt,
  Building2,
];
const skillPrompts = [
  "Summarise the key terms, renewal dates and risks in our active contracts.",
  "Build a sales report for this quarter: revenue, new deals and pipeline by stage.",
  "Draft a follow-up email to a customer in my tone.",
  "Which accounts show signs of churn, and what should I do next?",
  "Prep my next meeting with an agenda and talking points.",
  "Forecast recurring revenue for the next two quarters.",
  "Enrich the company profile with size, funding and founders.",
];

type Dictation = {
  processLocally?: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function ModelAvatar({ index }: { index: number }) {
  return (
    <Image
      unoptimized
      className="ac-chat-model-avatar"
      src={`${assetRoot}/chat/g${index + 1}.jpg`}
      width={16}
      height={16}
      alt=""
    />
  );
}

function Choices({
  title,
  placeholder,
  options,
  onPick,
}: {
  title: string;
  placeholder: string;
  options: Choice[];
  onPick: (item: Choice) => void;
}) {
  const [filter, setFilter] = useState("");
  const filtered = options.filter((item) =>
    `${item.name} ${item.detail}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <>
      <label className="ac-chat-find">
        <Search size={15} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {[...new Set(filtered.map((option) => option.group))].map((group) => (
        <div key={group} className="ac-chat-option-group">
          <div className="ac-chat-menu-heading">{group}</div>
          {filtered
            .filter((item) => item.group === group)
            .map((item) => (
              <button
                type="button"
                key={item.name + item.detail}
                role="menuitem"
                className="ac-chat-option"
                onClick={() => onPick(item)}
              >
                {item.icon}
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.detail}</small>
                </span>
              </button>
            ))}
        </div>
      ))}
      {!filtered.length && <p className="ac-chat-no-matches">No matching {title}.</p>}
    </>
  );
}

export function MessageInput({
  hero = false,
  initial = false,
  onSend,
}: {
  hero?: boolean;
  initial?: boolean;
  onSend: (message: string) => void;
}) {
  const [message, setMessage] = useState("");
  const [filterMenu, setFilterMenu] = useState<Menu>(null);
  const [selectedModels, setSelectedModels] = useState<number[]>([0, 1, 2]);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [dictating, setDictating] = useState(false);
  const [dictationError, setDictationError] = useState("");
  const [focused, setFocused] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const uploader = useRef<HTMLInputElement>(null);
  const recognizer = useRef<Dictation | null>(null);
  const examples = initial || hero ? homeExamples : followupExamples;
  const example = examples[exampleIndex % examples.length];
  const ready = Boolean(message.trim() || attachments.length);

  useEffect(() => {
    if (message || filterMenu || focused || dictating) return;
    const interval = window.setInterval(() => setExampleIndex((index) => index + 1), 6500);
    return () => window.clearInterval(interval);
  }, [message, filterMenu, focused, dictating]);

  useEffect(
    () => () => {
      recognizer.current?.stop();
    },
    [],
  );

  function fill(value: string) {
    setMessage(value);
    setFilterMenu(null);
    requestAnimationFrame(() => textarea.current?.focus());
  }

  function attach(names: string[]) {
    setAttachments((current) => [...new Set([...current, ...names])]);
    setFilterMenu(null);
    requestAnimationFrame(() => textarea.current?.focus());
  }

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (!ready) {
      textarea.current?.focus();
      return;
    }
    const text = [message.trim(), ...attachments.map((item) => `📎 ${item}`)].filter(Boolean).join("\n");
    setFilterMenu(null);
    setMessage("");
    setAttachments([]);
    recognizer.current?.stop();
    onSend(text);
  }

  function dictate() {
    if (dictating) {
      recognizer.current?.stop();
      return;
    }
    setDictationError("");
    const speech = window as Window & {
      SpeechRecognition?: new () => Dictation;
      webkitSpeechRecognition?: new () => Dictation;
    };
    const Recognition = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
    const engine = Recognition ? new Recognition() : undefined;
    if (!engine || !("processLocally" in engine)) {
      setDictationError("Voice dictation is unavailable in this browser.");
      return;
    }
    engine.processLocally = true;
    engine.lang = "en-US";
    engine.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript)
        .filter(Boolean)
        .join(" ");
      if (transcript) setMessage((text) => `${text} ${transcript}`.trim());
    };
    engine.onend = () => {
      recognizer.current = null;
      setDictating(false);
    };
    engine.onerror = () => {
      setDictationError("On-device dictation is unavailable.");
      setDictating(false);
    };
    recognizer.current = engine;
    try {
      engine.start();
      setDictating(true);
    } catch {
      setDictationError("On-device dictation is unavailable.");
    }
  }

  function changeMenu(menu: Menu, open: boolean) {
    setFilterMenu((current) =>
      open ? menu : current === menu || (menu === "add" && current === "records") ? null : current,
    );
  }
  const people: Choice[] = [
    ...defaultAgents.map((item, index) => ({
      name: item.name,
      detail: agentRoles[index],
      group: "Agents",
      icon: <AgentMark agent={item} />,
    })),
    ...chatPeople.map(([name, detail]) => ({
      name,
      detail,
      group: "People in Locally inc.",
      icon: <UserRound size={16} />,
    })),
  ];
  const recordChoices: Choice[] = [
    ...customers.map(([name, detail]) => ({
      name,
      detail,
      group: "Customers",
      icon: <Building2 size={16} />,
    })),
    ...contracts.map(([name, detail]) => ({
      name,
      detail,
      group: "Contracts",
      icon: <FileText size={16} />,
    })),
  ];
  const skills: Choice[] = chatSkills.map(([name, detail], i) => {
    const Icon = skillIcons[i];
    return { name, detail, group: "Skills", icon: <Icon size={16} /> };
  });

  return (
    <form
      className={`ac-message-input ${hero ? "ac-message-hero" : "ac-message-followup"}`}
      data-chat-composer
      onSubmit={send}
    >
      <input
        type="file"
        multiple
        hidden
        ref={uploader}
        onChange={(event) => {
          attach(Array.from(event.target.files ?? []).map((file) => file.name));
          event.target.value = "";
        }}
      />
      {attachments.length > 0 && (
        <div className="ac-attachments">
          {attachments.map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => setAttachments(attachments.filter((a) => a !== item))}
              title={`Remove ${item}`}
            >
              <Paperclip size={12} />
              {item}
              <X size={12} />
            </button>
          ))}
        </div>
      )}
      <div className="ac-chat-entry">
        {!message && (
          <span aria-hidden="true" className="ac-chat-example" key={example}>
            Example: {example}
            {hero && <kbd>Tab</kbd>}
          </span>
        )}
        <textarea
          ref={textarea}
          rows={2}
          aria-label="Message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Tab" && !message && !event.shiftKey) {
              event.preventDefault();
              fill(example);
            }
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
        />
      </div>
      <div className="ac-message-toolbar">
        <div className="ac-message-tools">
          <ChatPopover
            label="Add to message"
            open={filterMenu === "add" || filterMenu === "records"}
            onOpenChange={(open) => changeMenu("add", open)}
            trigger={
              <button type="button" title="Add" aria-label="Add" className="ac-message-icon">
                <Plus />
              </button>
            }
          >
            {filterMenu === "records" ? (
              <Choices
                title="records"
                placeholder="Search customers or contracts..."
                options={recordChoices}
                onPick={(item) => attach([item.name])}
              />
            ) : (
              <>
                <div className="ac-chat-menu-heading">Add to message</div>
                <button
                  role="menuitem"
                  type="button"
                  className="ac-chat-simple-option"
                  onClick={() => {
                    setFilterMenu(null);
                    uploader.current?.click();
                  }}
                >
                  <Upload />
                  Upload a file<small>PDF, CSV, image</small>
                </button>
                <button
                  role="menuitem"
                  type="button"
                  className="ac-chat-simple-option"
                  onClick={() => setFilterMenu("records")}
                >
                  <Link2 />
                  Attach a customer or contract
                </button>
                <button
                  role="menuitem"
                  type="button"
                  className="ac-chat-simple-option"
                  onClick={() => setFilterMenu("mention")}
                >
                  <AtSign />
                  Mention a teammate
                </button>
                <div className="ac-chat-menu-heading ac-chat-divided">Ask the agent to</div>
                {starterPrompts.map(([name, prompt], index) => {
                  const Icon = exampleIcons[index];
                  return (
                    <button
                      role="menuitem"
                      type="button"
                      key={name}
                      className="ac-chat-simple-option"
                      onClick={() => fill(prompt)}
                    >
                      <Icon />
                      {name}
                    </button>
                  );
                })}
              </>
            )}
          </ChatPopover>
          <ChatPopover
            label="Mention someone"
            className="ac-chat-menu-people"
            open={filterMenu === "mention"}
            onOpenChange={(open) => changeMenu("mention", open)}
            trigger={
              <button
                type="button"
                title="Mention"
                aria-label="Mention someone"
                className="ac-message-icon"
              >
                <AtSign />
              </button>
            }
          >
            <Choices
              title="people"
              placeholder="Search agents or people..."
              options={people}
              onPick={(item) => fill(`${message.trimEnd()}${message.trim() ? " " : ""}@${item.name} `)}
            />
          </ChatPopover>
          <span className="ac-message-divider" />
          <ChatPopover
            label="Skills"
            open={filterMenu === "skills"}
            onOpenChange={(open) => changeMenu("skills", open)}
            trigger={
              <button
                type="button"
                title="Browse skills"
                aria-label="Skills"
                className="ac-message-skill"
              >
                <SquareCode />
                <span>Skills</span>
              </button>
            }
          >
            <Choices
              title="skills"
              placeholder="Search skills..."
              options={skills}
              onPick={(item) => fill(skillPrompts[chatSkills.findIndex(([name]) => name === item.name)])}
            />
          </ChatPopover>
          <ChatPopover
            label="Model Fusion"
            className="ac-chat-model-menu"
            open={filterMenu === "models"}
            onOpenChange={(open) => changeMenu("models", open)}
            trigger={
              <button type="button" aria-label="Model Fusion" className="ac-message-model">
                <span className="ac-chat-model-stack">
                  {selectedModels.map((index) => (
                    <ModelAvatar index={index} key={index} />
                  ))}
                </span>
                <span>
                  {selectedModels.length === 1 ? demoModels[selectedModels[0]][0] : "Model Fusion"}
                </span>
              </button>
            }
          >
            <div className="ac-chat-model-blurb">
              <strong>Model Fusion</strong>
              <small>Pick one or more models. Their answers are fused into one reply.</small>
            </div>
            <div className="ac-chat-models-list">
              {demoModels.map(([name, detail], index) => {
                const selected = selectedModels.includes(index);
                return (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    key={name}
                    className="ac-chat-option"
                    onClick={() =>
                      setSelectedModels((models) =>
                        selected
                          ? models.length === 1
                            ? models
                            : models.filter((id) => id !== index)
                          : [...models, index].sort((a, b) => a - b),
                      )
                    }
                  >
                    <span className="ac-chat-check" data-checked={selected}>
                      {selected && <Check size={11} />}
                    </span>
                    <ModelAvatar index={index} />
                    <span>
                      <strong>{name}</strong>
                      <small>{detail}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="ac-chat-model-footer">
              {selectedModels.length} {selectedModels.length === 1 ? "model" : "models"} selected{" "}
              <button type="button" onClick={() => setSelectedModels([0, 1, 2])}>
                Reset
              </button>
            </div>
          </ChatPopover>
        </div>
        <div className="ac-message-actions">
          <button
            type="button"
            aria-label={dictating ? "Stop dictating" : "Dictate"}
            title="Dictate"
            aria-pressed={dictating}
            className="ac-message-icon ac-message-mic"
            onClick={dictate}
          >
            {dictating ? <AudioLines /> : <Mic />}
          </button>
          <button
            type="submit"
            title="Send"
            aria-label="Send message"
            className="ac-message-send"
            disabled={!hero && !ready}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
      {dictationError && (
        <div className="ac-dictation-notice" role="status">
          {dictationError}
          <button type="button" aria-label="Dismiss" onClick={() => setDictationError("")}>
            <X size={13} />
          </button>
        </div>
      )}
    </form>
  );
}
