"use client";

import { useState } from "react";
import { MessageWizard } from "./MessageWizard";
import { emptyMail, MailComposer, type MailDraft } from "./MailComposer";
import { applyMailDraft, mailSeed, type MailState } from "./mail-model";
import { useCommStorage, type CommThread } from "./CommunicationShared";
import { NoteEditor } from "./NoteEditor";
import { newNote, saveNote, useNotes } from "./support-model";
import { TaskEditor } from "./TaskEditor";
import { asRecord } from "./task-model";
import type { LocalRecord } from "./catalog-types";
import { ScheduleMeeting } from "./ScheduleMeeting";
import { sampleDay, useMeetings } from "./meeting-data";
import messages from "./communications-messages.json";

export type Activity =
  "Email" | "Message" | "Add Note" | "Note" | "Meeting" | "Task";
export interface ProfileContext {
  id: string;
  company: string;
  person: string;
  email: string;
}
export function useRecordActivity(context: ProfileContext) {
  const [mode, setMode] = useState<Activity | null>(null);
  const [noteId, setNoteId] = useState("");
  const start = (action: Activity) => {
    if (action === "Note" || action === "Add Note") {
      const note = newNote(context.company);
      if (note.company !== context.company)
        saveNote({ ...note, company: context.company });
      setNoteId(note.id);
    }
    setMode(action);
  };
  return { mode, noteId, start, close: () => setMode(null) };
}
export function RecordActivities({
  context,
  activity,
}: {
  context: ProfileContext;
  activity: ReturnType<typeof useRecordActivity>;
}) {
  const { mode, noteId, close } = activity;
  const notes = useNotes();
  const [, setMail] = useCommStorage<MailState>(
    "accordee-local:mailbox:v1",
    mailSeed,
  );
  const [threads, setThreads] = useCommStorage<CommThread[]>(
    "accordee-local:messages:v1",
    messages.rows,
  );
  const [, setTasks] = useCommStorage<LocalRecord[]>(
    "accordee.records:/tasks",
    [],
  );
  const { meetings, add } = useMeetings();
  function mail(draft: MailDraft, sent: boolean) {
    setMail((value) => applyMailDraft(value, draft, sent, context.company));
    close();
  }
  if (!mode) return null;
  let body;
  if (mode === "Email")
    body = (
      <MailComposer
        initial={{ ...emptyMail, to: context.email }}
        addresses={[context.email].filter(Boolean)}
        save={(d) => mail(d, false)}
        send={(d) => mail(d, true)}
        discard={close}
      />
    );
  if (mode === "Message") {
    const sample: CommThread = {
      id: "",
      group: "",
      sender: context.person || context.company,
      time: "",
      subject: "",
      preview: "",
      company: context.company,
      badge: "",
      starred: false,
      unread: false,
      files: false,
      avatar: "avatar-03",
      mesh: "",
      address: context.email,
      links: [],
      letters: [],
    };
    body = (
      <MessageWizard
        threads={
          threads.some((t) => t.company === context.company)
            ? threads
            : [...threads, sample]
        }
        initialCompany={context.company}
        close={close}
        create={(row) => {
          setThreads((list) => [row, ...list]);
          close();
        }}
      />
    );
  }
  if ((mode === "Note" || mode === "Add Note") && notes[noteId])
    body = (
      <NoteEditor
        note={notes[noteId]}
        onChange={(n) => saveNote({ ...n, changed: Date.now() })}
        onClose={close}
      />
    );
  if (mode === "Task")
    body = (
      <TaskEditor
        initialCompany={{ id: context.id, name: context.company }}
        onClose={close}
        save={(task) => {
          setTasks((rows) => [
            asRecord(task),
            ...rows.filter((r) => r.id !== task.id),
          ]);
          close();
        }}
      />
    );
  if (mode === "Meeting")
    body = (
      <ScheduleMeeting
        initial={{ day: sampleDay, start: 600 }}
        initialCompany={context.company}
        meetings={meetings}
        onClose={close}
        onSave={(m) => {
          add({ ...m, href: "/customers/" + context.id });
          close();
        }}
      />
    );
  return (
    <div
      style={{ display: "contents" }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {body}
    </div>
  );
}
