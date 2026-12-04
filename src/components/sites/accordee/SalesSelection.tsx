"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CalendarClock,
  ChevronDown,
  Copy,
  Download,
  Ellipsis,
  FileSignature,
  Mail,
  Star,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { downloadCsv } from "./catalog-types";
import { useCommStorage } from "./CommunicationShared";
import { applyMailDraft, mailSeed, type MailState } from "./mail-model";
import {
  addEvent,
  leadStages,
  money,
  publicToken,
  salesTeam,
  type Sale,
  type SalesFamily,
} from "./sales-model";
import { SalesDialog } from "./SalesQuoteDetail";
import type { TableControls } from "./WorkspaceBlocks";

interface Props {
  family: SalesFamily;
  all: Record<string, Sale | null>;
  table: TableControls;
  save: (r: Sale) => void;
  remove: (id: string) => void;
}
export function SalesSelection({ family, all, table, save, remove }: Props) {
  const router = useRouter(),
    [menu, open] = useState(""),
    [undo, setUndo] = useState<Sale[]>([]),
    [notice, setNotice] = useState("");
  const [, updateMail] = useCommStorage<MailState>("accordee-local:mailbox:v1", mailSeed);
  const ref = useRef<HTMLDivElement>(null);
  const chosen = table.selected.map((id) => all[id]).filter((s): s is Sale => s?.family === family);
  const clear = () => table.selected.forEach((id) => table.onSelect(id, false));
  useEffect(() => {
    if (!menu && !notice && !chosen.length) return;
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (menu) open("");
        else clear();
      }
    }
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !ref.current?.contains(e.target) && menu !== "delete") open("");
    }
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
    };
  });
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => {
      setNotice("");
      setUndo([]);
    }, 6500);
    return () => clearTimeout(timeout);
  }, [notice]);
  function finish(rows: Sale[], label: string) {
    setUndo(rows);
    setNotice(label);
    open("");
    clear();
  }
  function change(option: string) {
    const field: Record<string, string> = {
      Stage: "status",
      Status: "status",
      Owner: "owner",
      Billing: "billing",
    };
    for (const s of chosen) {
      const tags = new Set((s.document.tags || "").split(",").filter(Boolean));
      tags.add(option);
      const patch =
        menu === "Tag"
          ? { document: { ...s.document, tags: [...tags].join(",") } }
          : { [field[menu]]: option };
      save(addEvent(s, menu + " · " + option, patch));
    }
    finish(
      chosen,
      chosen.length + " " + (chosen.length === 1 ? family.slice(0, -1) : family) + " updated",
    );
  }
  function expire() {
    const matches = chosen.filter((s) => ["Sent", "Viewed"].includes(s.status));
    matches.forEach((s) => save(addEvent(s, "Quote expired", { status: "Expired" })));
    finish(matches, matches.length + " marked expired");
  }
  function remind() {
    const sent = chosen.filter((s) => ["Sent", "Viewed"].includes(s.status) && s.email);
    updateMail((box) =>
      sent.reduce(
        (data, s) =>
          applyMailDraft(
            data,
            {
              to: s.email,
              subject: "Reminder: " + s.title,
              body:
                "Hi " +
                s.contact +
                ",\n\nA reminder about your quote.\n\n" +
                location.origin +
                "/q/" +
                publicToken(s),
              attachments: [],
            },
            true,
            s.company,
          ),
        box,
      ),
    );
    sent.forEach((s) => save(addEvent(s, "Sent a reminder to " + s.contact)));
    finish([], "Reminder sent");
  }
  const variants: Record<string, string[]> = {
    Stage: leadStages.slice(0, 4),
    Status: ["Active", "Expiring", "Awaiting signature", "Draft", "Ended"],
    Owner: salesTeam,
    Billing: ["Monthly", "Quarterly", "Annual"],
    Tag: ["Hot", "Enterprise", "Upsell", "Partner"],
  };
  const toggler = (name: string, Icon = UserRound) => (
    <button
      aria-label={name}
      aria-expanded={menu === name}
      onClick={() => open(menu === name ? "" : name)}
    >
      <Icon size={13} />
      <span>{name}</span>
      <ChevronDown size={11} />
    </button>
  );
  if (!chosen.length && !notice) return null;
  return (
    <div className="ac-sale-selection-host" ref={ref} onClick={(e) => e.stopPropagation()}>
      {chosen.length > 0 && (
        <div className="ac-sale-selection" role="toolbar" aria-label={"Selected " + family}>
          <button title="Clear selection" aria-label="Clear selection" onClick={clear}>
            <strong>
              {chosen.length} {chosen.length === 1 ? family.slice(0, -1) : family} selected
            </strong>
            <X size={13} />
          </button>
          {family === "leads" && (
            <>
              {toggler("Stage", BadgeCheck)}
              {toggler("Owner")}
              {toggler("Tag", Tag)}
            </>
          )}
          {family === "contracts" && (
            <>
              {toggler("Status", FileSignature)}
              {toggler("Owner")}
              {toggler("Billing", CalendarClock)}
            </>
          )}
          {family === "quotes" && (
            <>
              <button
                aria-label="Send reminder"
                disabled={!chosen.some((s) => ["Sent", "Viewed"].includes(s.status))}
                onClick={remind}
              >
                <Mail size={13} />
                <span>Send reminder</span>
              </button>
              <button
                aria-label="Mark expired"
                disabled={!chosen.some((s) => ["Sent", "Viewed"].includes(s.status))}
                onClick={expire}
              >
                <CalendarClock size={13} />
                <span>Mark expired</span>
              </button>
            </>
          )}
          <button
            aria-label="Export"
            onClick={() =>
              downloadCsv(family, [
                ["ID", "Name", "Company", "Status", "Amount", "Owner"],
                ...chosen.map((s) => [s.id, s.title, s.company, s.status, money(s.total), s.owner]),
              ])
            }
          >
            <Download size={13} />
            <span>Export</span>
          </button>
          <button
            aria-label="Copy"
            onClick={() =>
              void navigator.clipboard
                ?.writeText(
                  chosen
                    .map((s) => s.title + "\t" + location.origin + "/" + family + "/" + s.id)
                    .join("\n"),
                )
                .then(() => setNotice("Copied"))
            }
          >
            <Copy size={13} />
          </button>
          {family === "contracts" && (
            <button
              aria-label="Add to favorites"
              onClick={() => {
                chosen.forEach((s) =>
                  save(
                    addEvent(s, "Added to favorites", { document: { ...s.document, favorite: "true" } }),
                  ),
                );
                finish(chosen, "Added to favorites");
              }}
            >
              <Star size={13} />
            </button>
          )}
          <button aria-label="Delete" className="danger" onClick={() => open("delete")}>
            <Trash2 size={13} />
          </button>
          {family === "contracts" && (
            <button aria-label="More actions" onClick={() => open(menu === "more" ? "" : "more")}>
              <Ellipsis size={14} />
            </button>
          )}
        </div>
      )}
      {variants[menu] && chosen.length > 0 && (
        <div className="ac-sale-select-pop" role="menu" aria-label={menu}>
          <small>
            {menu === "Stage" || menu === "Status" ? "Move to" : menu === "Tag" ? "Add tag" : menu}
          </small>
          {variants[menu].map((n) => (
            <button role="menuitem" key={n} onClick={() => change(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
      {menu === "more" && chosen.length > 0 && (
        <div className="ac-sale-select-pop" role="menu">
          <button
            onClick={() =>
              router.push(
                "/?ask=" + encodeURIComponent("Summarise " + chosen.map((s) => s.id).join(", ")),
              )
            }
          >
            Ask AI about these
          </button>
          <button
            onClick={() => {
              Object.values(all).forEach((s) => {
                if (s?.family === family) table.onSelect(s.id, true);
              });
              open("");
            }}
          >
            Select all {Object.values(all).filter((s) => s?.family === family).length}
          </button>
        </div>
      )}
      {menu === "delete" && chosen.length > 0 && (
        <SalesDialog
          title={
            "Delete " + chosen.length + " " + (chosen.length === 1 ? family.slice(0, -1) : family) + "?"
          }
          onClose={() => open("")}
        >
          <p>{chosen.map((s) => s.title).join(", ")}</p>
          <footer>
            <button onClick={() => open("")}>Cancel</button>
            <button
              onClick={() => {
                chosen.forEach((s) => remove(s.id));
                finish(chosen, "Deleted");
              }}
            >
              Delete
            </button>
          </footer>
        </SalesDialog>
      )}
      {notice && (
        <div className="ac-sale-select-notice" role="status">
          {notice}
          {undo.length > 0 && (
            <button
              onClick={() => {
                undo.forEach(save);
                setUndo([]);
                setNotice("");
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
