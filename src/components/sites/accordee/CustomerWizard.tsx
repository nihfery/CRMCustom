"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, Check, ChevronLeft, Globe, MapPin, X } from "lucide-react";
import { Avatar, avatarSrc, countries, staff } from "./shell-data";
import "./workspace-setup.css";
import "./customer-wizard.css";

const screens = [
  ["Add a company", "Start with its name, website and a logo colour."],
  ["Where are they based?", "Their home city and who founded them."],
  [
    "How big are they?",
    "A rough headcount helps agents size deals and outreach.",
  ],
  [
    "Tag and rate them",
    "Tags group companies in views; the rating shows account health.",
  ],
  [
    "Who owns the account?",
    "The owner gets tasks, reminders and renewal alerts.",
  ],
];
const sizes = [
  ["1-10", "Just getting started"],
  ["11-100", "Small team"],
  ["100-199", "Growing company"],
  ["200-500", "Mid-sized"],
  ["500-1000", "Large organisation"],
];
const levels = ["Excellent", "Good", "Normal", "Bad", "Very Bad"];
const tags = [
  "B2B",
  "B2C",
  "Animation",
  "Education",
  "Enterprise",
  "Pre-seed",
  "Seed",
];
const owners = staff
  .slice(0, 4)
  .map((p, i) => ({
    ...p,
    detail: [
      "You",
      "Account executive",
      "Customer success",
      "Enterprise sales",
    ][i],
  }));

function Bars({ level }: { level: number }) {
  return (
    <span className="ac-cw-bars" data-level={level} aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <i
          key={i}
          data-on={i < 5 - level || undefined}
          style={{ height: 6 + i * 2 }}
        />
      ))}
    </span>
  );
}
function Logo({ mesh }: { mesh: string }) {
  return (
    <i
      aria-hidden="true"
      className="ac-cw-logo"
      style={{ backgroundImage: `url("${avatarSrc(mesh)}")` }}
    />
  );
}
type PreviewProps = {
  step: number;
  mesh: string;
  name: string;
  website: string;
  place: string;
  founder: string;
  size: number;
  rating: number;
  chosenTags: string[];
  owner: number;
};
function Preview({
  step,
  mesh,
  name,
  website,
  place,
  founder,
  size,
  rating,
  chosenTags,
  owner,
}: PreviewProps) {
  const company = name.trim() || "Your company";
  if (step === 0)
    return (
      <div className="ac-cw-info ac-cw-card">
        <Logo mesh={mesh} />
        <h3>{company}</h3>
        <p>
          <Globe size={14} />
          {website.trim().replace(/^https?:\/\//i, "") || "website.com"}
        </p>
        <dl>
          {["Location", "Founder", "Employees", "Founded"].map((label, i) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {(i === 0 && place) || (i === 1 && founder) || (
                    <i style={{ width: [46, 38, 28, 34][i] + "cqw" }} />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  if (step === 1)
    return (
      <div className="ac-cw-map">
        <div className="ac-cw-marker">
          <i style={{ backgroundImage: `url("${avatarSrc(mesh)}")` }} />
        </div>
        <div className="ac-cw-card">
          <MapPin size={18} />
          <span>
            {company}
            <small>{place || "Somewhere in the world"}</small>
          </span>
        </div>
      </div>
    );
  if (step === 2)
    return (
      <div className="ac-cw-people-preview">
        <div className="ac-cw-headcount">
          {Array.from({ length: 36 }, (_, i) => (
            <i key={i}>
              {i < [4, 10, 18, 27, 36][size] && (
                <Avatar
                  file={"a" + String(((3 + i * 7) % 29) + 1).padStart(2, "0")}
                />
              )}
            </i>
          ))}
        </div>
        <div className="ac-cw-card">
          <strong>{sizes[size][0]}</strong>
          <small>{sizes[size][1]}</small>
        </div>
      </div>
    );
  if (step === 3)
    return (
      <div className="ac-cw-health">
        <div className="ac-cw-card">
          <header>
            <Logo mesh={mesh} />
            <span>{company}</span>
            <b data-level={rating}>{levels[rating]}</b>
          </header>
          <p>
            {(chosenTags.length ? chosenTags : ["B2B", "Enterprise"]).map(
              (tag, i) => (
                <span key={tag} data-hue={i % 4}>
                  {tag}
                </span>
              ),
            )}
          </p>
        </div>
        <div className="ac-cw-card">
          <Bars level={rating} />
          <span>
            Account health
            <small>
              {5 - rating} of 5 · {levels[rating]}
            </small>
          </span>
        </div>
      </div>
    );
  return (
    <div className="ac-cw-owner-preview ac-cw-card">
      <header>
        <Building2 size={14} /> Customers <span>5</span>
      </header>
      <div>
        <Logo mesh={mesh} />
        <span>
          {company}
          <small>{sizes[size][0]} people</small>
        </span>
        <Avatar file={owners[owner].avatar} />
      </div>
      {["g3", "g5", "g2", "g4"].map((g, i) => (
        <div key={g}>
          <Logo mesh={g} />
          <i />
          <Avatar file={staff[(i + 1) % staff.length].avatar} />
        </div>
      ))}
      <footer>
        <Avatar file={owners[owner].avatar} />
        {owner
          ? owners[owner].name.split(" ")[0] + " owns this account"
          : "You own this account"}
      </footer>
    </div>
  );
}

export function CustomerWizard({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (fields: Record<string, string>) => void;
}) {
  const [step, setStep] = useState(0),
    [name, setName] = useState(""),
    [mesh, setMesh] = useState("g1"),
    [website, setWebsite] = useState("");
  const [city, setCity] = useState(""),
    [country, setCountry] = useState(""),
    [founder, setFounder] = useState("");
  const [size, setSize] = useState(1),
    [chosenTags, setTags] = useState<string[]>([]),
    [rating, setRating] = useState(1),
    [owner, setOwner] = useState(0);
  const panel = useRef<HTMLElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    first = useRef<HTMLInputElement>(null);
  const title = screens[step][0],
    place = [city.trim(), country].filter(Boolean).join(", ");
  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key !== "Tab" || !panel.current) return;
      const focusable = Array.from(
        panel.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,select,[tabindex='0']",
        ),
      ).filter((el) => el.offsetParent !== null);
      if (e.shiftKey && document.activeElement === focusable[0]) {
        e.preventDefault();
        focusable.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === focusable.at(-1)) {
        e.preventDefault();
        focusable[0]?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [onClose]);
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
    if (step < 2) first.current?.focus();
  }, [step]);
  const advance = () => {
    if (!name.trim()) return;
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    onSave({
      Company: name.trim(),
      Location: place,
      Founder: founder.trim(),
      Employees: sizes[size][0],
      Website: website.trim(),
      Tags: chosenTags.join(", "),
      Rating: levels[rating],
      Owner: owners[owner].name,
      City: city.trim(),
      Country: country,
      Logo: mesh,
    });
  };
  return (
    <div className="ac-setup-layer ac-company-layer">
      <button
        className="ac-setup-underlay"
        aria-label="Dismiss company setup"
        onClick={onClose}
      />
      <section
        className="ac-setup ac-company-wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ac-cw-title"
        ref={panel}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ac-setup-preview ac-cw-preview" aria-hidden="true">
          <div
            className="ac-cw-glow"
            style={{ backgroundImage: `url("${avatarSrc(mesh)}")` }}
          />
          <Preview
            {...{
              step,
              mesh,
              name,
              website,
              place,
              founder,
              size,
              rating,
              chosenTags,
              owner,
            }}
          />
        </div>
        <form
          className="ac-setup-pane"
          onSubmit={(e) => {
            e.preventDefault();
            advance();
          }}
        >
          <header>
            <button
              aria-label="Back"
              type="button"
              disabled={step === 0}
              onClick={() => setStep((v) => v - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <div>
              {screens.map(([t], i) => (
                <i key={t} data-done={i <= step || undefined} />
              ))}
            </div>
            <span>{step + 1}/5</span>
            <button aria-label="Close" type="button" onClick={onClose}>
              <X size={15} />
            </button>
          </header>
          <div className="ac-setup-scroll" ref={scroll}>
            <h2 id="ac-cw-title">{title}</h2>
            <p>{screens[step][1]}</p>
            {step === 0 && (
              <>
                <div className="ac-setup-brand">
                  <Logo mesh={mesh} />
                  <div>
                    <strong>Logo colour</strong>
                    <div className="ac-setup-logos">
                      {["g1", "g2", "g3", "g4", "g5", "g6"].map((g) => (
                        <button
                          key={g}
                          type="button"
                          aria-label={"Logo colour " + g}
                          aria-pressed={mesh === g}
                          style={{ backgroundImage: `url("${avatarSrc(g)}")` }}
                          onClick={() => setMesh(g)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <label>
                  Company name
                  <input
                    ref={first}
                    placeholder="e.g. Northwind Analytics"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  Website
                  <span className="ac-setup-handle">
                    <Globe size={15} />
                    <input
                      aria-label="Website"
                      inputMode="url"
                      placeholder="northwind.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </span>
                </label>
              </>
            )}
            {step === 1 && (
              <>
                <div className="ac-cw-place">
                  <label>
                    City
                    <input
                      ref={first}
                      placeholder="Amsterdam"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                  <label>
                    Country
                    <select
                      aria-label="Country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    >
                      <option value="">Choose a country</option>
                      {countries.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Founder
                  <input
                    placeholder="Full name"
                    value={founder}
                    onChange={(e) => setFounder(e.target.value)}
                  />
                </label>
              </>
            )}
            {step === 2 && (
              <div
                className="ac-cw-choices"
                role="radiogroup"
                aria-label="Employees"
              >
                {sizes.map(([n, caption], i) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={i === size}
                    key={n}
                    onClick={() => setSize(i)}
                  >
                    <span>
                      {n} people<small>{caption}</small>
                    </span>
                    <i />
                  </button>
                ))}
              </div>
            )}
            {step === 3 && (
              <>
                <label>Tags</label>
                <div className="ac-cw-tags">
                  {tags.map((tag) => (
                    <button
                      type="button"
                      key={tag}
                      aria-pressed={chosenTags.includes(tag)}
                      onClick={() =>
                        setTags((v) =>
                          v.includes(tag)
                            ? v.filter((t) => t !== tag)
                            : [...v, tag],
                        )
                      }
                    >
                      {chosenTags.includes(tag) && <Check size={13} />} {tag}
                    </button>
                  ))}
                </div>
                <label>Rating</label>
                <div
                  role="radiogroup"
                  aria-label="Rating"
                  className="ac-cw-ratings"
                >
                  {levels.map((l, i) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={rating === i}
                      key={l}
                      onClick={() => setRating(i)}
                    >
                      <Bars level={i} />
                      {l}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 4 && (
              <div
                className="ac-cw-choices"
                role="radiogroup"
                aria-label="Owner"
              >
                {owners.map((p, i) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={owner === i}
                    key={p.name}
                    onClick={() => setOwner(i)}
                  >
                    <Avatar file={p.avatar} />
                    <span>
                      {p.name}
                      <small>{p.detail}</small>
                    </span>
                    <i />
                  </button>
                ))}
              </div>
            )}
          </div>
          <footer>
            <button
              type="submit"
              className="ac-shell-primary"
              disabled={!name.trim()}
            >
              {step === 4 ? "Add " + name.trim() : "Continue"}
            </button>
            {step > 0 && step < 4 && (
              <button type="button" onClick={advance}>
                Skip for now
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  );
}
