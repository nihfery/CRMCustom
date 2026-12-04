"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  File,
  HardDrive,
  LayoutGrid,
  List,
  MoreHorizontal,
  Settings2,
  Shapes,
  Table2,
  Upload,
  UserRound,
} from "lucide-react";
import type { CollectionRows, LocalRecord, WorkspaceView } from "./catalog-types";
import { downloadCsv } from "./catalog-types";
import { ChatPopover } from "./ChatPopover";
import { CommAvatar, CommDialog, SearchBox, useCommStorage } from "./CommunicationShared";
import { DocumentIcon, DocumentPreview, DocumentUpload } from "./DocumentDialogs";
import {
  cardGroup,
  categoryOf,
  deleteStoredFile,
  documentCategories,
  downloadDocument,
  fromDocumentRecord,
  libraryEntries,
  type DocumentEntry,
} from "./DocumentModel";
import companies from "./task-companies.json";
import "./communications.css";
import "./document-library.css";

const columns = [
  ["title", "Document", 280, File],
  ["company", "Company", 220, Building2],
  ["format", "Type", 110, Shapes],
  ["description", "Description", 360, AlignLeft],
  ["uploader", "Uploaded by", 190, UserRound],
  ["uploaded", "Uploaded", 170, CalendarDays],
  ["size", "Size", 110, HardDrive],
] as const;
type Column = (typeof columns)[number][0];
type Prefs = { layout: "Table" | "Cards"; hidden: Column[]; height: string; width: string };
const defaults: Prefs = { layout: "Table", hidden: [], height: "Default", width: "Default" };
const calculations = ["None", "Count", "Count unique", "Count empty", "Count filled"];

function displayCell(doc: DocumentEntry, key: Column) {
  if (key === "title")
    return (
      <span className="ac-doc-cell">
        <DocumentIcon format={doc.format} />
        <b>{doc.title}</b>
      </span>
    );
  if (key === "company" || key === "uploader")
    return (
      <span className="ac-doc-cell">
        <CommAvatar
          value={key === "company" ? doc.mesh : doc.avatar}
          size={key === "company" ? 16 : 20}
        />
        <span>{doc[key]}</span>
      </span>
    );
  return <span>{doc[key]}</span>;
}
function sortValue(doc: DocumentEntry, key: Column) {
  if (key === "size")
    return (
      parseFloat(doc.size) * (doc.size.endsWith("MB") ? 1024 ** 2 : doc.size.endsWith("KB") ? 1024 : 1)
    );
  if (key === "uploaded")
    return doc.uploaded === "Today"
      ? Infinity
      : doc.uploaded === "Yesterday"
        ? Date.UTC(2026, 9, 26)
        : Date.parse(doc.uploaded);
  return doc[key];
}
function calculate(name: string, values: string[]) {
  if (name === "Count unique") return new Set(values).size;
  if (name === "Count empty") return values.filter((v) => !v).length;
  if (name === "Count filled") return values.filter(Boolean).length;
  return values.length;
}
export function DocumentLibrary({ original, rows }: { original: WorkspaceView; rows: CollectionRows }) {
  const seed = useMemo(() => libraryEntries(rows), [rows]);
  const [uploads, saveUploads] = useCommStorage<LocalRecord[]>("accordee.records:/documents", []);
  const [deleted, saveDeleted] = useCommStorage<string[]>("accordee-local:deleted-documents", []);
  const [prefs, changePrefs] = useCommStorage<Prefs>("accordee-local:document-view", defaults);
  const [formula, setFormula] = useCommStorage<Record<string, string>>(
    "accordee-local:document-calc",
    {},
  );
  const [tab, setTab] = useState("All documents");
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [sort, setSort] = useState<{ key: Column; ascending: boolean } | null>(null);
  const [open, setOpen] = useState("");
  const [remove, setRemove] = useState<DocumentEntry | null>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [settings, setSettings] = useState(false);
  const [menu, setMenu] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const deep = useRef("");
  const entries = useMemo(
    () => [...uploads.map(fromDocumentRecord), ...seed].filter((doc) => !deleted.includes(doc.id)),
    [uploads, seed, deleted],
  );
  const selected = entries.find((entry) => entry.id === open);
  const filteredCompany = entries.filter((doc) => !company || doc.company === company);
  const counts = Object.fromEntries(
    documentCategories.map((name) => [
      name,
      filteredCompany.filter((doc) => name === "All documents" || categoryOf(doc.format) === name)
        .length,
    ]),
  );
  const shown = filteredCompany.filter(
    (doc) =>
      (tab === "All documents" || categoryOf(doc.format) === tab) &&
      [doc.title, doc.filename, doc.company, doc.description, doc.uploader]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (sort)
    shown.sort((a, b) => {
      const x = sortValue(a, sort.key),
        y = sortValue(b, sort.key);
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true })) * (sort.ascending ? 1 : -1)
      );
    });
  const activeColumns = columns.filter(([key]) => !prefs.hidden.includes(key));
  const multiplier = prefs.width === "Narrow" ? 0.8 : prefs.width === "Wide" ? 1.25 : 1;
  const tableWidth = 44 + activeColumns.reduce((n, [, , w]) => n + w * multiplier, 0);
  const groupNames = [...new Set(shown.map((doc) => cardGroup(doc.uploaded)))];
  useEffect(() => {
    function openUrl() {
      const params = new URLSearchParams(location.search);
      const name = params.get("doc") || "";
      const id = params.get("id") || params.get("record");
      const found = entries.find((row) =>
        id ? row.id === id : name && row.filename.toLowerCase() === name.toLowerCase(),
      );
      const key = id || name;
      if (found && deep.current !== key) {
        deep.current = key;
        setOpen(found.id);
      }
    }
    const frame = requestAnimationFrame(openUrl);
    window.addEventListener("popstate", openUrl);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", openUrl);
    };
  }, [entries]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 2300);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function hide() {
    setOpen("");
    if (deep.current) {
      deep.current = "";
      history.replaceState(null, "", location.pathname);
    }
  }
  function copy(entry: DocumentEntry) {
    const url = new URL("/documents", location.origin);
    url.search = "doc=" + encodeURIComponent(entry.filename);
    if (entries.find((row) => row.filename === entry.filename)?.id !== entry.id)
      url.search += "&id=" + encodeURIComponent(entry.id);
    void navigator.clipboard
      ?.writeText(url.href)
      .then(() => setNotice("Link copied"))
      .catch(() => setNotice(url.href));
    setMenu("");
  }
  function confirmDelete() {
    if (!remove) return;
    const id = remove.id;
    if (id.startsWith("local-")) {
      saveUploads((items) => items.filter((row) => row.id !== id));
      void deleteStoredFile(id).catch(() => {});
    } else saveDeleted((old) => [...old, id]);
    if (id === open) hide();
    setRemove(null);
    setNotice("Document deleted");
  }
  function layout(value: Prefs["layout"]) {
    changePrefs((state) => ({ ...state, layout: value }));
  }
  const colGroup = (
    <colgroup>
      <col style={{ width: 44 }} />
      {activeColumns.map(([key, , width]) => (
        <col key={key} style={{ width: width * multiplier }} />
      ))}
    </colgroup>
  );
  return (
    <section
      aria-label={original.title || "Documents"}
      className="ac-document-library"
      onDragEnter={(e) => {
        if (!files && e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          dragDepth.current++;
          setDragging(true);
        }
      }}
      onDragLeave={() => {
        if (--dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragging(false);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!files && e.dataTransfer.files.length) {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          setFiles(Array.from(e.dataTransfer.files).filter((file) => file.size <= 50 * 1024 * 1024));
        }
      }}
    >
      <div className="ac-doc-toolbar">
        <div className="ac-doc-tabs" role="tablist" aria-label="Document type">
          {documentCategories.map((name) => (
            <button
              key={name}
              className="ac-comm-tab"
              role="tab"
              aria-selected={name === tab}
              onClick={() => setTab(name)}
            >
              {name}
              <small>{counts[name]}</small>
            </button>
          ))}
        </div>
        <div className="ac-doc-tools">
          <SearchBox
            label="Search documents"
            placeholder="Search documents"
            value={search}
            onChange={setSearch}
          />
          <div role="tablist" aria-label="View layout" className="ac-doc-layout">
            {(
              [
                ["Table", Table2],
                ["Cards", LayoutGrid],
              ] as const
            ).map(([name, Icon]) => (
              <button
                key={name}
                role="tab"
                aria-selected={prefs.layout === name}
                aria-label={name}
                title={name}
                onClick={() => layout(name)}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
          <button
            className="ac-comm-plain ac-doc-edit"
            aria-label="Edit view"
            onClick={() => setSettings(true)}
          >
            <Settings2 size={16} />
            <span>Edit View</span>
          </button>
          <select
            aria-label="Company"
            className="ac-doc-company"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
          >
            <option value="">All companies</option>
            {companies.map((item) => (
              <option key={item.id}>{item.name}</option>
            ))}
          </select>
          <button className="ac-comm-btn ac-comm-black" onClick={() => setFiles([])}>
            <Upload size={15} />
            Upload
          </button>
        </div>
      </div>
      {prefs.layout === "Table" ? (
        <div className="crm-scroll ac-doc-table-scroll">
          <div className="ac-doc-tables" data-height={prefs.height} style={{ minWidth: tableWidth }}>
            <table aria-label="Documents" className="crm-table w-full">
              {colGroup}
              <thead>
                <tr>
                  <th className="stick ac-doc-idcol" aria-label="Row number" />
                  {activeColumns.map(([key, label, , Icon]) => (
                    <th
                      scope="col"
                      key={key}
                      className={key === "title" ? "stick stick-edge ac-doc-namecol" : ""}
                      aria-sort={
                        sort?.key === key ? (sort.ascending ? "ascending" : "descending") : "none"
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSort((state) => ({
                            key,
                            ascending: state?.key !== key || !state.ascending,
                          }))
                        }
                      >
                        <Icon size={16} />
                        {label}
                        {sort?.key === key && (sort.ascending ? " ↑" : " ↓")}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((doc, i) => (
                  <tr
                    key={doc.id}
                    tabIndex={0}
                    data-record-id={doc.id}
                    onClick={() => setOpen(doc.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setOpen(doc.id);
                      }
                    }}
                  >
                    <td className="stick ac-doc-idcol">{i + 1}</td>
                    {activeColumns.map(([key]) => (
                      <td
                        key={key}
                        data-col={key}
                        className={key === "title" ? "stick stick-edge ac-doc-namecol" : ""}
                      >
                        {displayCell(doc, key)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p className="ac-doc-no-results">No documents found</p>}
            <table aria-label="Documents totals" className="crm-table ac-doc-calc">
              {colGroup}
              <tfoot>
                <tr>
                  <td className="stick ac-doc-idcol" />
                  {activeColumns.map(([key]) => (
                    <td key={key} className={key === "title" ? "stick stick-edge ac-doc-namecol" : ""}>
                      <ChatPopover
                        label="Calculate"
                        open={menu === key}
                        onOpenChange={(value) => setMenu(value ? key : "")}
                        trigger={
                          <button className="ac-doc-calc-button">
                            <ChevronDown size={13} />
                            {formula[key] && formula[key] !== "None"
                              ? formula[key] +
                                " " +
                                calculate(
                                  formula[key],
                                  shown.map((d) => d[key]),
                                )
                              : "Calculate"}
                          </button>
                        }
                      >
                        {calculations.map((name) => (
                          <button
                            key={name}
                            className="ac-chat-simple-option"
                            onClick={() => {
                              setFormula((values) => ({ ...values, [key]: name }));
                              setMenu("");
                            }}
                          >
                            {name}
                          </button>
                        ))}
                      </ChatPopover>
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="ac-doc-cards-scroll">
          {groupNames.map((name) => (
            <section key={name}>
              <h3>
                {name}
                <small>{shown.filter((doc) => cardGroup(doc.uploaded) === name).length}</small>
              </h3>
              <div>
                {shown
                  .filter((doc) => cardGroup(doc.uploaded) === name)
                  .map((doc) => (
                    <div
                      className="ac-document-card"
                      key={doc.id}
                      onClick={() => setOpen(doc.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          setOpen(doc.id);
                        }
                      }}
                    >
                      <header>
                        <Link
                          prefetch={false}
                          href={
                            "/customers/" +
                            (companies.find((item) => item.name === doc.company)?.id || "0")
                          }
                          onClick={(e) => e.stopPropagation()}
                        >
                          <CommAvatar value={doc.mesh} size={16} />
                          {doc.company}
                        </Link>
                        <span>
                          <DocumentIcon format={doc.format} size={14} />
                          {doc.format}
                        </span>
                        <div onClick={(e) => e.stopPropagation()}>
                          <ChatPopover
                            label="Document actions"
                            open={menu === doc.id}
                            onOpenChange={(value) => setMenu(value ? doc.id : "")}
                            trigger={
                              <button aria-label={"More for " + doc.filename} className="ac-comm-icon">
                                <MoreHorizontal size={16} />
                              </button>
                            }
                          >
                            <button
                              className="ac-chat-simple-option"
                              onClick={() => {
                                setOpen(doc.id);
                                setMenu("");
                              }}
                            >
                              Open
                            </button>
                            <button className="ac-chat-simple-option" onClick={() => copy(doc)}>
                              Copy link
                            </button>
                            <button
                              className="ac-chat-simple-option"
                              onClick={() => {
                                void downloadDocument(doc);
                                setMenu("");
                              }}
                            >
                              Download
                            </button>
                            <button
                              className="ac-chat-simple-option"
                              onClick={() => {
                                setRemove(doc);
                                setMenu("");
                              }}
                            >
                              Delete
                            </button>
                          </ChatPopover>
                        </div>
                      </header>
                      <b>{doc.title}</b>
                      <p>{doc.description}</p>
                      <footer>
                        <CommAvatar value={doc.avatar} size={16} />
                        {doc.uploader}
                        <time>{doc.uploaded}</time>
                      </footer>
                    </div>
                  ))}
              </div>
            </section>
          ))}
          {!shown.length && <p className="ac-doc-no-results">No documents found</p>}
        </div>
      )}
      {selected && (
        <DocumentPreview
          key={selected.id}
          entry={selected}
          copy={() => copy(selected)}
          onClose={hide}
          onDelete={() => setRemove(selected)}
        />
      )}
      {files && (
        <DocumentUpload
          initial={files}
          initialCompany={company}
          onClose={() => setFiles(null)}
          onSave={(records) => {
            saveUploads((items) => [...records, ...items]);
            setTab("All documents");
            setSearch("");
            setCompany("");
            setFiles(null);
            setNotice("Documents uploaded");
          }}
        />
      )}
      {remove && (
        <CommDialog title="Delete document?" onClose={() => setRemove(null)}>
          <div className="ac-comm-dialog-content">
            <p>{remove.filename}</p>
            <footer>
              <button className="ac-comm-btn" onClick={() => setRemove(null)}>
                Cancel
              </button>
              <button className="ac-comm-btn ac-comm-black" onClick={confirmDelete}>
                Delete
              </button>
            </footer>
          </div>
        </CommDialog>
      )}
      {settings && (
        <CommDialog title="Manage View" className="ac-doc-settings" onClose={() => setSettings(false)}>
          <div className="ac-comm-dialog-content">
            <label>
              Layout
              <select value={prefs.layout} onChange={(e) => layout(e.target.value as Prefs["layout"])}>
                <option>Table</option>
                <option>Cards</option>
              </select>
            </label>
            <SearchBox
              label="Find documents"
              placeholder="Search documents"
              value={search}
              onChange={setSearch}
            />
            <label>
              Row Height
              <select
                value={prefs.height}
                onChange={(e) => changePrefs((state) => ({ ...state, height: e.target.value }))}
              >
                {["Compact", "Default", "Comfortable"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Column Width
              <select
                value={prefs.width}
                onChange={(e) => changePrefs((state) => ({ ...state, width: e.target.value }))}
              >
                {["Narrow", "Default", "Wide"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <div className="ac-doc-column-choices">
              <strong>Columns</strong>
              <button
                className="ac-comm-btn"
                onClick={() => changePrefs((state) => ({ ...state, hidden: [] }))}
              >
                Show All
              </button>
              {columns.map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    disabled={key === "title"}
                    checked={!prefs.hidden.includes(key)}
                    onChange={() =>
                      changePrefs((state) => ({
                        ...state,
                        hidden: state.hidden.includes(key)
                          ? state.hidden.filter((k) => k !== key)
                          : [...state.hidden, key],
                      }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
            <label>
              Filter
              <select value={tab} onChange={(e) => setTab(e.target.value)}>
                {documentCategories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Company
              <select value={company} onChange={(e) => setCompany(e.target.value)}>
                <option value="">All companies</option>
                {companies.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <button
              className="ac-comm-btn"
              onClick={() =>
                downloadCsv("documents", [
                  activeColumns.map(([, label]) => label),
                  ...shown.map((row) => activeColumns.map(([key]) => row[key])),
                ])
              }
            >
              <List size={14} />
              Export Table
            </button>
            <button className="ac-comm-btn ac-comm-black" onClick={() => setSettings(false)}>
              <Check size={15} />
              Done
            </button>
          </div>
        </CommDialog>
      )}
      {dragging && (
        <div className="ac-doc-drag-overlay">
          <Upload />
          Drop files here
        </div>
      )}
      {notice && (
        <div className="ac-comm-toast" role="status">
          {notice}
        </div>
      )}
    </section>
  );
}
