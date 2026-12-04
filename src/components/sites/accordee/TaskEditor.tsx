"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays } from "lucide-react";
import { CommDialog } from "./CommunicationShared";
import companies from "./task-companies.json";
import { avatars, dateFromOffset, describeDue, owners, taskDate, type Task } from "./task-model";

export function TaskEditor({
  task,
  initialCompany,
  onClose,
  save,
}: {
  task?: Task;
  initialCompany?: {id:string;name:string};
  onClose: () => void;
  save: (task: Task) => void;
}) {
  const originalCompany = companies.find(
    (company) =>
      company.name === (task?.company || initialCompany?.name) ||
      (task?.url &&
        (task.url === "/customers/" + company.id ||
          company.records.some(([, url]) => url === task.url))),
  );
  const [title, setTitle] = useState(task?.title || "");
  const [companyId, setCompany] = useState(originalCompany?.id ?? initialCompany?.id ?? "");
  const [link, setLink] = useState(task?.url || "");
  const [date, setDate] = useState(taskDate(task));
  const [owner, setOwner] = useState(task?.owner || owners[0]);
  const [priority, setPriority] = useState(task?.priority || "");
  const options = initialCompany && !companies.some(c=>c.id===initialCompany.id) ? [...companies,{...initialCompany,records:[]}] : companies;
  const company = options.find((item) => item.id === companyId);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !date) return;
    const linked = company?.records.find(([, url]) => url === link);
    save({
      id: task?.id || "local-" + crypto.randomUUID(),
      title: title.trim(),
      done: Boolean(task?.done),
      ...describeDue(date),
      owner,
      avatar: avatars[owner],
      related: linked?.[0] || (task?.url && link === task.url ? task.related : company?.name || ""),
      url: link || (company ? "/customers/" + company.id : ""),
      priority,
      company: company?.name,
    });
  }
  return (
    <CommDialog title={task ? "Edit task" : "New task"} className="ac-task-editor" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="ac-task-fields">
          <label>
            Task
            <input
              aria-label="Task"
              autoFocus
              required
              placeholder="e.g. Send renewal pricing"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Company
            <select
              aria-label="Company"
              value={companyId}
              onChange={(e) => {
                setCompany(e.target.value);
                setLink("");
              }}
            >
              <option value="">Choose a company</option>
              {options.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Linked to
            <select
              aria-label="Linked to"
              disabled={!company}
              value={link}
              onChange={(e) => setLink(e.target.value)}
            >
              <option value="">{company ? "Choose a record" : "Pick a company first"}</option>
              {task?.url && task.url === link && !company?.records.some(([, url]) => url === link) && (
                <option value={link}>{task.related}</option>
              )}
              {company?.records.map(([label, url]) => (
                <option key={url} value={url}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="ac-task-duedate">
            <span>Due</span>
            <div>
              {(["Today", "Tomorrow", "In 3 days", "Next week"] as const).map((label, index) => {
                const value = dateFromOffset([0, 1, 3, 7][index]);
                return (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={value === date}
                    className="ac-comm-btn"
                    onClick={() => setDate(value)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <label>
              <CalendarDays size={15} />
              <input
                aria-label="Due date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
          <label>
            Owner
            <select aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
              {owners.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {task && (
            <label>
              Priority
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">Normal</option>
                <option>High</option>
              </select>
            </label>
          )}
        </div>
        <footer>
          <button type="button" className="ac-comm-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="ac-comm-btn ac-comm-black" disabled={!title.trim() || !date}>
            {task ? "Save changes" : "Add task"}
          </button>
        </footer>
      </form>
    </CommDialog>
  );
}
