"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, SlidersHorizontal, X } from "lucide-react";
import { AgentMark, defaultAgents, type Agent } from "./shared";
import "./agent-editor.css";

const models = [
  ["Auto", "Picks the right model for each request"], ["Fast", "Quick answers and simple lookups"],
  ["Balanced", "Good for most drafting and summaries"], ["Deep reasoning", "Slower; for analysis and multi-step work"],
];
const skills = ["Summarise contracts", "Draft emails", "Create tasks", "Chase invoices", "Research the web", "Analyse data & charts", "Update records", "Book meetings"];
const context = [
  ["Customers & people", "Companies, people and their history"], ["Contracts & tasks", "Deals, renewals and open tasks"],
  ["Balances & transactions", "Invoices, balances and payments"], ["Messages & notes", "Conversations and internal notes"],
];
const tones = [["Friendly", "Warm and personal"], ["Concise", "Short and to the point"], ["Formal", "Polished and professional"]];
const colors = ["rune", "aether", "syntax", "theo", "clara", "amber", "green", "slate"];
const stepLabels = [
  ["Create your agent", "Give it a name, a job and a colour. You can change them later."],
  ["Pick a model", "Faster models answer quickly; deeper ones think things through."],
  ["What can it do?", "Turn on the skills it's allowed to use."],
  ["What can it read?", "Choose the parts of the workspace it can see."],
  ["How should it write?", "Set the tone and anything it should always follow."],
];

export function AgentEditor({ existing, onClose, onSave }: { existing?: Agent; onClose: () => void; onSave: (agent: Agent) => void }) {
  const [draft, setDraft] = useState<Agent>(() => ({
    id: "", name: "", color: "amber", role: "", model: "Auto", tone: "Friendly",
    skills: existing ? skills : skills.slice(0, 3), context: context.map(([name]) => name), ...existing,
  }));
  const [step, go] = useState(0);
  const [knowledge, setKnowledge] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const builtIn = defaultAgents.some((item) => item.id === existing?.id);
  useEffect(() => {
    const trigger = document.activeElement;
    dialog.current?.focus();
    function keys(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "Tab") {
        const list = dialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),textarea,[tabindex='0']");
        if (!list?.length) return;
        if (event.shiftKey && document.activeElement === list[0]) { event.preventDefault(); list[list.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === list[list.length - 1]) { event.preventDefault(); list[0].focus(); }
      }
    }
    window.addEventListener("keydown", keys);
    return () => { window.removeEventListener("keydown", keys); if (trigger instanceof HTMLElement) trigger.focus(); };
  }, [onClose]);
  function update<K extends keyof Agent>(field: K, value: Agent[K]) { setDraft((current) => ({ ...current, [field]: value })); }
  function toggle(field: "context" | "skills", name: string) {
    const list = draft[field] ?? [];
    update(field, list.includes(name) ? list.filter((x) => x !== name) : [...list, name]);
  }
  function save() {
    if (!draft.name.trim()) return;
    onSave({ ...draft, name: draft.name.trim(), id: draft.id || crypto.randomUUID(), instructions: [knowledge, draft.instructions].filter(Boolean).join("\n") });
  }
  const choose = (field: "model" | "tone", items: string[][]) => <div className="ac-editor-choices">
    {items.map(([name, detail]) => <button key={name} type="button" aria-pressed={draft[field] === name} onClick={() => update(field, name)}>
      <span>{name}{draft[field] === name && <Check size={13} />}</span><small>{detail}</small>
    </button>)}</div>;
  const appearance = <div className="ac-editor-color"><span>Colour</span><div>{colors.map((color) => <button key={color} title={color} aria-label={color} aria-pressed={color === draft.color} disabled={builtIn} onClick={() => update("color", color)} className={`ac-color-${color}`} />)}</div></div>;
  const identity = <><label>Name<input placeholder="e.g. Nova" disabled={builtIn} value={draft.name} onChange={(e) => update("name", e.target.value)} /></label><label>Role<input placeholder="e.g. Renewals & upsell" disabled={builtIn} value={draft.role ?? ""} onChange={(e) => update("role", e.target.value)} /></label></>;
  const abilities = <div className="ac-editor-pills">{skills.map((name) => <button type="button" key={name} aria-pressed={draft.skills?.includes(name)} onClick={() => toggle("skills", name)}>{draft.skills?.includes(name) && <Check size={12} />}{name}</button>)}</div>;
  const permissions = <div className="ac-editor-choices">{context.map(([name, hint]) => <button key={name} aria-pressed={draft.context?.includes(name)} onClick={() => toggle("context", name)}><span>{name}{draft.context?.includes(name) && <Check size={14} />}</span>{!existing && <small>{hint}</small>}</button>)}</div>;
  const instructions = <label>Instructions<textarea value={draft.instructions ?? ""} placeholder="How this agent should work" onChange={(e) => update("instructions", e.target.value)} /></label>;
  if (existing) return <div className="ac-agent-sheet" role="dialog" aria-label={existing.name + " settings"} ref={dialog} tabIndex={-1}>
    <div className="ac-editor-bar"><SlidersHorizontal size={15} /> {existing.name} settings<button aria-label="Close" onClick={onClose}><X size={16} /></button></div>
    <div className="ac-editor-scroll"><div className="ac-editor-summary"><AgentMark agent={draft} size={32} /><span>{draft.name}<small>{draft.role}</small></span></div>
      {identity}{appearance}<section><h3>Model</h3>{choose("model", models)}</section><section><h3>Skills <span>{draft.skills?.length} on</span></h3>{abilities}</section>
      <section><h3>Context</h3><small>What it can read in the workspace</small>{permissions}</section><section><h3>Tone</h3>{choose("tone", tones)}</section>{instructions}
    </div><footer><small>{builtIn ? "Built-in agents keep their name and colour" : draft.name}</small><button onClick={onClose}>Cancel</button><button className="ac-editor-save" onClick={save}>Save changes</button></footer>
  </div>;
  return <div className="ac-wizard-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="ac-wizard" role="dialog" aria-modal="true" aria-label="Create your agent" ref={dialog} tabIndex={-1}>
      <div className="ac-wizard-illustration">
        <div className="ac-wizard-symbol"><AgentMark size={86} agent={draft} /></div>
        <div className="ac-wizard-name">{draft.name || "Your agent"}<small>{step === 1 ? draft.model : step === 2 ? draft.skills?.join(" · ") : step === 3 ? draft.context?.join(" · ") : step === 4 ? draft.tone : draft.role || "What it helps with"}</small></div>
      </div>
      <div className="ac-wizard-form"><div className="ac-wizard-progress">{step > 0 && <button aria-label="Back" onClick={() => go(step - 1)}><ArrowLeft size={15} /></button>}
        <div>{stepLabels.map(([name], i) => <span key={name} data-done={i <= step} />)}</div><span>{step + 1}/5</span><button onClick={onClose} aria-label="Close"><X size={16} /></button>
      </div><div className="ac-wizard-fields"><h2>{stepLabels[step][0]}</h2><p>{stepLabels[step][1]}</p>
        {step === 0 && <><div className="ac-editor-palette"><AgentMark agent={draft} size={42} />{appearance}</div>{identity}</>}
        {step === 1 && choose("model", models)}
        {step === 2 && <>{abilities}<small>{draft.skills?.length} of 8 on. It always asks before sending anything.</small></>}
        {step === 3 && <>{permissions}<label>Anything it should always know<textarea value={knowledge} onChange={(e) => setKnowledge(e.target.value)} /></label></>}
        {step === 4 && <>{choose("tone", tones)}{instructions}</>}
      </div><button className="ac-wizard-next" disabled={!draft.name.trim()} onClick={() => step === 4 ? save() : go(step + 1)}>{step === 4 ? `Create ${draft.name}` : "Continue"}</button></div>
    </div>
  </div>;
}
