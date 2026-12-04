"use client";

import { ArrowLeft, Check, LockKeyhole, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { appName } from "@/lib/branding";
import { AgentMark, defaultAgents } from "./shared";
import { AppLogo, type AppPreferences, type AppRecord } from "./DiscoveryShared";

export type ConnectionStep = 1 | 2 | 3;
type Props = {
  app: AppRecord;
  preferences: AppPreferences;
  initialStep: ConnectionStep;
  onClose: () => void;
  onSave: (value: AppPreferences) => void;
};
const roles = ["CRM assistant", "Research & market intel", "Data & reporting", "Finance & billing", "Customer success"];

export function DiscoveryConnect({ app, preferences, initialStep, onClose, onSave }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<ConnectionStep>(initialStep);
  const [agents, setAgents] = useState(preferences.agents ?? ["rune"]);
  const [functions, setFunctions] = useState(preferences.functions ?? app.features.map(([name]) => name));
  const [readOnly, setReadOnly] = useState(preferences.readOnly ?? false);
  useEffect(() => {
    const el = modal.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const headings = [`Connect ${app.name}`, "Review what it can access", "Choose which agents can use it"];
  const descriptions = [
    `Sign in at ${new URL(app.site).hostname} and approve access. You can disconnect at any time.`,
    "Turn off anything agents shouldn't touch.",
    `Only the agents you pick can read from or act in ${app.name}.`,
  ];
  const toggle = (values: string[], key: string) => values.includes(key) ? values.filter((value) => value !== key) : [...values, key];

  return (
    <dialog className="ac-connect" ref={modal} aria-labelledby="ac-connect-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="ac-connect-art" aria-hidden="true">
        {step === 1 ? (
          <>
            <div className="ac-connect-logos"><div><AgentMark size={38} /><span>{appName}</span></div><LockKeyhole size={24} /><div><AppLogo app={app} large /><span>{app.name}</span></div></div>
            <span className="ac-connect-callout"><LockKeyhole size={15} /> Secure OAuth sign-in</span>
          </>
        ) : step === 2 ? (
          <div className="ac-connect-preview"><AppLogo app={app} large /><strong>{readOnly ? "Read only" : "Read & act"}</strong>
            {functions.map((item) => <span key={item}><Check size={15} />{item}</span>)}
          </div>
        ) : (
          <div className="ac-connect-preview"><AppLogo app={app} large />
            {defaultAgents.map((agent) => <span key={agent.id} className={agents.includes(agent.id) ? "" : "muted"}><AgentMark agent={agent} />{agent.name}</span>)}
            <strong>{agents.length} of 5 agents</strong>
          </div>
        )}
      </div>
      <div className="ac-connect-form">
        <header>
          {step > 1 && <button className="ac-detail-icon" aria-label="Back" onClick={() => setStep(step === 3 ? 2 : 1)}><ArrowLeft size={16} /></button>}
          <span className="ac-connect-progress">{[1, 2, 3].map((n) => <i key={n} data-done={n <= step} />)}</span>
          <span>{step}/3</span><button className="ac-detail-icon" aria-label="Close" onClick={onClose}><X size={15} /></button>
        </header>
        <div className="ac-connect-body">
          <h2 id="ac-connect-title">{headings[step - 1]}</h2><p>{descriptions[step - 1]}</p>
          {step === 1 && <>
            <div className="ac-connect-app"><AppLogo app={app} /><div><strong>{app.name}</strong><small>{app.purpose}</small></div></div>
            <label className="ac-connect-account">{app.name} account<input type="email" value="jane@locally.inc" readOnly /></label>
            <label className="ac-connect-option"><input type="checkbox" defaultChecked /><span>Import the last 12 months<small>Existing records show up right away; new ones sync every few minutes.</small></span></label>
            <p className="ac-connect-footnote"><LockKeyhole size={15} /> This connection uses the sample workspace.</p>
          </>}
          {step === 2 && <>
            <div className="ac-connect-modes">{["Read only", "Read & act"].map((label, i) => <button key={label} className={readOnly === (i === 0) ? "selected" : ""} onClick={() => setReadOnly(i === 0)}>{label}</button>)}</div>
            {app.features.map(([name, summary]) => <label key={name} className="ac-connect-option"><input type="checkbox" checked={functions.includes(name)} onChange={() => setFunctions(toggle(functions, name))} /><span>{name}<small>{summary}</small></span></label>)}
            <p>Agents ask before they change anything in {app.name}.</p>
          </>}
          {step === 3 && defaultAgents.map((agent, index) => <label className="ac-connect-option ac-connect-agent" key={agent.id}><AgentMark agent={agent} size={24} /><span>{agent.name}{index === 0 && <small className="ac-default-label">Default</small>}<small>{roles[index]}</small></span><input type="checkbox" checked={agents.includes(agent.id)} onChange={() => setAgents(toggle(agents, agent.id))} /></label>)}
        </div>
        <footer><button className="ac-connect-primary" onClick={() => {
          if (step < 3) { setStep(step === 1 ? 2 : 3); return; }
          onSave({ ...preferences, connected: true, agents, functions, readOnly }); onClose();
        }}>{step === 1 ? `Authorize ${app.name}` : step === 2 ? "Continue" : (preferences.connected ?? app.connected) ? "Save changes" : `Connect ${app.name}`}</button></footer>
      </div>
    </dialog>
  );
}
