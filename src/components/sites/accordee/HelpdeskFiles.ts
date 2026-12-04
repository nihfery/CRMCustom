"use client";

export interface TicketFile {
  id: string;
  name: string;
}
function fileDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("accordee-helpdesk-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function attachFile(file: File): Promise<TicketFile> {
  const db = await fileDatabase(),
    id = crypto.randomUUID();
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction("files", "readwrite");
      t.objectStore("files").put(file, id);
      t.oncomplete = () => resolve();
      t.onabort = () => reject(t.error);
      t.onerror = () => reject(t.error);
    });
    return { id, name: file.name };
  } finally {
    db.close();
  }
}
export async function openAttachment(file: TicketFile) {
  const db = await fileDatabase();
  try {
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const request = db.transaction("files").objectStore("files").get(file.id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!blob) return;
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    db.close();
  }
}
