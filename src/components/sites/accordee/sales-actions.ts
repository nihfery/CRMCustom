import { readLocalRecords, recordLocation, type LocalRecord } from "./catalog-types";
import { issueContractInvoice } from "./FinanceModel";
import { addRelatedRecord } from "./CommunicationShared";
import {
  addEvent,
  customerOptions,
  emptySale,
  endDate,
  latestSales,
  nextSaleId,
  salesDate,
  type Sale,
} from "./sales-model";

function writeRecord(path: string, record: LocalRecord) {
  const list = readLocalRecords(path).filter((r) => r.id !== record.id);
  localStorage.setItem("accordee.records:" + path, JSON.stringify([record, ...list]));
}
export type CreateSaleCustomer = (fields: Record<string, string>) => string;
export function ensureSaleCustomer(s: Sale, create: CreateSaleCustomer) {
  const existing = customerOptions().find((c) => c.name.toLowerCase() === s.company.toLowerCase());
  const id =
    s.customerId ||
    existing?.id ||
    create({
      Company: s.company,
      Location: s.location || "",
      Employees: s.employees || "",
      Website: s.website || "",
      Owner: s.owner,
      Founder: s.contact,
      Email: s.email,
    });
  const known =
    existing?.contacts.some(
      (p) => p.email.toLowerCase() === s.email.toLowerCase() || p.name === s.contact,
    ) ||
    readLocalRecords("/network").some(
      (p) => p.fields["Customer ID"] === id && (p.fields.Email === s.email || p.title === s.contact),
    );
  if (s.contact && !known)
    writeRecord("/network", {
      id: "local-" + crypto.randomUUID(),
      title: s.contact,
      fields: { Company: s.company, "Customer ID": id, Role: s.role, Email: s.email, Phone: "" },
    });
  return id;
}
export const customerUrl = (id: string) => recordLocation("/customers", id);
export function addSaleTask(s: Sale, title: string, due: string, owner = s.owner) {
  return addRelatedRecord("/tasks", title, {
    Company: s.company,
    "Due date": due,
    Owner: owner,
    Status: "Open",
    Priority: "",
    "Linked to": s.id + " · " + s.title,
    Link: "/" + s.family + "/" + s.id,
  });
}
export function recordSignature(s: Sale) {
  const start = s.start || salesDate();
  const taskId = s.taskId || addSaleTask(s, "Schedule kickoff with " + s.company, start);
  return addEvent(s, "Contract signed", {
    status: "Active",
    start,
    end: endDate(start, s.term),
    signedAt: salesDate(),
    taskId,
  });
}
export function acceptSaleQuote(
  quote: Sale,
  all: Record<string, Sale | null>,
  save: (r: Sale) => void,
  create: CreateSaleCustomer,
  name: string,
  title: string,
  signature: string,
  drawing?: string,
) {
  all = { ...all, ...latestSales() };
  if (!all[quote.id] || all[quote.id]?.status === "Accepted") return;
  const customerId = ensureSaleCustomer(quote, create),
    lead = all[quote.leadId],
    old = all[quote.contractId];
  const base = old?.family === "contracts" ? old : emptySale("contracts", nextSaleId("contracts", all));
  const contract = recordSignature({
    ...base,
    company: quote.company,
    title: quote.plan + " plan subscription",
    customerId,
    quoteId: quote.id,
    leadId: quote.leadId,
    owner: quote.owner,
    plan: quote.plan,
    seats: quote.seats,
    annual: quote.annual,
    total: quote.total,
    items: quote.items,
    contact: name,
    email: quote.email,
    role: title,
    billing: quote.billing,
    start: salesDate(),
    terms: quote.terms,
    signature,
    signedTitle: title,
  });
  const divide = quote.billing === "Monthly" ? 12 : quote.billing === "Quarterly" ? 4 : 1;
  const beforeTax = quote.items.reduce(
    (sum, item, i) => sum + (item.quantity * item.price) / (i === 0 ? divide : 1),
    0,
  );
  const amount = Math.round(beforeTax * (1 - quote.discount / 100) * (1 + quote.tax / 100) * 100) / 100;
  const invoice = issueContractInvoice({
    contractId: contract.id,
    customerId,
    customerName: quote.company,
    contractName: contract.title,
    amount,
    currency: "USD",
    customerEmail: quote.email,
    description: contract.title,
    issue: salesDate(),
  });
  const invoiceHref = "/invoices?open=" + encodeURIComponent(invoice);
  save({ ...contract, document: { ...contract.document, invoiceHref } });
  if (lead)
    save(
      addEvent(lead, "Quote accepted · marked won", {
        status: "Won",
        customerId,
        quoteId: quote.id,
        contractId: contract.id,
      }),
    );
  save(
    addEvent(quote, "Accepted by " + name, {
      customerId,
      contractId: contract.id,
      status: "Accepted",
      signature,
      signedTitle: title,
      signedAt: salesDate(),
      document: { ...quote.document, signedName: name, invoiceHref, ...(drawing ? { drawing } : {}) },
    }),
  );
}
