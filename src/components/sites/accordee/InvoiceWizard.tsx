"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FilePenLine,
  FileText,
  PenLine,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { CommAvatar } from "./CommunicationShared";
import { money, templateNames, totals, type Invoice, type InvoiceTemplate } from "./FinanceModel";
import { useInvoiceDirectory } from "./InvoiceDirectory";
const templateDescriptions = [
  "One line for this billing period of the contract, taken from its plan and seats.",
  "Hourly work with rates, 10% tax and a short thank-you note.",
  "A single fee, like onboarding or an add-on, due in 14 days.",
  "Just the customer and the contract filled in.",
];
const example = "Pinnacle Software: 20 extra seats at $40, due in 30 days";
export function InvoiceWizard({
  number,
  initialCustomer,
  close,
  write,
}: {
  number: string;
  initialCustomer?: string;
  close: () => void;
  write: (invoice: Invoice) => void;
}) {
  const [step, setStep] = useState(1),
    [customer, setCustomer] = useState(initialCustomer || ""),
    [contract, setContract] = useState(""),
    [template, setTemplate] = useState<InvoiceTemplate>("Contract billing");
  const [brief, setBrief] = useState(""),
    [picker, setPicker] = useState(false),
    [search, setSearch] = useState(""),
    [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const { customers: financeCustomers, contracts: financeContracts, invoiceFor } = useInvoiceDirectory();
  const [rune, setRune] = useState<Invoice | null>(null),
    [useRune, setUseRune] = useState(false),
    [reading, setReading] = useState(false);
  const contracts = financeContracts.filter((r) => r.customer === customer);
  const current =
    contracts.find((c) => c.id === contract) ||
    contracts.find((c) => c.status === "Active") ||
    contracts[0];
  const person = financeCustomers.find((c) => c.id === customer);
  const invoice = useRune && rune ? rune : invoiceFor(number, customer, current?.id || "", template);
  const total = totals(invoice).total;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (picker) setPicker(false);
        else close();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [picker, close]);
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => {
      setReading(false);
      setUseRune(true);
      setStep(3);
    }, 1700);
    return () => clearTimeout(timer);
  }, [reading]);
  function choose(id: string) {
    setCustomer(id);
    setContract("");
    setSearch("");
    setPicker(false);
    setError("");
    setRune(null);
    setReading(false);
    setUseRune(false);
  }
  function fromBrief() {
    const text = brief.trim();
    if (!text) return;
    const customer =
      financeCustomers.find((c) => text.toLowerCase().includes(c.name.toLowerCase())) || person;
    if (!customer) {
      setError("Choose a customer for this invoice.");
      setPicker(true);
      return;
    }
    const deals = financeContracts.filter((c) => c.customer === customer.id),
      contract =
        deals.find((c) => text.includes(c.id)) || deals.find((c) => c.status === "Active") || deals[0];
    if (!contract) {
      choose(customer.id);
      setError("This customer has no contracts.");
      return;
    }
    const seed = invoiceFor(number, customer.id, contract.id, "Contract billing");
    const item = text.match(/(\d+(?:\.\d+)?)\s+(.+?)\s+(?:at|for|@)\s*\$?([\d,.]+)/i),
      amount = text.match(/\$([\d,.]+)/),
      term = text.match(/(?:net\s*|due\s+in\s+)(\d+)/i);
    if (item) {
      const desc = item[2].trim();
      seed.title = desc.charAt(0).toUpperCase() + desc.slice(1);
      seed.lines = [
        {
          description: seed.title,
          detail: "",
          quantity: Number(item[1]),
          rate: Number(item[3].replaceAll(",", "")),
        },
      ];
    } else if (amount)
      seed.lines = [
        {
          description: text
            .replace(customer.name, "")
            .replace(/^[:\s-]+/, "")
            .slice(0, 70),
          detail: "",
          quantity: 1,
          rate: Number(amount[1].replaceAll(",", "")),
        },
      ];
    const discount = text.match(/(\d+(?:\.\d+)?)\s*%\s*(?:discount|off)/i),
      tax = text.match(/(\d+(?:\.\d+)?)\s*%\s*tax/i);
    if (discount) {
      seed.showDiscount = true;
      seed.discount = Number(discount[1]);
    }
    if (tax) {
      seed.showTax = true;
      seed.tax = Number(tax[1]);
    }
    if (term) seed.terms = Number(term[1]);
    setCustomer(customer.id);
    setContract(contract.id);
    setRune(seed);
    setReading(true);
  }
  return (
    <div
      className="ac-fi-wizard-layer"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div ref={box} role="dialog" aria-modal="true" aria-label="New invoice" className="ac-fi-wizard">
        <div className="ac-fi-wizard-preview">
          <div>
            <header>
              <span>
                Invoice<small>{person ? invoice.title : "For…"}</small>
              </span>
              <CommAvatar value={person?.mesh || "mesh-g1"} size={38} />
            </header>
            <small>Bill to</small>
            <p>{person?.name || " "}</p>
            {person &&
              invoice.lines.map((l, i) => (
                <div className="ac-fi-wizard-line" key={i}>
                  <span>{l.description || "—"}</span>
                  <span>
                    {l.quantity} × {money(l.rate, "USD", true)}
                  </span>
                </div>
              ))}
            <footer>
              <small>Total</small>
              <strong>{money(person ? total : 0, "USD", true)}</strong>
            </footer>
          </div>
        </div>
        <div className="ac-fi-wizard-form">
          <header>
            <button
              className="ac-comm-icon"
              aria-label="Back"
              onClick={() => (step > 1 ? setStep(step - 1) : close())}
            >
              <ArrowLeft size={16} />
            </button>
            {[1, 2, 3].map((i) => (
              <i key={i} data-active={step >= i} />
            ))}
            <small>{step}/3</small>
            <button className="ac-comm-icon" aria-label="Close" onClick={close}>
              <X size={16} />
            </button>
          </header>
          <section>
            <h2>
              {step === 1
                ? "What's this invoice for?"
                : step === 2
                  ? "Which contract?"
                  : "How should it start?"}
            </h2>
            <p>
              {step === 1
                ? "Describe it and Rune fills in the rest, or pick the customer yourself."
                : step === 2
                  ? "Invoices bill a contract. The live one is picked for you."
                  : "It opens as a draft. Everything stays editable."}
            </p>
            {step === 1 && (
              <>
                {reading && rune ? (
                  <div className="ac-fi-reading" role="status">
                    <b>Rune is reading your request</b>
                    <button
                      onClick={() => {
                        setReading(false);
                        setRune(null);
                      }}
                    >
                      Edit request
                    </button>
                    <p>“{brief}”</p>
                    <p>
                      Customer: {rune.bill}
                      <br />
                      Bills {rune.contract} · {current?.name}
                      <br />
                      Adds {rune.lines.length} line
                      <br />
                      Due in {rune.terms} days
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="ac-fi-brief">
                      <textarea
                        aria-label="Describe the invoice"
                        placeholder={example}
                        value={brief}
                        onChange={(e) => setBrief(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Tab" && !brief) {
                            e.preventDefault();
                            setBrief(example);
                          }
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            fromBrief();
                          }
                        }}
                      />
                      <button
                        aria-label="Fill it in"
                        title="Fill it in"
                        disabled={!brief.trim()}
                        onClick={fromBrief}
                      >
                        <ArrowRight size={16} />
                      </button>
                    </div>
                    <small className="ac-fi-wizard-tip">
                      <Sparkles size={13} /> Rune fills it in · Tab to use this example
                    </small>
                  </>
                )}
                <div className="ac-fi-or">or pick the customer yourself</div>
                <label>Customer</label>
                <button
                  aria-expanded={picker}
                  className="ac-fi-select"
                  onClick={() => setPicker(!picker)}
                >
                  {person?.name || "Choose a customer"}
                  <ChevronDown size={15} />
                </button>
                {picker && (
                  <div className="ac-fi-choices">
                    <label>
                      <Search size={14} />
                      <input
                        autoFocus
                        aria-label="Search customers"
                        placeholder="Search customers"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <div>
                      {financeCustomers
                        .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
                        .map((c) => (
                          <button key={c.id} onClick={() => choose(c.id)}>
                            <CommAvatar value={c.mesh} size={16} />
                            {c.name}
                            {c.id === customer && <Check size={14} />}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
                {error && <p role="alert">{error}</p>}
              </>
            )}
            {step === 2 && (
              <div role="radiogroup" aria-label="Contracts" className="ac-fi-options">
                {contracts.map((c) => (
                  <button
                    key={c.id}
                    role="radio"
                    aria-checked={c.id === current?.id}
                    onClick={() => setContract(c.id)}
                  >
                    <FileText size={18} />
                    <span>
                      {c.id} · {c.name}
                      <small>
                        {c.status} ·{" "}
                        {money(
                          c.annual /
                            (c.frequency === "quarterly" ? 4 : c.frequency === "monthly" ? 12 : 1),
                        )}{" "}
                        per{" "}
                        {c.frequency === "quarterly"
                          ? "quarter"
                          : c.frequency === "monthly"
                            ? "month"
                            : "year"}
                      </small>
                    </span>
                    <i />
                  </button>
                ))}
              </div>
            )}
            {step === 3 && (
              <>
                <div role="radiogroup" aria-label="Invoice template" className="ac-fi-options">
                  {rune && (
                    <button role="radio" aria-checked={useRune} onClick={() => setUseRune(true)}>
                      <Sparkles size={17} />
                      <span>
                        Rune&apos;s draft<small>From “{brief}”</small>
                      </span>
                      <i />
                    </button>
                  )}
                  {templateNames.map((name, i) => (
                    <button
                      key={name}
                      role="radio"
                      aria-checked={!useRune && template === name}
                      onClick={() => {
                        setUseRune(false);
                        setTemplate(name);
                      }}
                    >
                      {i === 3 ? <PenLine size={17} /> : <FilePenLine size={17} />}
                      <span>
                        {name}
                        <small>{templateDescriptions[i]}</small>
                      </span>
                      <i />
                    </button>
                  ))}
                </div>
                <p>
                  For {person?.name}, billing {current?.id}. Total {money(total, "USD", true)}.
                </p>
              </>
            )}
          </section>
          <footer>
            <button
              disabled={!customer || (step === 2 && !current)}
              className="ac-comm-btn ac-comm-black"
              onClick={() => (step === 3 ? write(invoice) : setStep(step + 1))}
            >
              {step === 3 ? "Write invoice" : "Continue"}
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
