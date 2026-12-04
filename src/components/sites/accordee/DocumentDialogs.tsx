"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Download,
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  Presentation,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CommDialog } from "./CommunicationShared";
import {
  documentSamples,
  downloadDocument,
  saveDocumentFiles,
  sizeLabel,
  storedFile,
  type DocumentEntry,
} from "./DocumentModel";
import companies from "./task-companies.json";
import type { LocalRecord } from "./catalog-types";

export function DocumentIcon({ format, size = 16 }: { format: string; size?: number }) {
  const Icon = ["XLS", "XLSX", "CSV"].includes(format)
    ? FileSpreadsheet
    : ["PPT", "PPTX"].includes(format)
      ? Presentation
      : ["PNG", "JPG", "JPEG", "GIF", "WEBP"].includes(format)
        ? ImageIcon
        : format === "FILE"
          ? File
          : FileText;
  return <Icon className="ac-doc-icon" data-format={format} size={size} />;
}
export function DocumentUpload({
  initial,
  initialCompany,
  onSave,
  onClose,
}: {
  initial: File[];
  initialCompany: string;
  onSave: (rows: LocalRecord[]) => void;
  onClose: () => void;
}) {
  const [files, setFiles] = useState<File[]>(initial);
  const [company, setCompany] = useState(initialCompany);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  function add(items: File[]) {
    setError("");
    const valid = items.filter((f) => f.size <= 50 * 1024 * 1024);
    if (valid.length !== items.length) setError("Each file can be up to 50 MB.");
    setFiles((old) => [
      ...old,
      ...valid.filter((file) => !old.some((item) => item.name === file.name && item.size === file.size)),
    ]);
  }
  async function save() {
    if (!company || !files.length || busy) return;
    setBusy(true);
    try {
      const records = files.map((file) => ({ id: "local-" + crypto.randomUUID(), file }));
      await saveDocumentFiles(records);
      onSave(
        records.map(({ id, file }) => ({
          id,
          title: file.name.replace(/\.[^.]+$/, "") || file.name,
          fields: {
            Company: company,
            Description: description,
            Type: file.name.split(".").at(-1)?.toUpperCase() || "FILE",
            Filename: file.name,
            Size: sizeLabel(file.size),
            Uploaded: "Today",
          },
        })),
      );
    } catch {
      setError("The files could not be saved in this browser.");
      setBusy(false);
    }
  }
  return (
    <CommDialog
      title="Upload documents"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="ac-comm-dialog-content ac-doc-upload">
        <p>Every document is filed under a company.</p>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            add(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="ac-doc-drop"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            add(Array.from(e.dataTransfer.files));
          }}
        >
          <Upload size={20} />
          <span>
            Drop files here or <u>browse</u>
          </span>
          <small>PDF, Word, Excel, PowerPoint, CSV or images, up to 50 MB each</small>
        </button>
        {files.length > 0 && (
          <ul>
            {files.map((file, i) => (
              <li key={file.name}>
                <FileText size={15} />
                <span>{file.name}</span>
                <small>{sizeLabel(file.size)}</small>
                <button
                  aria-label={"Remove " + file.name}
                  className="ac-comm-icon"
                  onClick={() => setFiles((old) => old.filter((_, idx) => idx !== i))}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label>
          Company
          <select aria-label="Company" value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="">Choose a company</option>
            {companies.map((item) => (
              <option key={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={"What's in it, e.g. “Signed renewal for 2027, 40 extra seats.”"}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="ac-comm-btn" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            className="ac-comm-btn ac-comm-black"
            disabled={!company || !files.length || busy}
            onClick={() => void save()}
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
        </footer>
      </div>
    </CommDialog>
  );
}

function UploadedPreview({ entry }: { entry: DocumentEntry }) {
  const [file, setFile] = useState<{ type: string; url: string; text?: string } | null>(null);
  useEffect(() => {
    let active = true,
      link = "";
    void storedFile(entry.id)
      .then(async (source) => {
        if (!source || !active) return;
        link = URL.createObjectURL(source);
        const read =
          source.type.startsWith("text/") || ["CSV", "TXT", "MD", "JSON"].includes(entry.format);
        const text = read ? await source.slice(0, 1024 * 1024).text() : undefined;
        if (active) setFile({ type: source.type, url: link, text });
      })
      .catch(() => {});
    return () => {
      active = false;
      if (link) URL.revokeObjectURL(link);
    };
  }, [entry.id, entry.format]);
  if (file?.type.startsWith("image/"))
    return (
      <picture className="ac-doc-user-image">
        <img src={file.url} alt={entry.title} />
      </picture>
    );
  if (file && (file.type === "application/pdf" || entry.format === "PDF"))
    return <iframe className="ac-doc-frame" title={entry.filename} src={file.url} />;
  if (file?.text !== undefined) return <pre className="ac-doc-uploadtext">{file.text}</pre>;
  return (
    <div className="ac-doc-no-preview">
      <DocumentIcon format={entry.format} size={32} />
      <h2>{entry.filename}</h2>
      <p>{entry.description}</p>
      {file && (
        <button className="ac-comm-btn" onClick={() => void downloadDocument(entry)}>
          <Download size={15} />
          Download
        </button>
      )}
    </div>
  );
}

export function DocumentPreview({
  entry,
  onClose,
  onDelete,
  copy,
}: {
  entry: DocumentEntry;
  onClose: () => void;
  onDelete: () => void;
  copy: () => void;
}) {
  const sample = documentSamples[entry.id];
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".ac-comm-dialog-layer")) close.current();
      if (sample?.slides && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        setIndex((old) =>
          Math.min(sample.slides!.length - 1, Math.max(0, old + (e.key === "ArrowRight" ? 1 : -1))),
        );
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sample]);
  function startDrag(event: ReactPointerEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("button") || window.innerWidth < 640) return;
    const handle = event.currentTarget,
      frame = box.current?.parentElement;
    if (!frame || !box.current) return;
    const bounds = frame.getBoundingClientRect(),
      rect = box.current.getBoundingClientRect(),
      x = event.clientX,
      y = event.clientY;
    handle.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) =>
      setOffset({
        x:
          offset.x +
          Math.max(bounds.left - rect.left, Math.min(bounds.right - rect.right, e.clientX - x)),
        y:
          offset.y +
          Math.max(bounds.top - rect.top, Math.min(bounds.bottom - rect.bottom, e.clientY - y)),
      });
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("lostpointercapture", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", stop);
  }
  return (
    <div className="ac-doc-window-stack">
      <div
        ref={box}
        className="ac-doc-window"
        role="dialog"
        aria-label={entry.filename}
        style={{ transform: `translate(${offset.x}px,${offset.y}px)` }}
      >
        <header onPointerDown={startDrag}>
          <DocumentIcon format={entry.format} />
          <b>{entry.filename}</b>
          <span>
            {entry.company} · {entry.size} • {entry.uploaded}
          </span>
          <div>
            <button title="Copy link" aria-label="Copy link" className="ac-comm-icon" onClick={copy}>
              <Link2 size={16} />
            </button>
            <button
              title="Download"
              aria-label="Download"
              className="ac-comm-icon"
              onClick={() => void downloadDocument(entry)}
            >
              <Download size={16} />
            </button>
            <button title="Delete" aria-label="Delete" className="ac-comm-icon" onClick={onDelete}>
              <Trash2 size={16} />
            </button>
            <i />
            <button title="Close (Esc)" aria-label="Close" className="ac-comm-icon" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </header>
        <div className="ac-doc-sheetarea">
          {sample?.pages && (
            <div className="ac-doc-paperstack">
              {sample.pages.map((groups, idx) => (
                <article key={idx}>
                  {groups.map((group, i) => {
                    const parts = group.items.map((item, j) =>
                      item.kind === "h1" ? (
                        <h1 key={j}>{item.text}</h1>
                      ) : item.kind === "h2" ? (
                        <h2 key={j}>{item.text}</h2>
                      ) : item.table ? (
                        <table key={j}>
                          <tbody>
                            {item.table.map((row, k) => (
                              <tr key={k}>
                                {row.map((cell, l) => (
                                  <td key={l}>{cell}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : item.kind === "span" ? (
                        <span key={j}>{item.text}</span>
                      ) : (
                        <p key={j}>{item.text}</p>
                      ),
                    );
                    return group.role === "header" ? (
                      <header key={i}>{parts}</header>
                    ) : group.role === "footer" ? (
                      <footer key={i}>{parts}</footer>
                    ) : (
                      <section key={i}>{parts}</section>
                    );
                  })}
                </article>
              ))}
            </div>
          )}
          {sample?.sheets && (
            <div className="ac-doc-workbook">
              <div>
                <table>
                  <tbody>
                    {sample.sheets[index].map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {sample.sheets.length > 1 && (
                <footer>
                  {["Summary", "By month", "Notes"].map((name, i) => (
                    <button aria-pressed={index === i} key={name} onClick={() => setIndex(i)}>
                      {name}
                    </button>
                  ))}
                </footer>
              )}
            </div>
          )}
          {sample?.slides && (
            <div className="ac-doc-deck">
              <nav>
                {sample.slides.map((page, i) => (
                  <button aria-pressed={index === i} key={i} onClick={() => setIndex(i)}>
                    {page[0]}
                  </button>
                ))}
              </nav>
              <div>
                <article>
                  <h1>{sample.slides[index][0]}</h1>
                  {sample.slides[index].slice(1, -1).map((value) => (
                    <p key={value}>{value}</p>
                  ))}
                  <small>{sample.slides[index].at(-1)}</small>
                </article>
              </div>
            </div>
          )}
          {!sample && <UploadedPreview entry={entry} />}
        </div>
      </div>
    </div>
  );
}
