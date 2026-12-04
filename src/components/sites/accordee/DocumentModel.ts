import previews from "./document-previews.json";
import type { CollectionRows, LocalRecord } from "./catalog-types";

export type DocumentEntry = {
  id: string;
  title: string;
  company: string;
  format: string;
  description: string;
  uploader: string;
  uploaded: string;
  size: string;
  avatar: string;
  mesh: string;
  filename: string;
};
export type PageGroup = { role: string; items: { kind: string; text?: string; table?: string[][] }[] };
export type DocumentSample = {
  mesh: string;
  avatar: string;
  download: string[];
  pages?: PageGroup[][];
  sheets?: string[][][];
  slides?: string[][];
};
export const documentSamples: Record<string, DocumentSample> = previews;
export const documentCategories = ["All documents", "PDFs", "Docs", "Sheets", "Slides"];
export function categoryOf(format: string) {
  if (format === "PDF") return "PDFs";
  if (["XLSX", "XLS", "CSV"].includes(format)) return "Sheets";
  if (["PPT", "PPTX"].includes(format)) return "Slides";
  return "Docs";
}
export function libraryEntries(rows: CollectionRows): DocumentEntry[] {
  return Object.entries(rows).map(([id, cells]) => {
    const [, title, company, format, description, uploader, uploaded, size] = cells;
    const sample = documentSamples[id];
    return {
      id,
      title,
      company,
      format,
      description,
      uploader,
      uploaded,
      size,
      avatar: sample?.avatar || "avatar-03",
      mesh: sample?.mesh || "mesh-g1",
      filename: title + "." + format.toLowerCase(),
    };
  });
}
export function fromDocumentRecord(row: LocalRecord): DocumentEntry {
  const f = row.fields || {};
  return {
    id: row.id,
    title: row.title,
    company: f.Company || "",
    format: f.Type || "FILE",
    description: f.Description || "",
    uploader: "Jane Moore",
    uploaded: f.Uploaded || "Today",
    size: f.Size || "",
    avatar: "avatar-03",
    mesh: f.Mesh || "mesh-g1",
    filename: f.Filename || row.title,
  };
}
export function cardGroup(date: string) {
  if (date === "Today") return "Uploaded today";
  if (date === "Yesterday") return "Yesterday";
  if (/October (2[1-5]), 2026/i.test(date)) return "Earlier this week";
  return date.replace(/ (\d+),/, "");
}
export function sizeLabel(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return Math.round(bytes / 1024) + " KB";
  return (bytes / 1024 ** 2).toFixed(1).replace(/\.0$/, "") + " MB";
}
async function fileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("accordee-document-files", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function saveDocumentFiles(entries: { id: string; file: File }[]) {
  const db = await fileDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      for (const entry of entries) store.put(entry.file, entry.id);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function storedFile(id: string): Promise<File | undefined> {
  if (!id.startsWith("local-")) return undefined;
  const db = await fileDb();
  try {
    return await new Promise<File | undefined>((resolve, reject) => {
      const request = db.transaction("files").objectStore("files").get(id);
      request.onsuccess = () => resolve(request.result as File | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
export async function deleteStoredFile(id: string) {
  if (!id.startsWith("local-")) return;
  const db = await fileDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function downloadDocument(entry: DocumentEntry) {
  const sample = documentSamples[entry.id];
  const file = sample ? null : await storedFile(entry.id);
  const url = sample
    ? "/sites/accordee/documents/" + sample.download[0]
    : file
      ? URL.createObjectURL(file)
      : "";
  if (!url) return;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = sample?.download[1] || entry.filename;
  anchor.click();
  if (file) setTimeout(() => URL.revokeObjectURL(url), 1000);
}
