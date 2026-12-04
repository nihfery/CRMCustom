"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  Folder,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  ratingOptions,
  valuesFor,
  type Customer,
  type CustomerView,
} from "./customer-model";
import coordinates from "./customer-map-pins.json";

function logo(c: Customer) {
  return <span className={"ac-customer-logo mesh-" + c.mesh} />;
}
export function CustomerTags({ tags }: { tags: string[] }) {
  return (
    <span className="ac-customer-tags">
      {tags.map((tag) => (
        <small key={tag}>{tag}</small>
      ))}
    </span>
  );
}
export function CustomerRating({ customer }: { customer: Customer }) {
  return (
    <span className="ac-growth-pair">
      {customer.growth}
      <small data-rating={customer.rating}>{customer.rating}</small>
    </span>
  );
}
type ModeProps = {
  view: CustomerView;
  customers: Customer[];
  open: (id: string) => void;
  patch: (id: string, changes: Partial<Customer>) => void;
  group: (name: string) => void;
};

function CustomerMap({
  customers,
  open,
}: {
  customers: Customer[];
  open: ModeProps["open"];
}) {
  const [city, setCity] = useState(""),
    [zoom, setZoom] = useState(1),
    [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(
    null,
  );
  const cities = [
    ...new Set(
      customers.map((c) => c.location.split(",")[0].trim()).filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const list = (name: string) =>
    customers.filter((c) => c.location.split(",")[0].trim() === name);
  const changeZoom = (amount: number) =>
    setZoom((z) => Math.max(1, Math.min(5, z * amount)));
  function reset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setCity("");
  }
  return (
    <div className="ac-city-view">
      <aside>
        <strong>
          {cities.length} cities ·{" "}
          {new Set(customers.map((c) => valuesFor(c, "Country")[0])).size}{" "}
          countries
        </strong>
        {cities.map((name) => (
          <div key={name}>
            <button
              aria-expanded={name === city}
              onClick={() => setCity(city === name ? "" : name)}
            >
              {list(name)[0].location}
              <small>{list(name).length}</small>
            </button>
            {name === city &&
              list(name).map((c) => (
                <button
                  key={c.id}
                  className="ac-city-record"
                  onClick={() => open(c.id)}
                >
                  {logo(c)}
                  {c.name}
                </button>
              ))}
          </div>
        ))}
      </aside>
      <div className="ac-customer-map">
        <svg
          viewBox={coordinates.viewBox}
          role="img"
          aria-label={`Map of ${customers.length} customers in ${cities.length} cities`}
          onPointerDown={(e) => {
            if (
              e.target instanceof Element &&
              e.target.closest("[role=button]")
            )
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              px: e.clientX,
              py: e.clientY,
              x: offset.x,
              y: offset.y,
            };
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const s =
              Math.min(
                e.currentTarget.clientWidth / 1000,
                e.currentTarget.clientHeight / 500,
              ) || 1;
            setOffset({
              x: drag.current.x + (e.clientX - drag.current.px) / s,
              y: drag.current.y + (e.clientY - drag.current.py) / s,
            });
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <g
            transform={`translate(${offset.x + 500 * (1 - zoom)} ${offset.y + 250 * (1 - zoom)}) scale(${zoom})`}
          >
            <image
              href="/sites/accordee/customer-map.svg"
              width="1000"
              height="500"
            />
            {coordinates.pins
              .filter((p) => cities.includes(p.city))
              .map((pin) => (
                <g
                  key={pin.city}
                  transform={pin.transform}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    pin.city + ": " + list(pin.city).length + " customers"
                  }
                  onClick={() => setCity(city === pin.city ? "" : pin.city)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setCity(pin.city);
                    }
                  }}
                >
                  <circle
                    r={city === pin.city ? 10 : 8.2}
                    fill="var(--series-1)"
                    stroke="var(--ac-bg)"
                    strokeWidth="1.5"
                  />
                  <text
                    textAnchor="middle"
                    dy=".35em"
                    fontSize="8"
                    fill="white"
                  >
                    {list(pin.city).length}
                  </text>
                  <title>{pin.city}</title>
                </g>
              ))}
          </g>
        </svg>
        <div className="ac-map-tools">
          <button aria-label="Zoom in" onClick={() => changeZoom(1.35)}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => changeZoom(1 / 1.35)}>
            <Minus />
          </button>
          <button aria-label="Reset map" onClick={reset}>
            <RotateCcw />
          </button>
        </div>
        {city && (
          <div className="ac-city-detail">
            <button aria-label="Close city" onClick={() => setCity("")}>
              ×
            </button>
            <strong>{city}</strong>
            {list(city).map((c) => (
              <button key={c.id} onClick={() => open(c.id)}>
                {logo(c)}
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
export function CustomerModes({
  view,
  customers,
  open,
  patch,
  group,
}: ModeProps) {
  const [folder, setFolder] = useState(""),
    [collapsed, setCollapsed] = useState<string[]>([]);
  const kind = view.type;
  const field =
    kind === "Kanban"
      ? view.group === "Account owner"
        ? "Account owner"
        : "Rating"
      : kind === "Timeline"
        ? "Founded year"
        : view.group === "None"
          ? kind === "Folders"
            ? "Country"
            : "Tags"
          : view.group;
  const labels =
    field === "Rating"
      ? ratingOptions
      : [...new Set(customers.flatMap((c) => valuesFor(c, field)))].sort(
          (a, b) => a.localeCompare(b),
        );
  const members = (name: string) =>
    customers.filter((c) => valuesFor(c, field).includes(name));
  const drag = useRef("");
  const gallery = (c: Customer) => (
    <button className="ac-gallery-entry" key={c.id} onClick={() => open(c.id)}>
      {logo(c)}
      <strong>{c.name}</strong>
      <span>{c.location}</span>
      <CustomerTags tags={c.tags} />
      <div>
        <small>{c.employees}</small>
        <CustomerRating customer={c} />
      </div>
    </button>
  );
  const listRow = (c: Customer) => (
    <button
      className="ac-customer-list-row"
      key={c.id}
      onClick={() => open(c.id)}
    >
      {logo(c)}
      <span>
        <strong>{c.name}</strong>
        <CustomerTags tags={c.tags} />
      </span>
      <span>{c.founder}</span>
      <span>{c.accountOwner}</span>
      <CustomerRating customer={c} />
    </button>
  );
  if (kind === "Map") return <CustomerMap customers={customers} open={open} />;
  if (kind === "List")
    return (
      <div className="ac-cust-mode-scroll" role="region" aria-label="List View">
        <header className="ac-cust-list-head">
          <span>{customers.length} customers</span>
          <span>Primary contact</span>
          <span>Owner</span>
          <span>Growth</span>
        </header>
        {customers.map(listRow)}
      </div>
    );
  if (kind === "Gallery")
    return (
      <div className="ac-cust-mode-scroll" role="region" aria-label="Gallery">
        <div className="ac-customer-gallery">{customers.map(gallery)}</div>
      </div>
    );
  if (kind === "Kanban")
    return (
      <div className="ac-customer-kanban" role="region" aria-label="Kanban">
        <header>
          Group by{" "}
          <button
            aria-pressed={field === "Rating"}
            onClick={() => group("Rating")}
          >
            Rating
          </button>
          <button
            aria-pressed={field === "Account owner"}
            onClick={() => group("Account owner")}
          >
            Owner
          </button>
          <small>
            Drag a card to change its {field === "Rating" ? "rating" : "owner"}
          </small>
        </header>
        <div className="ac-kanban-lanes">
          {labels.map((label) => (
            <section
              key={label}
              aria-label={label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain") || drag.current;
                if (customers.some((c) => c.id === id))
                  patch(
                    id,
                    field === "Rating"
                      ? { rating: label }
                      : { accountOwner: label },
                  );
                drag.current = "";
              }}
            >
              <h3>
                {label}
                <small>{members(label).length}</small>
              </h3>
              {members(label).map((c) => (
                <button
                  key={c.id}
                  draggable
                  onDragStart={(e) => {
                    drag.current = c.id;
                    e.dataTransfer.setData("text/plain", c.id);
                  }}
                  onDragEnd={() => (drag.current = "")}
                  onClick={() => open(c.id)}
                >
                  {logo(c)}
                  <span>
                    <strong>{c.name}</strong>
                    <small>
                      {c.location} · {c.employees} employees
                    </small>
                  </span>
                  <span className="ac-client-card-footer">
                    <span>{c.growth}</span>
                    {c.accountOwner}
                  </span>
                </button>
              ))}
            </section>
          ))}
        </div>
      </div>
    );
  if (kind === "Folders")
    return (
      <div className="ac-cust-mode-scroll">
        <div className="ac-folder-crumb">
          <button onClick={() => setFolder("")}>
            {folder && <ChevronLeft size={15} />}All folders
          </button>{" "}
          · {folder || "by " + field.toLowerCase()}
        </div>
        {folder ? (
          members(folder).map(listRow)
        ) : (
          <div className="ac-customer-folders">
            {labels.map((label) => (
              <button key={label} onClick={() => setFolder(label)}>
                <Folder />
                <strong>{label}</strong>
                <small>
                  {members(label).length}{" "}
                  {members(label).length === 1 ? "customer" : "customers"}
                </small>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  return (
    <div
      className={
        "ac-cust-mode-scroll " + (kind === "Timeline" ? "ac-cust-timeline" : "")
      }
      role="region"
      aria-label={kind}
    >
      {labels.map((label) => (
        <section key={label}>
          <button
            className="ac-cust-group-heading"
            aria-expanded={!collapsed.includes(label)}
            onClick={() =>
              setCollapsed((old) =>
                old.includes(label)
                  ? old.filter((x) => x !== label)
                  : [...old, label],
              )
            }
          >
            <ChevronDown size={14} />
            {label}
            <small>
              {members(label).length}
              {kind === "Timeline" ? " founded" : ""}
            </small>
          </button>
          {!collapsed.includes(label) && members(label).map(listRow)}
        </section>
      ))}
    </div>
  );
}
