"use client";

import { EmailWorkspace } from "./EmailWorkspace";
import { MessagesWorkspace } from "./MessagesWorkspace";
import "./communications.css";
import "./messages.css";

export function Communications({ page }: { page: "emails" | "messages" }) {
  return page === "emails" ? <EmailWorkspace /> : <MessagesWorkspace />;
}
