import emailData from "./communications-emails.json";
import { localTime, type CommThread } from "./CommunicationShared";
import type { MailDraft } from "./MailComposer";

export type Folder = "Inbox" | "Starred" | "Sent" | "Drafts" | "Archive";
export type MailState = {
  rows: CommThread[];
  folders: Record<Folder, string[]>;
};
export const mailSeed: MailState = {
  ...emailData,
  rows: emailData.rows.map((row) =>
    row.id === emailData.folders.Inbox[0] ? { ...row, unread: true } : row,
  ),
};

export function applyMailDraft(
  current: MailState,
  draft: MailDraft,
  sent: boolean,
  company = "",
): MailState {
  if (
    !draft.id &&
    ![draft.to, draft.subject, draft.body, ...draft.attachments].some(Boolean)
  )
    return current;
  const id = draft.id || `EM-L-${crypto.randomUUID()}`,
    time = localTime();
  const record: CommThread = {
    id,
    group: "Today",
    sender: sent ? "You" : `Draft to ${draft.to || "recipient"}`,
    time,
    subject: draft.subject || "(no subject)",
    preview: draft.body,
    company,
    badge: "",
    starred: false,
    unread: false,
    files: draft.attachments.length > 0,
    avatar: "avatar-03",
    mesh: "",
    links: [],
    people: `You, ${draft.to}`,
    letters: [
      {
        sender: "You",
        addr: "jane@locally.inc",
        to: `To ${draft.to}`,
        date: time,
        avatar: "avatar-03",
        body: draft.body,
        files: draft.attachments,
      },
    ],
  };
  return {
    rows: [record, ...current.rows.filter((row) => row.id !== id)],
    folders: {
      ...current.folders,
      Drafts: [
        ...(sent ? [] : [id]),
        ...current.folders.Drafts.filter((row) => row !== id),
      ],
      Sent: [
        ...(sent ? [id] : []),
        ...current.folders.Sent.filter((row) => row !== id),
      ],
    },
  };
}
