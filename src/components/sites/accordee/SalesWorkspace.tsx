"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { SalesWizard } from "./SalesWizard";
import { useCustomers } from "./customer-model";
import { SalesDialog, SalesQuoteDetail } from "./SalesQuoteDetail";
import { SalesRecordDetail } from "./SalesRecordDetail";
import { SalesSelection } from "./SalesSelection";
import { addSaleTask, ensureSaleCustomer, recordSignature } from "./sales-actions";
import { salesCollection } from "./sales-collection";
import { salesBoard } from "./sales-board";
import {
  addEvent,
  customerOptions,
  emptySale,
  latestSales,
  nextSaleId,
  salesDate,
  salesSeed,
  salesTeam,
  useSales,
  type Sale,
  type SalesFamily,
} from "./sales-model";
import { WorkspaceBlocks, type TableControls } from "./WorkspaceBlocks";
import type { CollectionRows, ViewState, WorkspaceView } from "./catalog-types";
import "./sales.css";

type Props = {
  path: string;
  original: WorkspaceView;
  view: WorkspaceView;
  rows: CollectionRows;
  query: Record<string, string>;
  table: TableControls;
  replacements?: Partial<Record<"section" | "aside", WorkspaceView>>;
  cards?: Record<string, WorkspaceView>;
  states?: Record<string, ViewState>;
};
export function SalesWorkspace({
  path,
  original,
  view,
  query,
  table,
  replacements,
  cards,
  states,
}: Props) {
  const router = useRouter(),
    [, familyName, id] = path.split("/"),
    family = familyName as SalesFamily,
    { all, updates, save, remove } = useSales(),
    record = all[id];
  const { add: addCustomer } = useCustomers();
  const [wizard, openWizard] = useState<SalesFamily | "" | "won">(""),
    [dialog, setDialog] = useState(""),
    [field, setField] = useState(""),
    [date, setDate] = useState(""),
    [reason, setReason] = useState(""),
    [owner, setOwner] = useState(""),
    [notice, setNotice] = useState(""),
    [forcedTable, setTable] = useState(false);
  const outer = useRef<HTMLDivElement>(null),
    allRef = useRef(all),
    drag = useRef<{ id: string; stage: string } | null>(null),
    dragTime = useRef(0);
  useEffect(() => {
    allRef.current = all;
  }, [all]);
  useEffect(() => {
    if (query.new !== "1") return;
    const frame = requestAnimationFrame(() => openWizard(family));
    return () => cancelAnimationFrame(frame);
  }, [family, query.new]);
  const collection = useMemo(
    () =>
      id
        ? view
        : salesBoard(
            salesCollection(forcedTable ? original : view, original, family, updates),
            family,
            updates,
          ),
    [id, view, original, family, updates, forcedTable],
  );
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!id) return;
    const h = document.querySelector(".ac-crm-header");
    if (!h) return;
    function headerClick(e: Event) {
      const b = e.target instanceof Element ? e.target.closest("button,a") : null;
      if (!b) return;
      const label = [b.getAttribute("aria-label"), b.getAttribute("title")].filter(Boolean).join(" ");
      if (/close (?:lead|quote|contract)/i.test(label)) {
        e.preventDefault();
        e.stopPropagation();
        router.push("/" + family);
        return;
      }
      if (!/(previous|next) (?:lead|quote|contract|record)/i.test(label)) return;
      const ordered = Object.values(allRef.current).filter((s): s is Sale => s?.family === family),
        at = ordered.findIndex((s) => s.id === id),
        next = ordered[at + (/previous/i.test(label) ? -1 : 1)];
      if (next) {
        e.preventDefault();
        e.stopPropagation();
        router.push("/" + family + "/" + next.id);
      }
    }
    h.addEventListener("click", headerClick);
    return () => h.removeEventListener("click", headerClick);
  }, [family, id, router]);
  useEffect(() => {
    if (!record || !id) return;
    const header = document.querySelector(".ac-crm-header");
    if (!header) return;
    const nodes = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    const label =
      family === "leads" ? record.company : family === "contracts" ? id + " · " + record.title : id;
    while ((n = nodes.nextNode())) {
      if (n.textContent?.trim() !== "/") continue;
      const el = n.parentElement?.nextElementSibling;
      if (el && el.textContent !== label) el.textContent = label;
      break;
    }
    document.title =
      family === "leads"
        ? record.company + " · Lead"
        : family === "quotes"
          ? id + " · " + record.title
          : label;
  }, [id, family, record]);
  const complete = (s: Sale) => {
    s = { ...s, id: nextSaleId(s.family, latestSales()) };
    if (wizard === "won" && record) {
      const customerId = ensureSaleCustomer(record, addCustomer);
      s = { ...s, customerId, leadId: record.id };
      save(
        addEvent(record, "Marked won · created " + s.id, {
          status: "Won",
          contractId: s.id,
          customerId,
        }),
      );
    }
    if (s.family === "quotes" && s.leadId && all[s.leadId])
      save(addEvent(all[s.leadId]!, "Drafted quote " + s.id, { quoteId: s.id }));
    save(
      addEvent(
        s,
        s.family === "leads"
          ? "Created in " + s.status
          : s.family === "quotes"
            ? "Quote created"
            : "Draft contract created",
      ),
    );
    openWizard("");
    router.push("/" + s.family + "/" + s.id);
  };
  const update = (v: Partial<Sale>, message: string) => {
    if (record) save(addEvent(record, message, v));
  };
  function act(name: string) {
    const s = record;
    const label = name.trim().toLowerCase();
    if (
      [
        "new lead",
        "add lead",
        "new quote",
        "create quote",
        "new contract",
        "add contract",
        "write a quote",
        "quote",
      ].includes(label)
    ) {
      openWizard(label.includes("lead") ? "leads" : label.includes("contract") ? "contracts" : "quotes");
      return true;
    }
    if (!s) return false;
    if (label === "mark won" || label === "convert to customer") {
      openWizard("won");
      return true;
    }
    if (label.startsWith("move to ")) {
      const stage = name.slice(8);
      if (stage === "Won") {
        openWizard("won");
        return true;
      }
      update({ status: stage }, "Moved to " + stage);
      return true;
    }
    if (label === "mark lost") {
      setReason("");
      setField("");
      setDialog("lost");
      return true;
    }
    if (label.includes("reopen")) {
      update({ status: "Qualified", reason: "", note: "" }, "Reopened lead");
      return true;
    }
    if (label === "send for signature") {
      update({ status: "Awaiting signature" }, "Sent for signature");
      return true;
    }
    if (label === "mark as signed") {
      save(recordSignature(s));
      return true;
    }
    if (label === "edit next step" || label === "add next step") {
      setField(s.nextStep === "—" ? "" : s.nextStep);
      setDate(s.due || "");
      setDialog("next");
      return true;
    }
    if (label === "make it a task") {
      if (!s.taskId) {
        const taskId = addSaleTask(s, s.nextStep, s.due || salesDate());
        update({ taskId }, "Created task · " + s.nextStep);
      }
      setNotice("Task added");
      return true;
    }
    if (label === "task" || label === "add task" || label === "new task") {
      setField("");
      setDate(salesDate());
      setOwner(s.owner);
      setDialog("task");
      return true;
    }
    if (label === "add note") {
      setField(s.note || "");
      setDialog("note");
      return true;
    }
    if (label === "delete lead" || label === "delete contract") {
      setDialog("delete");
      return true;
    }
    if (label === "favorite") {
      update(
        { document: { ...s.document, favorite: s.document.favorite === "true" ? "false" : "true" } },
        "Updated favorite",
      );
      return true;
    }
    if (label === "email" || label === "email signer") {
      router.push("/emails?to=" + encodeURIComponent(s.email));
      return true;
    }
    if (label === "summarise") {
      router.push("/?ask=" + encodeURIComponent("Summarise " + s.id + " " + s.title));
      return true;
    }
    if (label === "download") {
      window.print();
      return true;
    }
    return false;
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    const el = e.target instanceof Element ? e.target : null;
    if (!el) return;
    if (
      el.closest(
        ".ac-sale-wizard,.ac-sales-dialog,.ac-sales-quote-detail,.ac-sale-record-detail,.ac-comm-dialog-layer",
      )
    ) {
      e.stopPropagation();
      return;
    }
    const card = el.closest<HTMLElement>("[data-sale-board-id]");
    if (card) {
      e.stopPropagation();
      if (Date.now() - dragTime.current > 300)
        router.push("/" + family + "/" + card.dataset.saleBoardId);
      return;
    }
    const b = el.closest<HTMLElement>("button,[role=button]");
    if (!b) return;
    const aria = b.getAttribute("aria-label") || b.title;
    if (!id && aria === "Table view") {
      setTable(true);
      e.stopPropagation();
      return;
    }
    if (!id && (b.getAttribute("role") === "tab" || aria === "Kanban view" || aria === "Forecast view"))
      setTable(false);
    if (!id && /^new (lead|quote|contract)$/i.test(b.innerText.trim() || aria)) {
      if (act(b.innerText.trim() || aria)) e.stopPropagation();
      return;
    }
    if (
      !id ||
      b.closest("[role=tablist]") ||
      b.getAttribute("role") === "tab" ||
      b.classList.contains("detail-tab")
    )
      return;
    if (record && b.closest("aside") && (b.innerText.trim() === record.owner || aria === "Owner")) {
      setOwner(record.owner);
      setDialog("owner");
      e.stopPropagation();
      return;
    }
    if ((aria && act(aria)) || act(b.innerText.trim())) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  const wizardSource =
    record ||
    (() => {
      if (!query.customer) return undefined;
      const c = customerOptions().find((row) => row.id === query.customer);
      if (!c) return undefined;
      return {
        ...emptySale(family, ""),
        customerId: c.id,
        company: c.name,
        contact: c.contacts[0]?.name || "",
        email: c.contacts[0]?.email || "",
        role: c.contacts[0]?.role || "",
      };
    })();
  const closed = () => {
    setDialog("");
  };
  function drop(saleId: string, to: string) {
    const s = all[saleId];
    if (s && to && s.status !== to) save(addEvent(s, "Moved to " + to, { status: to }));
    drag.current = null;
    dragTime.current = Date.now();
  }
  return (
    <div
      ref={outer}
      className="ac-sales-layer"
      onClick={click}
      onDragStart={(e) => {
        const el =
          e.target instanceof Element ? e.target.closest<HTMLElement>("[data-sale-board-id]") : null;
        if (el?.dataset.saleBoardId) {
          e.dataTransfer.setData("text/plain", el.dataset.saleBoardId);
          e.dataTransfer.effectAllowed = "move";
          drag.current = {
            id: el.dataset.saleBoardId,
            stage: el.closest<HTMLElement>("[data-sale-stage]")?.dataset.saleStage || "",
          };
        }
      }}
      onDragOver={(e) => {
        if (drag.current && e.target instanceof Element && e.target.closest("[data-sale-stage]"))
          e.preventDefault();
      }}
      onDrop={(e) => {
        const region =
          e.target instanceof Element ? e.target.closest<HTMLElement>("[data-sale-stage]") : null;
        if (region && drag.current) {
          e.preventDefault();
          drop(drag.current.id, region.dataset.saleStage || "");
        }
      }}
      onKeyDown={(e) => {
        const el =
          e.target instanceof Element ? e.target.closest<HTMLElement>("[data-sale-board-id]") : null;
        if (!el?.dataset.saleBoardId) return;
        if (e.key === "Enter" && !drag.current) {
          e.preventDefault();
          router.push("/" + family + "/" + el.dataset.saleBoardId);
          return;
        }
        if (e.key === " ") {
          e.preventDefault();
          if (drag.current) {
            drop(drag.current.id, drag.current.stage);
            setNotice("Card moved");
          } else {
            drag.current = {
              id: el.dataset.saleBoardId,
              stage: el.closest<HTMLElement>("[data-sale-stage]")?.dataset.saleStage || "",
            };
            setNotice("Use the arrow keys to choose a stage");
          }
        }
        if (drag.current && ["ArrowLeft", "ArrowRight", "Escape"].includes(e.key)) {
          e.preventDefault();
          if (e.key === "Escape") {
            drag.current = null;
            setNotice("");
            return;
          }
          const stages = Array.from(
            outer.current?.querySelectorAll<HTMLElement>("[data-sale-stage]") || [],
            (n) => n.dataset.saleStage || "",
          );
          const pos = stages.indexOf(drag.current.stage) + (e.key === "ArrowRight" ? 1 : -1);
          if (stages[pos]) {
            drag.current.stage = stages[pos];
            setNotice(stages[pos]);
          }
        }
      }}
      onChange={(e) => {
        if (
          !record ||
          !(e.target instanceof HTMLInputElement) ||
          e.target.closest(
            ".ac-sale-wizard,.ac-sales-dialog,.ac-sales-quote-detail,.ac-sale-record-detail",
          )
        )
          return;
        if (e.target.getAttribute("aria-label") === "Expected close") {
          e.stopPropagation();
          update({ expected: e.target.value }, "Updated expected close");
        }
      }}
    >
      {!id ? (
        <WorkspaceBlocks view={collection} table={table} replacements={replacements} cards={cards} />
      ) : !record ? (
        <div className="ac-sale-record-list">
          <h2>Record unavailable</h2>
          <button onClick={() => router.push("/" + family)}>Back to {family}</button>
        </div>
      ) : family === "quotes" ? (
        <SalesQuoteDetail key={id} record={record} all={all} save={save} remove={remove} />
      ) : updates[id] || !salesSeed[id] ? (
        <SalesRecordDetail
          key={id}
          record={record}
          all={all}
          act={act}
          update={update}
          states={salesSeed[id] ? states : undefined}
        />
      ) : (
        <WorkspaceBlocks view={view} table={table} replacements={replacements} cards={cards} />
      )}
      {wizard && (
        <SalesWizard
          key={wizard}
          family={wizard === "won" ? "contracts" : wizard}
          source={wizardSource}
          win={wizard === "won"}
          all={all}
          onClose={() => {
            openWizard("");
            if (query.new) router.replace("/" + family);
          }}
          onComplete={complete}
        />
      )}
      {record && dialog === "lost" && (
        <SalesDialog title={"Why was " + record.company + " lost?"} onClose={closed}>
          <p>The lead keeps its history and can be reopened.</p>
          <div className="ac-sale-options">
            {["Price", "Timing", "Chose a competitor", "No budget", "No response", "Other"].map((v) => (
              <button key={v} aria-pressed={reason === v} onClick={() => setReason(v)}>
                {v}
              </button>
            ))}
          </div>
          <label className="ac-sale-field">
            Note (optional)
            <textarea value={field} onChange={(e) => setField(e.target.value)} />
          </label>
          <footer>
            <button onClick={closed}>Cancel</button>
            <button
              disabled={!reason}
              onClick={() => {
                update({ status: "Lost", reason, note: field }, "Marked lost · " + reason);
                closed();
              }}
            >
              Mark lost
            </button>
          </footer>
        </SalesDialog>
      )}
      {record && ["next", "task", "note"].includes(dialog) && (
        <SalesDialog
          title={dialog === "next" ? "Edit next step" : dialog === "task" ? "New task" : "Add note"}
          onClose={closed}
        >
          <label className="ac-sale-field">
            {dialog === "next" ? "Next step" : dialog === "task" ? "Task name" : "Note"}
            <input autoFocus value={field} onChange={(e) => setField(e.target.value)} />
          </label>
          {dialog !== "note" && (
            <label className="ac-sale-field">
              Due date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          {dialog === "task" && (
            <label className="ac-sale-field">
              Owner
              <select value={owner} onChange={(e) => setOwner(e.target.value)}>
                {salesTeam.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          <footer>
            <button onClick={closed}>Cancel</button>
            <button
              disabled={!field.trim()}
              onClick={() => {
                if (dialog === "next")
                  update({ nextStep: field.trim(), due: date }, "Updated next step");
                else if (dialog === "task") {
                  const taskId = addSaleTask(record, field.trim(), date, owner);
                  update({ taskId }, "Created task · " + field.trim());
                } else update({ note: field.trim() }, "Added note");
                closed();
              }}
            >
              {dialog === "task" ? "Add task" : "Save"}
            </button>
          </footer>
        </SalesDialog>
      )}
      {record && dialog === "owner" && (
        <SalesDialog title="Owner" onClose={closed}>
          {salesTeam.map((n) => (
            <button
              aria-pressed={n === owner}
              key={n}
              onClick={() => {
                update({ owner: n }, "Owner changed to " + n);
                closed();
              }}
            >
              {n}
            </button>
          ))}
        </SalesDialog>
      )}
      {record && dialog === "delete" && (
        <SalesDialog title={"Delete " + family.slice(0, -1) + "?"} onClose={closed}>
          <p>{record.title}</p>
          <footer>
            <button onClick={closed}>Cancel</button>
            <button
              onClick={() => {
                remove(record.id);
                closed();
                router.push("/" + family);
              }}
            >
              Delete {family.slice(0, -1)}
            </button>
          </footer>
        </SalesDialog>
      )}
      {!id && <SalesSelection family={family} all={all} table={table} save={save} remove={remove} />}
      {notice && (
        <div className="ac-sales-notice" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
