import { partText, readLocalRecords, type ElementAttributes, type ElementDesign, type ViewElement, type ViewPart, type WorkspaceView } from "./catalog-types";

export type WorkflowStep = { action: string; detail: string; original?: number };
export type WorkflowRun = { time: string; input: string; actions: string[] };
export type Workflow = {
  name: string; description: string; active: boolean; trigger: string; summary: string;
  schedule: string; instructions: string; conditions: string[]; steps: WorkflowStep[];
  runs: WorkflowRun[]; connections: Record<string, boolean>;
};
export type AppWorkflow = { title: string; description: string; app: string; trigger: string; connected?:boolean };
export type WorkflowCanvas = { zoom: number; x: number; y: number; details: boolean; hand: boolean; folded: string[]; positions: Record<string, { x: number; y: number }> };
export const defaultCanvas: WorkflowCanvas = { zoom: 1, x: 0, y: 0, details: true, hand: false, folded: [], positions: {} };

function children(node: ViewElement): ViewPart[] { return node.slice(1) as ViewPart[]; }
function get(node: ViewPart | undefined, ...indices: number[]): ViewPart | undefined {
  for (const index of indices) { if (!Array.isArray(node)) return; node = children(node)[index]; }
  return node;
}
function value(node: ViewPart | undefined) { return node === undefined ? "" : partText(node); }
function find(nodes: ViewPart[], view: WorkspaceView, match: (design: ElementDesign, node: ViewElement) => boolean): ViewElement[] {
  return nodes.flatMap((node) => {
    if (typeof node === "string") return [];
    const design = view.elements[node[0]];
    return match(design, node) ? [node] : find(children(node), view, match);
  });
}
function sectionTitle(view: WorkspaceView, node: ViewElement) {
  const head = get(node, 0);
  if (!Array.isArray(head) || !String(view.elements[head[0]].props?.title ?? "").includes("click to fold")) return "";
  return value(get(head,1));
}
function rows(view: WorkspaceView, node?: ViewElement) {
  const table = node && get(node,1,0,0);
  return Array.isArray(table) ? children(table).filter((part): part is ViewElement => Array.isArray(part) && !!view.elements[part[0]].className?.includes("group/row")) : [];
}
export function originalWorkflow(view: WorkspaceView): Workflow {
  const sections = Object.fromEntries(find(view.body, view, (d,n) => d.tag === "section" && !!sectionTitle(view,n)).map((node) => [sectionTitle(view,node), node]));
  const details = Object.fromEntries(find(view.body, view, (d) => d.className === "contents").map((n) => [value(get(n,0)),value(get(n,1))]));
  const field = (label: string) => view.elements.find((e) => e.props?.["aria-label"] === label)?.props;
  const buttons = (s: string) => sections[s] ? find(children(sections[s]),view,(d) => d.tag === "button") : [];
  return {
    name: String(field("Workflow name")?.value ?? view.title), description: String(field("Description")?.defaultValue ?? ""),
    active: view.elements.find((e) => e.props?.role === "switch")?.props?.["aria-checked"] === "true",
    summary: details["Starts when"] ?? "", trigger: value(buttons("When")[1]) || details["Starts when"] || "",
    schedule: details.Checks || value(buttons("Schedule")[1]).split(" · ")[0], instructions: value(buttons("Instructions")[1]),
    conditions: rows(view,sections.If).map((n) => value(get(n,0))).filter((t) => t && !/^no conditions|^always|^runs for every match/i.test(t)),
    steps: rows(view,sections.Then).map((n,i) => ({ original:i, action:value(get(n,0,1,0,0)).replace(/^\d+\.\s*/,""), detail:value(get(n,0,1,0,1)) })),
    runs: [], connections: {},
  };
}
export function fromAppTemplate(template: AppWorkflow): Workflow {
  return { name: template.title, description: template.description, active:false, trigger:template.trigger, summary:template.trigger,
    schedule:"When it happens", instructions:"", conditions:[], steps:[{ action:template.app, detail:template.description },{ action:"Notify in Inbox",detail:"Notify the team when this step is complete." }],runs:[],connections:{[template.app]:!!template.connected} };
}
export function syncWorkflowList(id:string, workflow:Workflow) {
  if (!/^WF-\d+$/.test(id)) return;
  const entries=readLocalRecords("/workflows").filter((entry)=>entry.id!==id);
  entries.push({id,title:workflow.name,fields:{Workflow:workflow.name,Status:workflow.active?"On":"Paused",Trigger:workflow.summary,Schedule:workflow.schedule,Steps:String(workflow.steps.length),"Last run":workflow.runs[0]?.time??"Never",Owner:"Jane Moore"}});
  try { localStorage.setItem("accordee.records:/workflows",JSON.stringify(entries)); } catch { /* Keep the editor available when storage is full. */ }
}
export function nextWorkflowId(...sets:Record<string,unknown>[]) {
  return "WF-"+(1+Math.max(99,...sets.flatMap(set=>Object.keys(set).filter(id=>/^WF-\d+$/.test(id)).map(id=>Number(id.slice(3))))));
}

export function workflowView(original: WorkspaceView, seed: Workflow, draft: Workflow, canvas: WorkflowCanvas, isTemplate: boolean): WorkspaceView {
  const elements = [...original.elements];
  const make = (tag:string, className:string, items:ViewPart[], props?:ElementAttributes):ViewElement => [elements.push({tag,className,props})-1,...items];
  const customize = (node:ViewElement,items:ViewPart[],props?:ElementAttributes,classes?:string):ViewElement => {
    const d=elements[node[0]];
    return props || classes!==undefined ? make(d.tag,classes??d.className??"",items,{...d.props,...props}) : [node[0],...items];
  };
  const badge = draft.active ? "On" : "Paused";
  let oldRunCount = 0;
  const runSection = find(original.body, original, (d,n) => d.tag === "section" && sectionTitle(original,n) === "Recent runs")[0];
  if (!isTemplate && runSection) oldRunCount = Number(value(get(runSection,0,2))) || 0;
  const stepRow = (s:WorkflowStep, i:number) => make("div","ac-wf-row",[
    make("button","ac-wf-action",[make("span","ac-wf-action-icon",["→"]),make("span","",[make("span","",[String(i+1)+". "+s.action]),make("small","",[s.detail])])],{"data-wf-step":String(i),type:"button"}),
    make("button","ac-wf-remove",["×"],{"aria-label":"Remove","data-wf-remove-step":String(i),type:"button"})]);
  const ruleRow = (s:string,i:number) => make("div","ac-wf-row",[
    make("button","ac-wf-action",[make("span","ac-wf-action-icon",["◇"]),s],{"data-wf-rule":String(i),type:"button"}),
    make("button","ac-wf-remove",["×"],{"aria-label":"Remove","data-wf-remove-rule":String(i),type:"button"})]);
  function walk(node:ViewPart, section="", inheritedIndex?:number):ViewPart {
    if (typeof node==="string") {
      if (node===seed.name) return draft.name;
      if (node===seed.summary+" · "+seed.schedule) return draft.summary+" · "+draft.schedule;
      if (section==="Workflow" || !section) { if (node==="On" || node==="Paused") return badge; }
      if (section==="When" && node===seed.trigger) return draft.trigger;
      if (section==="Schedule" && node===seed.schedule) return draft.schedule;
      return node;
    }
    const d=original.elements[node[0]], cls=d.className??"", props=d.props??{}, kids=children(node);
    const type=d.tag==="section"?sectionTitle(original,node):"";
    if (type) {
      const position=canvas.positions[type];
      return customize(node,kids.map((c,i)=>i===1 && canvas.folded.includes(type) ? make("div","",[],{hidden:true}) : walk(c,type)),{"data-wf-section":type,...(position?{style:{transform:`translate(${position.x}px,${position.y}px)`}}:{})});
    }
    if (d.tag==="aside" && !canvas.details) return make("div","",[],{hidden:true});
    if (props["aria-label"]==="Checklist" && (draft.active!==seed.active||isTemplate)) {
      return customize(node,[kids[0],make("div","ac-wf-readiness",[draft.steps.length?draft.active?"Ready and running":"Ready to run":"Add a step to continue",...(!draft.active&&draft.steps.length?[make("button","ac-wf-connect",["Turn on"])]:[])])]);
    }
    if (cls.includes("origin-top") && cls.includes("grid-cols-")) {
      const base=props.style as Record<string,string>|undefined;
      const transform=`translate(calc(-50% + ${canvas.x}px), ${canvas.y}px) scale(${canvas.zoom})`;
      const style={...base,...(canvas.zoom!==1||canvas.x||canvas.y?{ transform }:{})};
      return customize(node,[make("svg","ac-wf-wires",[],{"aria-hidden":"true"}),...kids.map((c)=>walk(c,section))],{"data-wf-canvas":"",style});
    }
    if (d.tag==="input" && props["aria-label"]==="Workflow name") return customize(node,[],{value:draft.name});
    if (d.tag==="textarea" && props["aria-label"]==="Description") return customize(node,[],{defaultValue:draft.description});
    if (props.role==="switch") return customize(node,kids,{ "aria-checked":String(draft.active), "data-wf-on":String(draft.active) });
    if (props["aria-label"]==="Hide details") return customize(node,kids,{"aria-label":canvas.details?"Hide details":"Show details"});
    if (String(props["aria-label"]??"").startsWith("Zoom,")) {
      const amount=Math.round(canvas.zoom*100)+"%";
      return customize(node,kids.map(k=>Array.isArray(k)&&/^\d+%$/.test(value(k))?customize(k,[amount]):k),{"aria-label":"Zoom, "+amount});
    }
    if (cls==="contents" && value(get(node,0))) {
      const label=value(get(node,0)), val=get(node,1);
      const values: Record<string,string>={ Status:badge,"Starts when":draft.summary,Checks:draft.schedule,Rules:String(draft.conditions.length),Steps:String(draft.steps.length),Runs:String(oldRunCount+draft.runs.length) };
      if (draft.runs.length) values["Last run"]=draft.runs[0].time;
      if (isTemplate && !draft.runs.length) values["Last run"]="Never";
      if (values[label]!==undefined && Array.isArray(val)) return customize(node,[kids[0],customize(val,[values[label]])]);
    }
    if (cls.includes("divide-y") && (section==="Then" || section==="If")) {
      const last=kids.at(-1);
      const existing=kids.filter((k):k is ViewElement=>Array.isArray(k)&&!!original.elements[k[0]].className?.includes("group/row"));
      const items=section==="Then"?draft.steps.map((step,i)=>{
        const source=step.original===undefined?undefined:seed.steps[step.original], row=step.original===undefined?undefined:existing[step.original];
        return row && source?.action===step.action && source.detail===step.detail && step.original===i ? customize(row,children(row).map(c=>walk(c,section,i)),{"data-wf-step":String(i)}) : stepRow(step,i);
      }):draft.conditions.map((rule,i)=>existing[i] && seed.conditions[i]===rule?customize(existing[i],children(existing[i]).map(c=>walk(c,section,i)),{"data-wf-rule":String(i)}):ruleRow(rule,i));
      if (section==="If" && !draft.conditions.length) items.push(make("div","ac-wf-run",["Runs for every match"]));
      if (last!==undefined) items.push(walk(last,section) as ViewElement);
      return customize(node,items);
    }
    if (section==="Recent runs" && cls.includes("divide-y")) {
      const runs=draft.runs.map(run=>make("div","ac-wf-run",[make("strong","",[run.time+" · Manual · "+run.input]),...run.actions.map(action=>make("p","",[action]))]));
      return customize(node,[...runs,...(isTemplate?[]:kids)]);
    }
    if (section==="Recent runs" && cls.includes("inline-flex h-5")) return customize(node,[String(oldRunCount+draft.runs.length)]);
    if (section==="If" && cls.includes("inline-flex h-5")) return customize(node,[draft.conditions.length ? draft.conditions.length+" "+(draft.conditions.length===1?"rule":"rules"):"Always"]);
    if (section==="Instructions" && d.tag==="button" && !props.title) return customize(node,[draft.instructions||"Add instructions"]);
    if (isTemplate && section==="Apps" && cls.includes("divide-y")) {
      const apps=Object.keys(draft.connections);
      return customize(node, apps.map(app=>make("div","ac-wf-app-row",[app,make("button","ac-wf-connect",[draft.connections[app]?"Connected":"Connect"],{title:draft.connections[app]?"Disconnect":"Connect","data-wf-app":app})])));
    }
    if (section==="When" && isTemplate && cls.includes("group/row") && !value(node).includes(seed.trigger)) return make("div","",[],{hidden:true});
    if (section==="Schedule" && cls.includes("group/row") && value(node).startsWith("cron ") && seed.schedule!==draft.schedule) return make("div","",[],{hidden:true});
    if (section==="Apps" && d.tag==="div" && kids.some(k=>Array.isArray(k) && ["Connect","Disconnect"].includes(String(original.elements[k[0]].props?.title)))) {
      const title=value(kids[1]), manual=draft.connections[title];
      if (manual!==undefined) return customize(node,[...kids.slice(0,2), make("button","ac-wf-connect",[manual?"Connected":"Connect"],{title:manual?"Disconnect":"Connect","data-wf-app":title})]);
      return customize(node,kids.map(k=>walk(k,section)),{"data-wf-app":title});
    }
    if (inheritedIndex!==undefined && props["aria-label"]==="Remove") return customize(node,kids,{[section==="Then"?"data-wf-remove-step":"data-wf-remove-rule"]:String(inheritedIndex)});
    return customize(node,kids.map(c=>walk(c,section,inheritedIndex)));
  }
  return {...original,elements,body:original.body.map(n=>walk(n))};
}
