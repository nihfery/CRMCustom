"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Maximize2, Play, X } from "lucide-react";
import { WorkspaceBlocks } from "./WorkspaceBlocks";
import { WorkflowNew } from "./WorkflowNew";
import { useWorkflowHeading } from "./workflow-heading";
import { useWorkflowWires } from "./workflow-wires";
import type { WorkspaceView } from "./catalog-types";
import { useLocalRecord } from "./DiscoveryShared";
import { defaultCanvas, fromAppTemplate, originalWorkflow, syncWorkflowList, workflowView, type AppWorkflow, type Workflow, type WorkflowStep } from "./workflow-model";
import options from "./workflow-options.json";
import "./workflows.css";

type FormKind = "step" | "rule" | "trigger" | "schedule" | "instructions" | "run";
type MenuKind = "step" | "rule" | "trigger" | "schedule" | "layout" | "zoom";
type Panel = { kind: FormKind; index?: number; initial?: string };
type Sample = typeof options.records[number];
const actions:Record<string,string> = options.actions;
const panelNames: Record<FormKind,string> = {step:"Step",rule:"Condition",trigger:"Trigger",schedule:"Schedule",instructions:"How Rune writes for this workflow",run:"Run workflow"};
const menuItems:Record<MenuKind,string[]>={
  step:["Create task","Email the signer","Post to Slack","Add a note","Notify in Inbox","Send webhook","Assign owner (round robin)","Set ticket priority","Move ticket to a queue"],
  rule:["Annual value >= $10,000","Auto-renew off","Plan is Enterprise","Days late >= 7","Invoice amount >= $1,000","Lead stage is Negotiation","Lead source is Referral","Ticket queue is Billing","Ticket priority is Urgent"],
  trigger:options.triggers,schedule:options.schedules,layout:["Full screen","Side drawer"],zoom:["Zoom in","Zoom out","Zoom to fit","50%","100%","125%"],
};

function sampleGroup(trigger: string) {
  return /invoice/i.test(trigger)?"invoices":/quote/i.test(trigger)?"quotes":/ticket/i.test(trigger)?"helpdesk":/lead/i.test(trigger)?"leads":/relationship/i.test(trigger)?"network":/contract|renewal/i.test(trigger)?"contracts":"customers";
}
function passes(rule: string, item:Sample) {
  const numeric = rule.match(/(?:amount|value|late)\s*(>=|>|<=|<|=)\s*\$?([\d,]+)/i);
  if (numeric) {
    const a=Number(/late/i.test(rule)?item.days:item.amount.replace(/[^0-9.]/g,"")), b=Number(numeric[2].replaceAll(",",""));
    return numeric[1]===">="?a>=b:numeric[1]===">"?a>b:numeric[1]==="<="?a<=b:numeric[1]==="<"?a<b:a===b;
  }
  if (/^plan is/i.test(rule)) {
    const plan=rule.split(" ").at(-1)?.toLowerCase();
    return /is not/i.test(rule)?item.kind.toLowerCase()!==plan:item.kind.toLowerCase()===plan;
  }
  if (/queue is billing/i.test(rule)) return item.queue==="Billing";
  if (/priority is urgent/i.test(rule)) return item.priority==="Urgent";
  if (/lead stage is negotiation/i.test(rule)) return item.state==="Negotiation";
  if (/lead source is referral/i.test(rule)) return item.source==="Referral";
  if (/auto-renew off/i.test(rule)) return /^manual/i.test(item.renewal);
  if (!rule.trim() || rule==="Runs for every match") return true;
  return (item.id+" "+item.customer+" "+item.title+" "+item.state).toLowerCase().includes(rule.toLowerCase());
}
function expanded(step:WorkflowStep,s:Sample) {
  const fields:Record<string,string>={customer:s.customer,contract:s.id,invoice:s.id,lead:s.id,quote:s.id,ticket:s.id,days:s.days,title:s.title,value:s.amount,amount:s.amount,owner:s.owner,assignee:s.owner,signer:s.signer||s.owner,plan:s.kind,renewals:"8",overdue:"5"};
  const detail=step.detail.replace(/\{(\w+)\}/g,(token,key:string)=>fields[key]||token);
  return step.action+(detail?" · "+detail:"");
}

function WorkflowPanel({panel,draft,close,apply,run}:{panel:Panel;draft:Workflow;close:()=>void;apply:(value:string,detail:string)=>void;run:(sample:Sample)=>void}) {
  const {kind,index}=panel;
  const existing=index===undefined?undefined:draft.steps[index];
  const initial=panel.initial??(kind==="step"?existing?.action??"Create task":kind==="rule"?draft.conditions[index??-1]??options.rules[0]:kind==="trigger"?draft.trigger:kind==="schedule"?draft.schedule:kind==="instructions"?draft.instructions:"");
  const [value,setValue]=useState(initial),[detail,setDetail]=useState(existing?.detail??actions[initial]??"");
  const records=options.records.filter(r=>r.group===sampleGroup(draft.trigger));
  const [sampleId,setSample]=useState(records[0]?.id??"");
  const sample=records.find(row=>row.id===sampleId);
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=modal.current;d?.showModal();return()=>d?.close();},[]);
  const title=kind==="step"||kind==="rule"?(index===undefined?"Add ":"Edit ")+panelNames[kind].toLowerCase():panelNames[kind];
  const choices=kind==="step"?Object.keys(actions):kind==="rule"?options.rules.filter(r=>r!=="Runs for every match"):kind==="trigger"?options.triggers:options.schedules;
  return <dialog ref={modal} className="ac-workflow-dialog" aria-label={title} onCancel={(e)=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <div><header><strong>{title}</strong><button type="button" aria-label="Close" onClick={close}><X size={16}/></button></header>
      {kind==="run"?<section><label>Sample record<select value={sampleId} onChange={e=>setSample(e.target.value)}>{records.map(s=><option key={s.id} value={s.id}>{s.customer} · {s.id}</option>)}</select></label>
        {sample&&<><p className="ac-wf-sample-title">{sample.title} · {sample.amount}</p><div className="ac-wf-preview"><h3>Conditions</h3>{draft.conditions.length?draft.conditions.map((rule,i)=><p key={i}><span>{passes(rule,sample)?"✓":"—"}</span>{rule}</p>):<p>Runs for every match</p>}
          <h3>Steps</h3>{draft.steps.map((s,i)=><p key={i}><span>{i+1}.</span>{expanded(s,sample)}</p>)}</div></>}
        <footer><button onClick={close}>Cancel</button><button className="primary" disabled={!sample||!draft.steps.length} onClick={()=>sample&&run(sample)}><Play size={14}/>Run now</button></footer></section>:
      <form onSubmit={e=>{e.preventDefault();if(value.trim())apply(value.trim(),detail.trim());}}>
        {kind==="instructions"?<label>Instructions<textarea autoFocus value={value} onChange={e=>setValue(e.target.value)} rows={6}/></label>:<label>{kind==="step"?"Action":panelNames[kind]}<input autoFocus list="ac-workflow-options" required value={value} onChange={e=>{const v=e.target.value;setValue(v);if(kind==="step"&&actions[v])setDetail(actions[v]);}}/><datalist id="ac-workflow-options">{[...new Set([initial,...choices])].filter(Boolean).map(v=><option key={v} value={v}/>)}</datalist></label>}
        {kind==="step"&&<label>Message or task details<textarea value={detail} rows={4} onChange={e=>setDetail(e.target.value)}/></label>}
        <footer><button type="button" onClick={close}>Cancel</button><button className="primary" type="submit">{index===undefined && (kind==="step" || kind==="rule")?title:"Save changes"}</button></footer>
      </form>}
    </div></dialog>;
}

export function WorkflowEditor({id,original,drawer=false}:{id:string;original:WorkspaceView;drawer?:boolean}) {
  if(id==="new")return <WorkflowNew sourceName={originalWorkflow(original).name}/>;
  return <WorkflowCanvasEditor key={id} id={id} original={original} drawer={drawer}/>;
}

function WorkflowCanvasEditor({id,original,drawer}:{id:string;original:WorkspaceView;drawer:boolean}) {
  const router=useRouter();
  const [drafts,store]=useLocalRecord<Workflow>("accordee.workflow.edits");
  const [templates]=useLocalRecord<AppWorkflow>("accordee.workflow.templates");
  const [statuses,setStatus]=useLocalRecord<boolean>("accordee.workflow.status");
  const plain=useMemo(()=>originalWorkflow(original),[original]);
  const tpl=templates[id];
  const isTemplate=!!tpl||/^WF-\d+$/.test(id);
  const blank=useMemo(()=>fromAppTemplate({title:"Untitled workflow",description:"",app:"Create task",trigger:"Contract is signed"}),[]);
  const stored=drafts[id]??(tpl?fromAppTemplate(tpl):isTemplate?{...blank,steps:[]}:plain);
  const draft=statuses[id]===undefined?stored:{...stored,active:statuses[id]};
  const [canvas,setCanvas]=useState(defaultCanvas);
  const [panel,setPanel]=useState<Panel|null>(null);
  const [menu,setMenu]=useState<{kind:MenuKind;x:number;y:number}|null>(null);
  const [notice,setNotice]=useState("");
  const wrapper=useRef<HTMLDivElement>(null);
  useWorkflowWires(wrapper,canvas);
  const gesture=useRef<{x:number;y:number;section:string;origin:{x:number;y:number};moved:boolean}|null>(null);
  const ignoreClick=useRef(false);
  function fitCanvas(){
    const element=wrapper.current?.querySelector<HTMLElement>("[data-wf-canvas]")?.parentElement;
    if(!element)return;
    const k=innerWidth<768?1:Math.max(.5,Math.min(1,Math.floor((element.clientWidth-32)/1180*20)/20));
    setCanvas(c=>({...c,x:0,y:0,zoom:k}));
  }
  useEffect(()=>{
    const root=wrapper.current?.querySelector<HTMLElement>("[data-wf-canvas]")?.parentElement;
    if(!root)return;
    const observer=new ResizeObserver(fitCanvas);observer.observe(root);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!menu)return;
    const onOutside=(e:globalThis.PointerEvent)=>{if(!(e.target instanceof Element)||!e.target.closest(".ac-workflow-menu"))setMenu(null);};
    const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenu(null);};
    document.addEventListener("pointerdown",onOutside);document.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("pointerdown",onOutside);document.removeEventListener("keydown",onKey);};
  },[menu]);
  function save(patch:Partial<Workflow>){
    const next={...draft,...patch};
    if(patch.active!==undefined)setStatus(id,patch.active);
    store(id,next);
    syncWorkflowList(id,next);
  }
  useEffect(()=>{
    if(!notice)return;
    const t=setTimeout(()=>setNotice(""),2200);return()=>clearTimeout(t);
  },[notice]);
  useWorkflowHeading(plain.name,draft.name,!drawer);
  const derived=workflowView(original,plain,draft,canvas,isTemplate);
  function apply(value:string,detail:string){
    if(!panel)return;
    const index=panel.index;
    if(panel.kind==="step") {
      const steps=[...draft.steps];
      if(index===undefined)steps.push({action:value,detail});else steps[index]={...steps[index],action:value,detail};
      save({steps});
    } else if(panel.kind==="rule"){
      const conditions=[...draft.conditions];if(index===undefined)conditions.push(value);else conditions[index]=value;save({conditions});
    } else if(panel.kind==="trigger")save({trigger:value,summary:value});
    else if(panel.kind==="schedule")save({schedule:value});
    else if(panel.kind==="instructions")save({instructions:value});
    setPanel(null);
  }
  function run(s:Sample){
    const matching=draft.conditions.every(c=>passes(c,s));
    const actions=matching?draft.steps.map(step=>expanded(step,s)):["No matching records"];
    const time=new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
    save({runs:[{time,input:s.customer+" "+s.id,actions},...draft.runs].slice(0,50)});setPanel(null);setNotice(matching?"Run complete":"Run complete · no matching records");
  }
  function openMenu(kind:MenuKind,button:HTMLElement) {
    const r=button.getBoundingClientRect(),height=menuItems[kind].length*30+10;
    setMenu({kind,x:Math.max(8,Math.min(innerWidth-246,r.left)),y:r.bottom+height+6>innerHeight?Math.max(8,r.top-height-5):r.bottom+5});
  }
  function command(kind:MenuKind,choice:string){
    setMenu(null);
    if(kind==="layout"){
      if(choice==="Side drawer"&&!drawer)router.push("/workflows?workflow="+encodeURIComponent(id));
      else if(choice==="Full screen"&&drawer)router.push("/workflows/"+encodeURIComponent(id));
    }else if(kind==="zoom"){
      if(choice==="Zoom to fit")fitCanvas();
      else setCanvas(c=>({...c,zoom:choice==="Zoom in"?Math.min(2,c.zoom+.1):choice==="Zoom out"?Math.max(.25,c.zoom-.1):parseInt(choice)/100}));
    }else if(kind==="trigger")save({trigger:choice,summary:choice});
    else if(kind==="schedule")save({schedule:choice});
    else if(kind==="rule")save({conditions:[...draft.conditions,choice]});
    else setPanel({kind:"step",initial:choice});
  }
  function click(event: MouseEvent<HTMLDivElement>) {
    event.stopPropagation();if(ignoreClick.current){ignoreClick.current=false;return;}
    const el=event.target instanceof Element?event.target:null;
    if (!el||el.closest("input,textarea,select"))return;
    const button=el.closest<HTMLElement>("button"), label=button?.getAttribute("aria-label")??"", text=button?.innerText.trim()??"", title=button?.getAttribute("title")??"";
    const section=el.closest<HTMLElement>("[data-wf-section]")?.dataset.wfSection??"";
    const row=el.closest<HTMLElement>("[data-wf-step],[data-wf-rule]");
    if(button?.dataset.wfRemoveStep!==undefined){save({steps:draft.steps.filter((_,i)=>i!==Number(button.dataset.wfRemoveStep))});return;}
    if(button?.dataset.wfRemoveRule!==undefined){save({conditions:draft.conditions.filter((_,i)=>i!==Number(button.dataset.wfRemoveRule))});return;}
    if(row?.dataset.wfStep!==undefined){setPanel({kind:"step",index:Number(row.dataset.wfStep)});return;}
    if(row?.dataset.wfRule!==undefined){setPanel({kind:"rule",index:Number(row.dataset.wfRule)});return;}
    if(!button)return;
    if(title.includes("click to fold")){setCanvas(c=>({...c,folded:c.folded.includes(section)?c.folded.filter(s=>s!==section):[...c.folded,section]}));return;}
    if(button.getAttribute("role")==="switch"||text==="Turn on"){save({active:!draft.active});return;}
    if(label==="Add step"||text==="Add step")openMenu("step",button);
    else if(text==="Add condition")openMenu("rule",button);
    else if(text==="Run now")setPanel({kind:"run"});
    else if(label.includes("details"))setCanvas(c=>({...c,details:!c.details}));
    else if(label==="Layout")openMenu("layout",button);
    else if(label.startsWith("Zoom,"))openMenu("zoom",button);
    else if(label.startsWith("Hand tool")||label.startsWith("Select"))setCanvas(c=>({...c,hand:label.startsWith("Hand")}));
    else if(label==="Tidy up"){setCanvas(defaultCanvas);fitCanvas();}
    else if(section==="When" && /^\d+$/.test(text))save({summary:draft.summary.replace(/\d+/,text)});
    else if(section==="When")openMenu("trigger",button);
    else if(section==="Schedule")openMenu("schedule",button);
    else if(section==="Instructions")setPanel({kind:"instructions"});
    else if(section==="Apps" && (title==="Connect"||title==="Disconnect")){
      const app=el.closest<HTMLElement>("[data-wf-app]")?.dataset.wfApp;
      if(app)save({connections:{...draft.connections,[app]:title==="Connect"}});
    }
  }
  function field(name:string,value:string){
    if(name==="Workflow name"&&value.trim()&&value!==draft.name)save({name:value.trim()});
    if(name==="Description"&&value!==draft.description)save({description:value});
    wrapper.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("[aria-label='"+name+"']").forEach(f=>{if(f.value!==value)f.value=value;});
  }
  function pointerDown(e:PointerEvent<HTMLDivElement>){
    const el=e.target instanceof Element?e.target:null;
    const header=el?.closest<HTMLElement>("button[title*='click to fold']");
    if(!el || !header && (!canvas.hand || !el.closest("[data-wf-canvas]") || el.closest("button,input,textarea,a")))return;
    const section=header?.closest<HTMLElement>("[data-wf-section]")?.dataset.wfSection??"";
    gesture.current={x:e.clientX,y:e.clientY,section,origin:section?canvas.positions[section]??{x:0,y:0}:{x:canvas.x,y:canvas.y},moved:false};
    (header??e.currentTarget).setPointerCapture(e.pointerId);
  }
  function pointerMove(e:PointerEvent<HTMLDivElement>){
    const g=gesture.current;if(!g)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.moved&&Math.abs(dx)+Math.abs(dy)<5)return;
    g.moved=true;const point={x:g.origin.x+dx/(g.section?canvas.zoom:1),y:g.origin.y+dy/(g.section?canvas.zoom:1)};
    setCanvas(c=>g.section?{...c,positions:{...c.positions,[g.section]:point}}:{...c,...point});
  }
  return <><div ref={wrapper} className="ac-crm-body ac-workflow" data-ac-rendered="" data-hand={canvas.hand} onClick={click}
    onBlur={e=>{const el=e.target;if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement){const label=el.getAttribute("aria-label");if(label==="Description"||label==="Workflow name")field(label,el.value);}}}
    onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>{ignoreClick.current=!!gesture.current?.moved;gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}}>
    <WorkspaceBlocks view={derived}/></div>
    {notice&&<div className="ac-wf-notice" role="status"><Check size={15}/>{notice}</div>}
    {menu&&<div role="menu" aria-label={menu.kind} className="ac-workflow-menu" style={{left:menu.x,top:menu.y}}>{menuItems[menu.kind].map(v=><button role="menuitem" key={v} onClick={()=>command(menu.kind,v)}>{v}</button>)}</div>}
    {panel&&<WorkflowPanel key={panel.kind+"-"+panel.index} panel={panel} draft={draft} close={()=>setPanel(null)} apply={apply} run={run}/>}
  </>;
}

export function WorkflowDrawer({id}:{id:string}) {
  const router=useRouter();
  const [content,setContent]=useState<WorkspaceView|null>(null);
  const [problem,setProblem]=useState(false);
  const files:Record<string,string>=options.files;
  const filename=files[id]??(/^WF-\d+$/.test(id)?files["WF-renewals"]:undefined);
  useEffect(()=>{
    if(!filename)return;
    const abort=new AbortController();
    fetch("/sites/accordee/views/"+filename,{signal:abort.signal}).then(r=>{
      if(!r.ok)throw Error();return r.json() as Promise<WorkspaceView>;
    }).then(setContent).catch(()=>{if(!abort.signal.aborted)setProblem(true);});
    return()=>abort.abort();
  },[filename]);
  return <aside className="ac-workflow-drawer" role="dialog" aria-label="Workflow"><header><Link href={"/workflows/"+encodeURIComponent(id)}><Maximize2 size={14}/>Full screen</Link><button aria-label="Close workflow" onClick={()=>router.push("/workflows")}><X size={16}/></button></header>
    {content?<WorkflowEditor key={id} id={id} original={content} drawer/>:<p>{problem||!filename?"Workflow not found":"Loading…"}</p>}</aside>;
}
