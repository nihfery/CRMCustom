import type { CommThread } from "./CommunicationShared";
import { customerById, money, totals, type Invoice } from "./FinanceModel";
import { notifyBadgeChange } from "./workspace-badges";

export async function shareInvoiceInMessages(i: Invoice) {
  const seed = (await import("./communications-messages.json")).default.rows;
  const key = "accordee-local:messages:v1";
  let threads: CommThread[] = seed;
  try {
    const raw = localStorage.getItem(key);
    if (raw) threads = JSON.parse(raw) as CommThread[];
  } catch {
    /* Use the demo conversations. */
  }
  const customer = customerById.get(i.customer),
    person = customer?.contact || i.bill;
  const existing =
    threads.find((t) => t.sender === person && t.company === i.bill) ||
    threads.find((t) => t.company === i.bill);
  const thread: CommThread = existing || {
    id: "TH-local-" + crypto.randomUUID(),
    sender: person,
    company: i.bill,
    group: "Today",
    time: "",
    subject: "Invoice " + i.number,
    preview: "",
    badge: "",
    starred: false,
    unread: false,
    files: false,
    avatar: "avatar-03",
    mesh: customer?.mesh || "mesh-g1",
    links: [],
    letters: [],
  };
  const href = "/invoices?open=" + encodeURIComponent(i.id),
    time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const body =
    "Sharing invoice " +
    i.number +
    " for " +
    money(totals(i).total, i.currency, true) +
    ". " +
    (i.title || "");
  const next: CommThread = {
    ...thread,
    time,
    group: "Today",
    unread: false,
    preview: body,
    links: [
      ...thread.links.filter((l) => l.url !== href),
      { text: i.number, url: href, title: "Invoice · " + i.bill },
    ],
    letters: [
      ...thread.letters,
      { sender: "Jane Moore", avatar: "avatar-03", date: time, group: "Today", body },
    ],
  };
  localStorage.setItem(key, JSON.stringify([next, ...threads.filter((t) => t.id !== next.id)]));
  notifyBadgeChange(key);
  return { name: person, href: "/messages#" + encodeURIComponent(next.id) };
}
