"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { CirclePlus, FastForward, Mail, MessageSquare } from "lucide-react";
import { ChatConversation, type ChatLayout } from "./ChatConversation";
import { MessageInput } from "./MessageInput";
import { demoReply, getHistoryConversation, type Conversation } from "./chat-data";
import { assetRoot, type Agent, type ChatRequest } from "./shared";
import "./chat.css";

const shortcuts = [
  ["Message someone", MessageSquare],
  ["Summarise contract", FastForward],
  ["Email customer", Mail],
  ["Add note", CirclePlus],
] as const;

type Panel = { layout: Exclude<ChatLayout, "full">; thread: Conversation };
type Props = {
  agent: Agent;
  request: ChatRequest | null;
  onNewChat: (title: string) => void;
  onConversationChange?: (title: string | null) => void;
};

function savedChats(agentId: string): Conversation[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(`accordee-local:chats:${agentId}`) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(
          (entry) =>
            entry &&
            typeof entry.title === "string" &&
            Array.isArray(entry.turns) &&
            entry.turns.every(
              (turn: { question?: string; reply?: { text?: string; tools?: string[] } }) =>
                typeof turn?.question === "string" &&
                typeof turn?.reply?.text === "string" &&
                Array.isArray(turn.reply.tools),
            ),
        )
      : [];
  } catch {
    return [];
  }
}

function remember(agentId: string, chat: Conversation, previousTitle?: string) {
  try {
    const others = savedChats(agentId).filter(
      (other) => other.title !== chat.title && other.title !== previousTitle,
    );
    localStorage.setItem(
      `accordee-local:chats:${agentId}`,
      JSON.stringify([chat, ...others].slice(0, 45)),
    );
  } catch {
    /* The current conversation stays in memory when local storage is full. */
  }
}

export function ChatComposer({ agent, request, onNewChat, onConversationChange }: Props) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [full, setFull] = useState<Conversation | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const lastRequest = useRef<number | null>(null);
  const captureHost = useCallback((node: HTMLElement | null) => {
    if (node) setHost(node.closest<HTMLElement>("main") ?? node.closest<HTMLElement>(".accordee"));
  }, []);

  function changeFull(thread: Conversation | null) {
    setFull(thread);
    onConversationChange?.(thread?.title ?? null);
  }
  function loadThread(title: string) {
    return (
      savedChats(agent.id).find((thread) => thread.title === title) ?? getHistoryConversation(title)
    );
  }
  function move(thread: Conversation, layout: ChatLayout) {
    if (layout === "full") {
      setPanel(null);
      changeFull(thread);
    } else {
      if (full?.title === thread.title) changeFull(null);
      setPanel({ layout, thread });
    }
  }
  function updateCurrent(thread: Conversation, placement: "panel" | "full") {
    if (placement === "panel") setPanel((previous) => (previous ? { ...previous, thread } : previous));
    else changeFull(thread);
  }
  function send(text: string, placement: "panel" | "full") {
    const previous = (placement === "panel" ? panel?.thread : full) ?? { title: "New chat", turns: [] };
    const title =
      previous.turns.length || previous.title !== "New chat"
        ? previous.title
        : text.split("\n")[0].slice(0, 90);
    const thread: Conversation = {
      ...previous,
      title,
      turns: [
        ...previous.turns,
        { question: text, reply: demoReply(text, previous.turns.at(-1), title) },
      ],
    };
    updateCurrent(thread, placement);
    remember(agent.id, thread);
    if (!previous.turns.length) onNewChat(title);
  }
  function favorite(thread: Conversation, placement: "panel" | "full") {
    const changed = { ...thread, favorite: !thread.favorite };
    updateCurrent(changed, placement);
    if (thread.turns.length) remember(agent.id, changed);
  }
  const handleRequest = useEffectEvent(({ kind, title }: { kind: string; title?: string }) => {
    if (kind === "new") {
      setPanel(null);
      changeFull(null);
      setResetKey((key) => key + 1);
    } else if (kind === "history" && title) {
      setPanel({ layout: title.startsWith("Ask about ") ? "popup" : "side", thread: loadThread(title) });
    } else if (kind === "ask" && title?.trim()) {
      setPanel(null);
      send(title.trim(), "full");
    } else if (kind === "quick") {
      const layout = title?.toLowerCase();
      move(
        { title: "New chat", turns: [] },
        layout?.includes("side") ? "side" : layout?.includes("full") ? "full" : "popup",
      );
    } else if (full) {
      if (kind === "favorite") favorite(full, "full");
      if (kind === "rename" && title?.trim()) {
        const changed = { ...full, title: title.trim() };
        changeFull(changed);
        remember(agent.id, changed, full.title);
      }
      if (kind === "layout" && title) {
        const label = title.toLowerCase();
        move(
          full,
          label.includes("side")
            ? "side"
            : label.includes("min")
              ? "minimized"
              : label.includes("full")
                ? "full"
                : "popup",
        );
      }
    }
  });
  useEffect(() => {
    if (!request || request.key === lastRequest.current) return;
    lastRequest.current = request.key;
    handleRequest(request);
  }, [request]);

  const openSharedChat = useEffectEvent((title: string) =>
    setPanel({ layout: "side", thread: loadThread(title) }),
  );
  useEffect(() => {
    const title = new URLSearchParams(window.location.search).get("chat");
    if (!title) return;
    const frame = window.requestAnimationFrame(() => openSharedChat(title));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!panel) return;
    const keydown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector(".ac-chat-menu[data-open]")
      )
        setPanel(null);
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [panel]);

  return (
    <>
      {full ? (
        <div ref={captureHost} className="ac-full-chat-slot">
          <ChatConversation
            agent={agent}
            thread={full}
            layout="full"
            onLayout={(layout) => move(full, layout)}
            onClose={() => changeFull(null)}
            onSend={(text) => send(text, "full")}
            onFavorite={() => favorite(full, "full")}
          />
        </div>
      ) : (
        <div ref={captureHost} className="ac-rune-hero">
          <div className="ac-rune-greeting">
            <span className="ac-rune-logo">
              <Image src={`${assetRoot}/rune.png`} alt="" unoptimized width={44} height={44} />
            </span>
            <h1>Good morning, Jane</h1>
            <p>I’m {agent.name}, where should we start today?</p>
          </div>
          <div className="ac-rune-compose">
            <MessageInput key={`${agent.id}-${resetKey}`} hero onSend={(text) => send(text, "full")} />
            <div className="ac-chat-shortcuts">
              {shortcuts.map(([name, Icon]) => (
                <button key={name} type="button" onClick={() => send(name, "full")}>
                  <Icon size={16} />
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {panel &&
        host &&
        createPortal(
          <ChatConversation
            key={panel.thread.turns.length ? "conversation" : "empty"}
            agent={agent}
            thread={panel.thread}
            layout={panel.layout}
            onLayout={(layout) => move(panel.thread, layout)}
            onClose={() => setPanel(null)}
            onSend={(text) => send(text, "panel")}
            onFavorite={() => favorite(panel.thread, "panel")}
          />,
          host,
        )}
    </>
  );
}
