"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { ChevronDown, Ellipsis, Search, UserPlus, X } from "lucide-react";
import { WorkspaceBlocks, type TableControls } from "./WorkspaceBlocks";
import { useCustomers } from "./customer-model";
import { useLocalRecord } from "./DiscoveryShared";
import {
  RecordActivities,
  useRecordActivity,
  type Activity,
} from "./RecordActivities";
import { companies } from "./support-model";
import {
  readLocalRecords,
  type CollectionRows,
  type LocalRecord,
  type ViewPart,
  type WorkspaceView,
} from "./catalog-types";

type Person = {
  id: string;
  companyId: string;
  company: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  removed?: boolean;
};
type Props = {
  id?: string;
  view: WorkspaceView;
  rows: CollectionRows;
  table: TableControls;
  replacements: Parameters<typeof WorkspaceBlocks>[0]["replacements"];
  heading: (value: string) => void;
};
const people = new Map(
  companies.flatMap((c) =>
    c.contacts.map(
      (p) =>
        [
          p.href.split("/").at(-1) || "",
          {
            id: p.href.split("/").at(-1) || "",
            company: c.name,
            companyId: c.id,
            name: p.name,
            role: p.role,
            email: p.email,
            phone: "",
          },
        ] as const,
    ),
  ),
);
const blank: Person = {
  id: "",
  companyId: "",
  company: "",
  name: "",
  role: "",
  email: "",
  phone: "",
};
function fromLocal(r: LocalRecord): Person {
  return {
    id: r.id,
    company: r.fields.Company || "",
    companyId:
      r.fields["Customer ID"] ||
      companies.find((c) => c.name === r.fields.Company)?.id ||
      "",
    name: r.title,
    role: r.fields.Role || r.fields["Job title"] || "",
    email: r.fields.Email || "",
    phone: r.fields.Phone || "",
  };
}
function rowCells(p: Person) {
  return [
    "",
    "+",
    p.name + (p.role ? " · " + p.role : ""),
    p.company,
    "New",
    "No interactions yet",
    "—",
    "—",
    "—",
    "—",
    "Jane Moore",
    p.email || "—",
    p.phone || "—",
  ];
}
function updateLabels(view: WorkspaceView, before: Person, after: Person) {
  const values = new Map(
    [
      ["name", before.name, after.name],
      ["role", before.role, after.role],
      ["company", before.company, after.company],
      ["email", before.email, after.email],
      ["phone", before.phone, after.phone],
    ]
      .filter(([, v, n]) => v && v !== n)
      .map(([, v, n]) => [v, n]),
  );
  function walk(node: ViewPart): ViewPart {
    return typeof node === "string"
      ? (values.get(node) ?? node)
      : [node[0], ...(node.slice(1) as ViewPart[]).map(walk)];
  }
  return {
    ...view,
    body: view.body.map(walk),
    elements: view.elements.map((d) => {
      const href = d.props?.href;
      if (typeof href !== "string") return d;
      const target =
        href === "mailto:" + before.email
          ? "mailto:" + after.email
          : href === "tel:" + before.phone
            ? "tel:" + after.phone
            : href === "/customers/" + before.companyId
              ? "/customers/" + after.companyId
              : href;
      return target === href
        ? d
        : { ...d, props: { ...d.props, href: target } };
    }),
  };
}
export function NetworkWorkspace({
  id,
  view,
  rows,
  table,
  replacements,
  heading,
}: Props) {
  const router = useRouter(),
    { customers } = useCustomers();
  const [edits, saveEdit] = useLocalRecord<Person>(
    "accordee.network-fields.v2",
  );
  const [legacy, setLegacy] = useState<LocalRecord[]>([]);
  const [form, setForm] = useState<Person | null>(null),
    [choose, setChoose] = useState(false),
    [search, setSearch] = useState(""),
    [menu, setMenu] = useState<{ x: number; y: number } | null>(null),
    [remove, setRemove] = useState(false);
  const [size, setSize] = useState(420);
  const companiesList = [
    {
      id: "0",
      name: "Global Dynamics Corp",
      location: "San Francisco, California, United States of America",
      mesh: "g1",
    },
    ...customers,
  ];
  const base = people.get(id || "");
  const initial = base
    ? { ...base, phone: rows[base.id]?.[12] || "" }
    : undefined;
  const record =
    edits[id || ""] ||
    initial ||
    legacy.filter((r) => r.id === id).map(fromLocal)[0];
  const context = {
    id: record?.companyId || "",
    company: record?.company || "",
    person: record?.name || "",
    email: record?.email || "",
  };
  const activity = useRecordActivity(context);
  useEffect(() => {
    const f = requestAnimationFrame(() =>
      setLegacy(readLocalRecords("/network")),
    );
    return () => cancelAnimationFrame(f);
  }, []);
  useEffect(() => {
    if (id && record?.name) heading(record.name);
  }, [id, record?.name, heading]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (choose) setChoose(false);
        else if (form) setForm(null);
        else {
          setMenu(null);
          setRemove(false);
        }
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [choose, form]);
  useEffect(() => {
    const head = () => setMenu({ x: Math.max(8, innerWidth - 185), y: 88 });
    window.addEventListener("accordee:person-menu", head);
    return () => window.removeEventListener("accordee:person-menu", head);
  }, []);
  const newPeople = new Map(
    [...legacy.map(fromLocal), ...Object.values(edits)].map((person) => [
      person.id,
      person,
    ]),
  );
  function save(p: Person, deleted = false) {
    const max = Math.max(
      0,
      ...[...Object.keys(rows), ...newPeople.keys()]
        .filter((k) => k.startsWith("ct-" + p.companyId + "-"))
        .map((k) => Number(k.split("-").at(-1)) || 0),
    );
    const person = {
      ...p,
      id: p.id || "ct-" + p.companyId + "-" + (max + 1),
      removed: deleted,
    };
    const old = readLocalRecords("/network").filter((r) => r.id !== person.id);
    if (!deleted)
      old.unshift({
        id: person.id,
        title: person.name,
        fields: {
          Name: person.name,
          Company: person.company,
          "Customer ID": person.companyId,
          Role: person.role,
          Email: person.email,
          Phone: person.phone,
        },
      });
    localStorage.setItem("accordee.records:/network", JSON.stringify(old));
    setLegacy(old);
    saveEdit(person.id, person);
    setForm(null);
    setRemove(false);
    setMenu(null);
    if (deleted) router.push("/network");
    else if (!id) router.push("/network/" + person.id);
  }
  function edit(p: Person) {
    setForm({ ...p });
    setChoose(false);
    setSearch("");
    setMenu(null);
  }
  function act(e: MouseEvent<HTMLDivElement>) {
    const b =
      e.target instanceof Element
        ? e.target.closest<HTMLElement>("button,[role=menuitem],a")
        : null;
    if (!b) return;
    const label = (
      b.getAttribute("aria-label") ||
      b.innerText ||
      b.title
    ).trim();
    if (label === "Add person") {
      e.stopPropagation();
      edit(blank);
      return;
    }
    if (record && ["Meeting", "Task", "Note", "Email"].includes(label)) {
      e.stopPropagation();
      activity.start(label as Activity);
      return;
    }
    if (record && label === "More actions") {
      e.stopPropagation();
      const r = b.getBoundingClientRect();
      setMenu({
        x: Math.max(5, Math.min(innerWidth - 180, r.left)),
        y: r.bottom + 3,
      });
    }
  }
  const tableChanges = [...newPeople.values()].filter(
    (p) => !p.removed && (!people.has(p.id) || edits[p.id]),
  );
  const extras = tableChanges.map((p) => ({
    id: p.id,
    title: p.name,
    fields: {
      Company: p.company,
      Role: p.role,
      Email: p.email,
      Phone: p.phone,
    },
  }));
  const order = new Set(
    (table.order
      ? [...table.order]
      : [...Object.keys(rows), ...newPeople.keys()]
    ).filter((k) => !edits[k]?.removed),
  );
  const controls = {
    ...table,
    extras: extras.filter(
      (p) => !table.order || order.has(p.id) || !rows[p.id],
    ),
    extraCells: Object.fromEntries(
      tableChanges.map((p) => [p.id, rowCells(p)]),
    ),
    order,
  };
  const detailView =
    initial && record && edits[record.id]
      ? updateLabels(view, initial, record)
      : view;
  const suggestions = ["1", "24", "32", "37"]
    .map((k) => companiesList.find((c) => c.id === k))
    .filter((c) => !!c);
  const choices = companiesList.filter(
    (c) => !suggestions.some((s) => s.id === c.id),
  );
  const pick = (list: typeof companiesList) =>
    list
      .filter((c) =>
        (c.name + " " + c.location)
          .toLowerCase()
          .includes(search.toLowerCase()),
      )
      .map((c) => (
        <button
          role="option"
          aria-selected={form?.companyId === c.id}
          key={c.id}
          onClick={() => {
            if (form) setForm({ ...form, companyId: c.id, company: c.name });
            setChoose(false);
          }}
          type="button"
        >
          <span className={"ac-customer-logo mesh-" + c.mesh} />
          <span>
            {c.name}
            <small>{c.location}</small>
          </span>
        </button>
      ));
  return (
    <div className="ac-profile-wrap" onClick={act}>
      {!id ? (
        <WorkspaceBlocks
          view={view}
          table={controls}
          replacements={replacements}
        />
      ) : record?.removed || (!initial && !record) ? (
        <div className="ac-profile-unavailable">
          <h1>Person unavailable</h1>
          <Link href="/network">Back to Network</Link>
        </div>
      ) : initial ? (
        <WorkspaceBlocks
          view={detailView}
          table={table}
          replacements={replacements}
        />
      ) : (
        record && (
          <div className="ac-new-profile">
            <aside>
              <div className="ac-profile-brand">
                <h1>{record.name}</h1>
                <button aria-label="More actions">
                  <Ellipsis size={16} />
                </button>
              </div>
              <div className="ac-profile-pair">
                {record.role} ·{" "}
                <Link href={"/customers/" + record.companyId}>
                  {record.company}
                </Link>
              </div>
              <div className="ac-profile-actions">
                {["Email", "Meeting", "Note", "Task"].map((k) => (
                  <button key={k}>{k}</button>
                ))}
              </div>
              {[
                ["Email", record.email],
                ["Phone", record.phone],
                ["Owner", "Jane Moore"],
              ].map(([key, v]) => (
                <div className="ac-profile-pair" key={key}>
                  <span>{key}</span>
                  <strong>{v || "—"}</strong>
                </div>
              ))}
              <Link
                className="ac-profile-pair"
                href={"/network?map=" + record.companyId}
              >
                Show on the Network map
              </Link>
            </aside>
            <section className="ac-profile-content">
              <h2>Overview</h2>
              <h3>Linked records</h3>
              <Link href={"/customers/" + record.companyId}>
                {record.company}
              </Link>
            </section>
          </div>
        )
      )}
      {menu && record && (
        <>
          <div className="ac-board-menu-cover" onClick={() => setMenu(null)} />
          <div
            className="ac-board-menu"
            role="menu"
            style={{ left: menu.x, top: menu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button role="menuitem" onClick={() => edit(record)}>
              Edit person
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setRemove(true);
                setMenu(null);
              }}
            >
              Remove person
            </button>
          </div>
        </>
      )}
      {form && (
        <aside
          className="ac-person-form"
          role="dialog"
          aria-label={form.id ? "Edit person" : "Add person"}
          style={{ width: size }}
          onClick={(e) => e.stopPropagation()}
        >
          <span
            role="separator"
            aria-label="Resize drawer"
            className="ac-drawer-edge"
            onDoubleClick={() => setSize(420)}
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                setSize(Math.max(340, Math.min(780, innerWidth - e.clientX)));
            }}
          />
          <header>
            <UserPlus size={16} />
            <strong>{form.id ? "Edit person" : "Add person"}</strong>
            <button aria-label="Close" onClick={() => setForm(null)}>
              <X size={16} />
            </button>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (form.companyId && form.name.trim())
                save({ ...form, name: form.name.trim() });
            }}
          >
            <div>
              <label>Company</label>
              <button
                className="ac-person-picker"
                aria-expanded={choose}
                type="button"
                onClick={() => {
                  setChoose(!choose);
                  setSearch("");
                }}
              >
                {form.company || "Choose a customer"}
                <ChevronDown size={14} />
              </button>
              <p>They’re added as a contact at this customer.</p>
              {choose && (
                <div
                  className="ac-person-options"
                  role="listbox"
                  aria-label="Customers"
                >
                  <div>
                    <Search size={14} />
                    <input
                      autoFocus
                      value={search}
                      placeholder="Search customers…"
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <small>Suggested</small>
                  {pick(suggestions)}
                  <small>All customers</small>
                  {pick(choices)}
                </div>
              )}
              {(
                [
                  ["Name", "name", "e.g. Amara Whitfield", "text"],
                  ["Email", "email", "name@company.com", "email"],
                  ["Job title", "role", "e.g. Head of Operations", "text"],
                  ["Phone", "phone", "+1 (555) 010-0100", "tel"],
                ] as const
              ).map(([name, key, hint, t]) => (
                <label key={key}>
                  {name}
                  <input
                    type={t}
                    placeholder={hint}
                    value={form[key]}
                    required={key === "name"}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
            <footer>
              <button type="button" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button
                type="submit"
                className="ac-cust-primary"
                disabled={!form.name.trim() || !form.companyId}
              >
                {form.id ? "Save changes" : "Add person"}
              </button>
            </footer>
          </form>
        </aside>
      )}
      {remove && record && (
        <div
          className="ac-board-confirm"
          role="dialog"
          onClick={(e) => e.stopPropagation()}
        >
          <section>
            <h2>Remove {record.name}?</h2>
            <footer>
              <button onClick={() => setRemove(false)}>Cancel</button>
              <button onClick={() => save(record, true)}>Remove person</button>
            </footer>
          </section>
        </div>
      )}
      <RecordActivities context={context} activity={activity} />
    </div>
  );
}
