"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, X } from "lucide-react";
import { WorkspaceShell } from "./WorkspaceShell";
import { SettingsFrame } from "./SettingsFrame";
import { openSharedWorkspace } from "./shell-data";
import { CustomerWizard } from "./CustomerWizard";
import { ChatComposer } from "./ChatComposer";
import { AppLibrary } from "./AppLibrary";
import { WorkflowDrawer } from "./WorkflowEditor";
import { WorkflowTable } from "./WorkflowTable";
import { Memory } from "./Memory";
import { addHistory, readHistory } from "./AgentHome";
import { defaultAgents, type ChatRequest } from "./shared";
import { useEnabledAgents } from "./settings-agents";
import { WorkspaceBlocks, type TableControls } from "./WorkspaceBlocks";
import { SalesWorkspace } from "./SalesWorkspace";
import { CustomerProfile } from "./CustomerProfile";
import { NetworkWorkspace } from "./NetworkWorkspace";
import { filterGroup, matchingRecords, type RecordFilter } from "./record-filters";
import { PanelTools, useMapControls, usePanelFields } from "./LocalPanelTools";
import { controlKey, downloadCsv, partText, readLocalRecords, recordLocation, type CollectionRows, type LocalRecord, type RouteDescription, type ViewState, type WorkspaceView, type ViewPart } from "./catalog-types";
import "./crm.css";

export type ModuleProps = {
  path: string; route: RouteDescription; original: WorkspaceView;
  query: Record<string, string>; queryState?: ViewState; rows: CollectionRows; customerName?: string;
  children?: ReactNode;
};
type Form = { name: string; fields: string[]; editing?: LocalRecord };
type PanelRecord = { id: string; title: string; fields: Record<string, string> };

function findParts(view: WorkspaceView, tag: string) {
  const results: ViewPart[] = [];
  function visit(part: ViewPart) {
    if (typeof part === "string") return;
    if (view.elements[part[0]].tag === tag) results.push(part);
    else (part.slice(1) as ViewPart[]).forEach(visit);
  }
  view.body.forEach(visit);
  return results;
}
function domName(element: HTMLElement) {
  return (element.innerText || element.getAttribute("aria-label") || element.title || "").trim().replace(/\s+/g, " ");
}
function fieldName(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, index: number) {
  return field.name || field.getAttribute("aria-label") || field.closest("label")?.innerText.trim().split("\n")[0] || field.getAttribute("placeholder") || `Field ${index + 1}`;
}
const newForms: Record<string, string[]> = {
  "/leads": ["Company", "Contact", "Stage", "Value", "Expected close", "Next step"],
  "/customers": ["Company", "Location", "Founder", "Employees", "Website", "Email"],
  "/quotes": ["Title", "Customer", "Status", "Total", "Valid until"],
  "/contracts": ["Contract", "Customer", "Status", "Annual value", "Start", "Renewal"],
  "/network": ["Name", "Company", "Role", "Email", "Phone"],
  "/invoices": ["Customer", "Invoice", "Amount", "Issued", "Due"],
  "/helpdesk": ["Subject", "Customer", "Requester", "Priority", "Status"],
  "/tasks": ["Task", "Company", "Linked to", "Due", "Owner"],
  "/documents": ["Document", "Company", "Description"],
  "/notes": ["Title", "Company", "Content"],
  "/workflows": ["Workflow", "Trigger", "Schedule", "Steps"],
};

function FieldEditor({ form, onCancel, onSave }: {form: Form; onCancel: () => void; onSave: (fields: Record<string,string>) => void}) {
  return <div className="ac-crm-shade" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}><form role="dialog" aria-label={form.name} className="ac-crm-form" onSubmit={(e) => {
    e.preventDefault(); onSave(Object.fromEntries([...new FormData(e.currentTarget)].map(([key, value]) => [key, String(value)])));
  }}><header>{form.name}<button type="button" aria-label="Close" onClick={onCancel}><X size={16}/></button></header><div className="ac-crm-fields">{form.fields.map((label, i) => <label key={label}>{label}{/content|description|steps|message|note/i.test(label) ? <textarea name={label} defaultValue={form.editing?.fields[label] ?? ""} /> : <input autoFocus={i===0} required={i===0} name={label} defaultValue={form.editing?.fields[label] ?? ""} />}</label>)}</div><footer><button type="button" onClick={onCancel}>Cancel</button><button className="ac-crm-primary" type="submit">{form.editing ? "Save changes" : form.name}</button></footer></form></div>;
}

export function CrmModule({path,route,original,query,queryState,rows,customerName,children}:ModuleProps) {
  const router=useRouter();
  const agents=useEnabledAgents();
  const base = "/" + path.split("/")[1];
  const [view,setView]=useState(original);
  const [cards,setCards]=useState<Record<string,WorkspaceView>>({});
  const [regions,setRegions]=useState<Partial<Record<"aside"|"section",WorkspaceView>>>({});
  const [sheet,setSheet]=useState<{view:WorkspaceView; label:string} | null>(null);
  const [panelMenu,setPanelMenu]=useState<{mode:string;rect:DOMRect}|null>(null);
  const [panelWidth,setPanelWidth]=useState("Side drawer");
  const [detailsHidden,setDetailsHidden]=useState(false);
  const [form,setForm]=useState<Form|null>(null);
  const [newCompany,setNewCompany]=useState(false);
  const [record,setRecord]=useState<PanelRecord|null>(null);
  const [list,setList]=useState<LocalRecord[]>([]);
  const [filter,setFilter]=useState(customerName ?? "");
  const [find,setFind]=useState(false);
  const [sort,setSort]=useState<TableControls["sort"]>(null);
  const [hidden,setHidden]=useState<number[]>([]);
  const [chooseColumns,setChooseColumns]=useState(false);
  const [selected,setSelected]=useState<string[]>([]);
  const [filterIds,setFilterIds]=useState<Set<string>>();
  const [choices,setChoices]=useState<RecordFilter[]>([]);
  const [notice,setNotice]=useState("");
  const [quickAgent,setQuickAgent]=useState(defaultAgents[0]);
  const [chat,setChat]=useState<ChatRequest|null>(null);
  const [customTitles,setTitles]=useState<string[]>([]);
  const [recordHeading,setRecordHeading]=useState("");
  const main=useRef<HTMLDivElement>(null);
  const overlay=useRef<HTMLDivElement>(null);
  const version=useRef(0);
  const serial=useRef(0);
  const columns=findParts(original,"th").map(partText);
  const cache=useRef(new Map<string,WorkspaceView>());
  const states=route.states??{};
  const isSettings=path.startsWith("/settings");
  const prefsKey="accordee.fields:"+path;
  useEffect(() => {
    if (path === "/home" && query.workspace) openSharedWorkspace(query.workspace);
  }, [path, query.workspace]);
  const recordKey="accordee.document:"+path+"?"+new URLSearchParams(query).toString();
  const setMapZoom=useMapControls(main,view);
  usePanelFields(overlay,sheet?.view,recordKey,Boolean(query.note||query.open||query.record));
  const closeMenu=useCallback(()=>setPanelMenu(null),[]);
  function closeSheet(){
    setPanelMenu(null);setSheet(null);setForm(null);
    if(query.open||query.note||query.record)router.replace(path);
  }
  function findState(names:string[]){
    const entries=Object.entries(states);
    for(const name of names) {
      const hit=entries.find(([key])=>key===name)??entries.find(([key])=>controlKey(key)===controlKey(name));
      if(hit)return { label:hit[0], ...hit[1] };
    }
  }
  const changeView=useCallback(async (state:ViewState,label:string) => {
    const current=++version.current;
    let next=cache.current.get(state.file);
    try{
      if(!next) {
        const [file, entry] = state.file.split("#");
        const response=await fetch("/sites/accordee/views/"+encodeURIComponent(file));
        if(!response.ok)throw Error("View unavailable");
        if (entry) {
          const group = await response.json() as Record<string, WorkspaceView>;
          for (const [key, item] of Object.entries(group)) cache.current.set(file+"#"+key,item);
          next = group[entry];
        } else { next=await response.json() as WorkspaceView; cache.current.set(state.file,next); }
      }
      if(current!==version.current || !next)return;
      if(state.kind==="card") {
        const node=next.body[0];
        const id=Array.isArray(node) && next.elements[node[0]].props?.["data-card"];
        if(typeof id==="string"){const card=next;setCards(previous=>({...previous,[id]:card}));}
      }
      else if(state.overlay || state.kind==="query") setSheet({view:next,label});
      else if(next.region) { const region=next.region; const loaded=next; setRegions(previous=>({...previous,[region]:loaded}));setSheet(null); }
      else{setView(next);setRegions({});setSheet(null);}
      setFilterIds(undefined);
    }catch{if(current===version.current)setNotice("This view could not be opened.");}
  },[]);
  function showRecord(id:string, localRecords=list) {
    const custom=localRecords.find(item=>item.id===id);
    if(custom){setRecord(custom);return;}
    const cells=rows[id];
    if(!cells)return;
    const fields=Object.fromEntries(cells.flatMap((v,i)=>columns[i] && !/^row number$/i.test(columns[i]) && v ? [[columns[i],v]] : []));
    const title=cells.find((value,index)=>value && index>0&&!/^\d+$/.test(value))??id;
    setRecord({id,title,fields});
  }
  useEffect(()=>{
    function openHash(){
      if(children)return;
      let hash=location.hash.slice(1);
      try{hash=decodeURIComponent(hash);}catch{}
      if(!hash)return;
      const hit=findState([hash.replace(/-/g," ")]);
      if(hit)void changeView(hit,hit.label);
    }
    const frame=requestAnimationFrame(()=>{
      const records=readLocalRecords(base);
      setList(records);setTitles(readHistory());
      if(children)return;
      if(base==="/network"&&query.record?.startsWith("local-")&&records.some(record=>record.id===query.record)){
        router.replace("/network/"+encodeURIComponent(query.record));return;
      }
      if(queryState) { void changeView(queryState,"Details"); }
      else if(query.open || query.record || query.note) showRecord(query.open||query.record||query.note,records);
      if("map" in query && !queryState) {
        const hit=findState(["Network map","Relationship map","Map"]);if(hit)void changeView(hit,"Network");
      }
      const tab=query.tab||query.view;
      if(tab&&!queryState){const hit=findState([tab==="due"?"Due soon":tab]);if(hit)void changeView(hit,hit.label);}
      openHash();
    });
    window.addEventListener("hashchange",openHash);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener("hashchange",openHash);};
    // This component is keyed by the complete local URL, including query parameters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useEffect(()=>{
    if(!main.current)return;
    try{
      const values: Record<string,string|boolean>=JSON.parse(localStorage.getItem(prefsKey)||"{}");
      const all=main.current.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>("input:not([type=password]):not([type=file]),select,textarea");
      all.forEach((el,index)=>{const val=values[fieldName(el,index)];if(typeof val==="string")el.value=val;else if(typeof val==="boolean"&&el instanceof HTMLInputElement)el.checked=val;});
    }catch{}
  },[prefsKey,view,regions]);
  useEffect(()=>{
    function close(e:KeyboardEvent){if(e.key==="Escape"){setRecord(null);setForm(null);setSheet(null);setFind(false);setChooseColumns(false);}}
    window.addEventListener("keydown",close);return ()=>window.removeEventListener("keydown",close);
  },[]);
  useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(""),2200);return ()=>clearTimeout(t);}},[notice]);
  function persist(next:LocalRecord[]){setList(next);try{localStorage.setItem("accordee.records:"+base,JSON.stringify(next));}catch{}}
  function saveForm(fields:Record<string,string>,name?:string){
    const values=Object.values(fields).filter(Boolean);
    if(!values.length)return;
    const id=form?.editing?.id??"local-"+crypto.randomUUID();
    const saved={id,title:values[0],fields};
    persist([saved,...list.filter(item=>item.id!==id)]);
    setForm(null);setSheet(null);setRecord(null);setNotice((name??saved.title)+" saved");
    if(newCompany){setNewCompany(false);router.push(recordLocation("/customers",id));}
  }
  function saveSettings(event:ChangeEvent<HTMLElement>){
    const field=event.target as HTMLInputElement;
    if(field.type==="search"||/search/i.test(field.placeholder||"")){setFilter(field.value);return;}
    if(!isSettings && !field.closest("[data-ac-editable]"))return;
    if(field.type==="password" || field.type==="file")return;
    try{const fields=Array.from(main.current?.querySelectorAll<HTMLInputElement>("input,textarea,select")??[]);
      const values=JSON.parse(localStorage.getItem(prefsKey)||"{}");values[fieldName(field,fields.indexOf(field))]=field.type==="checkbox"?field.checked:field.value;localStorage.setItem(prefsKey,JSON.stringify(values));
      main.current?.querySelectorAll<HTMLButtonElement>("button:disabled").forEach(b=>{if(/save/i.test(b.innerText))b.disabled=false;});
    }catch{}
  }
  function newChat(kind:ChatRequest["kind"],title?:string){setChat({key:++serial.current,kind,title});}
  function showQuick(id?:string){setQuickAgent(agents.find(a=>a.id===id)??agents[0]??defaultAgents[0]);newChat("quick");}
  function csv(){
    const table=main.current?.querySelector("table");
    const data=table ? [...table.querySelectorAll("tr")].filter(row=>!row.closest("tfoot")).map(row=>[...row.querySelectorAll("th,td")].map(el=>el.textContent?.trim()??"")):[columns,...Object.values(rows)];
    downloadCsv(original.title,data);
  }
  function select(id:string,checked:boolean){setSelected(prev=>checked?[...new Set([...prev,id])]:prev.filter(x=>x!==id));}
  function jumpRecord(id:string){
    const url=recordLocation(base,id);
    if(url.includes("?record=")&&!rows[id]&&!list.find(item=>item.id===id))return;
    router.push(url);
  }
  function onClick(event:MouseEvent<HTMLElement>){
    const element=event.target instanceof Element?event.target:null;
    if(!element?.closest("[data-ac-rendered]"))return;
    const link=element.closest<HTMLAnchorElement>("a[href]");
    if(link&&link.getAttribute("href")!=="#")return;
    if(element.closest("input,select,textarea,[contenteditable=true]"))return;
    const th=element.closest<HTMLTableCellElement>(".crm-table thead th");
    if(th){
      if(th.querySelector("input[type=checkbox],.crm-check")){setSelected(selected.length?[]:Object.keys(rows));return;}
      setSort(old=>({index:th.cellIndex,direction:old?.index===th.cellIndex?-old.direction:1}));return;
    }
    const button=element.closest<HTMLElement>("button,[role=button],[role=tab],[role=switch],[role=menuitem],summary,a");
    const row=element.closest<HTMLElement>("tr[data-record-id], [data-ac-related]");
    if(row&&(!button||button.classList.contains("crm-check")||button.getAttribute("role")==="checkbox")){
      const id=row.dataset.recordId||row.dataset.acRelated||"";
      if(button){select(id,!selected.includes(id));return;}
      jumpRecord(id);return;
    }
    if(!button||button.hasAttribute("disabled"))return;
    const text=domName(button),aria=button.getAttribute("aria-label")||"",hint=button.title||"",label=text||aria||hint;
    const key=controlKey(label);
    if(base==="/network"&&path!==base&&key==="more actions"&&element.closest(".ac-crm-header")){window.dispatchEvent(new Event("accordee:person-menu"));return;}
    if(path!==base&&/^(close|previous|next) (customer|person|quote|lead|contract|ticket)$/.test(aria.toLowerCase())){
      const current=path.split("/").at(-1)||"",keys=Object.keys(rows),index=keys.indexOf(current);
      if(aria.startsWith("Close"))router.push(base);
      else if(index>=0){const direction=aria.startsWith("Previous")?-1:1;const target=keys[index+direction];if(target)router.push(base+"/"+encodeURIComponent(target));}
      return;
    }
    if(base==="/customers"&&["add company","add a company","new company"].includes(key)){setNewCompany(true);return;}
    if(sheet && /filter/i.test(sheet.label) && button.getAttribute("role")==="menuitemcheckbox"){
      const choice={label:label.replace(/\s+\d+$/,"").trim(),group:filterGroup(label,button.closest('[role="group"]')?.getAttribute("aria-label")??undefined)};
      const next=!choices.some(item=>item.label===choice.label&&item.group===choice.group);
      setChoices(old=>next?[...old,choice]:old.filter(item=>item.label!==choice.label||item.group!==choice.group));
      button.setAttribute("aria-checked",String(next));button.dataset.state=next?"checked":"unchecked";
      return;
    }
    if(/^(clear|reset)( (all )?filters)?$/i.test(key)&&choices.length){setChoices([]);setFilter("");setFilterIds(undefined);setSheet(null);return;}
    if(/^(3|6|12)\s*m$/.test(key)){
      const card=button.closest<HTMLElement>("[data-card]")?.dataset.card;
      const state=card&&findState(["period-"+card+"-"+key.replace(/\s/g,"")]);
      if(state){void changeView(state,state.label);return;}
    }
    if(path==="/workflows"&&key==="new workflow"){router.push("/workflows/new");return;}
    if(sheet&&/^(close|cancel|back|dismiss)$/.test(key)){closeSheet();return;}
    if(sheet&&(/more .*actions|^layout$|^more$/.test(key))){setPanelMenu({mode:key==="layout"?"layout":"actions",rect:button.getBoundingClientRect()});return;}
    if(sheet&&/^(hide|show) details$/.test(key)){setDetailsHidden(value=>!value);return;}
    if(/^(zoom in|zoom out|fit to |zoom to fit)/i.test(key)){
      if(!sheet) {setMapZoom(key.startsWith("fit")||key.includes("to fit")?"fit":key==="zoom in"?"in":"out");return;}
      const paper=overlay.current?.querySelector<HTMLElement>('[style*="scale("], [class*="origin-top"]');
      if(paper){const zoom=Number(paper.dataset.userZoom||1);const value=key.startsWith("fit")?1:Math.max(.5,Math.min(2.5,zoom*(key==="zoom in"?1.1:1/1.1)));paper.dataset.userZoom=String(value);paper.style.scale=String(value);}
      return;
    }
    if(sheet&&/^(save changes|save|create|add (?:company|person|ticket|task|contract|note)|upload|apply)/i.test(key)){
      const values:Record<string,string>={};overlay.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("input:not([type=checkbox]):not([type=hidden]),textarea,select").forEach((f,i)=>{if(f.value.trim())values[fieldName(f,i)]=f.value.trim();});
      if(Object.keys(values).length&&/^(new|add|upload)/i.test(sheet.label))saveForm(values,sheet.label);else {setSheet(null);setNotice("Changes saved");}
      return;
    }
    if(key==="quick chat"||/quick chat options/i.test(aria)){showQuick();return;}
    if(/^(help|open help)$/.test(key)){window.dispatchEvent(new CustomEvent("accordee:help"));return;}
    if(/^(close|back)$/i.test(key)&&path!==base){router.push(base);return;}
    if(/^export/.test(key)){csv();return;}
    if(/^(favorite|add to favorites|remove from favorites|star|unstar)$/.test(key)){
      const next=button.getAttribute("aria-pressed")!=="true";button.setAttribute("aria-pressed",String(next));button.classList.toggle("ac-favorite",next);
      try{localStorage.setItem("accordee.favorite:"+path,String(next));}catch{}return;
    }
    if(/share|copy link/i.test(key)&&!sheet){void navigator.clipboard?.writeText(window.location.href).then(()=>setNotice("Link copied"));return;}
    if(key.includes("download")){window.print();return;}
    if(key==="edit view"&&columns.length){setChooseColumns(true);return;}
    const match=findState([text,aria,hint].filter(Boolean));
    if(match&&(match.overlay||match.kind!=="action"||! /^(new |add |upload)/i.test(key))){void changeView(match,match.label);return;}
    if(button.getAttribute("role")==="tab"){
      const matchDefault=findParts(original,"button").some(node=>typeof node!=="string"&&original.elements[node[0]].props?.role==="tab"&&original.elements[node[0]].props?.["aria-selected"]==="true"&&controlKey(partText(node))===key);
      if(matchDefault){setView(original);setRegions({});setFilterIds(undefined);setFilter("");return;}
      if(Object.keys(rows).length){const queryWord=key.replace(/s$/,"");setFilterIds(new Set(Object.entries(rows).filter(([,cells])=>cells.some(c=>c.toLowerCase().includes(queryWord))).map(([id])=>id)));}
      return;
    }
    if(/^(search|filter|filter & sort|sort|find)/i.test(key)){setFind(v=>!v);return;}
    if(/^edit view$/i.test(key)){setForm({name:"Edit view",fields:["View name"]});return;}
    if(/^(?:new|create|add|upload|edit|rename)(?:\s|$)/i.test(key)){setForm({name:label,fields:newForms[base]??["Name","Description"]});return;}
    if(/summarise|summarize|ask (?:ai|rune)|draft (?:email|reply)/i.test(key)){newChat("history","Ask about "+original.title);return;}
    if(/^(?:send email|email|message)\b/i.test(key)){router.push(key.startsWith("message")?"/messages":"/emails");return;}
    if(/save|apply|update/i.test(key)){setNotice("Changes saved");return;}
    if(button.getAttribute("role")==="switch" || button.hasAttribute("aria-pressed")||button.hasAttribute("aria-checked")){
      const attr=button.hasAttribute("aria-pressed")?"aria-pressed":"aria-checked";
      const checked=button.getAttribute(attr)!=="true";button.setAttribute(attr,String(checked));button.dataset.state=checked?"checked":"unchecked";return;
    }
    if(key==="calculate"){
      const cell=button.closest<HTMLTableCellElement>("td");const index=cell?.cellIndex??0;
      const values=Object.values(rows).map(r=>Number((r[index]||"").replace(/[^\d.-]/g,""))).filter(Number.isFinite);
      setNotice(`${values.length} records · Total ${values.reduce((a,b)=>a+b,0).toLocaleString("en-US")}`);return;
    }
    if(key==="refresh"){setView(original);setRegions({});return;}
    if(/view all|open (?:company|customer|quote|contract|invoice)|^network$/.test(key)){
      const found=button.closest("section,article")?.querySelector<HTMLAnchorElement>("a[href]");if(found)router.push(found.getAttribute("href")!);
    }
  }
  const table:TableControls={filter,selected,sort,extras:list,hidden,order:matchingRecords(rows,choices,filterIds),onSelect:select};
  function headingPart(p:ViewPart):ViewPart {
    if(typeof p==="string")return p===original.title.split(" · ")[0]?recordHeading:p;
    return [p[0],...(p.slice(1) as ViewPart[]).map(headingPart)];
  }
  const shellHeader=<div data-ac-rendered="" className="ac-crm-header"><WorkspaceBlocks view={original} parts={recordHeading?original.header.map(headingPart):original.header}/></div>;
  let display = children;
  if (!display) {
    if (path === "/apps") {
      display = <AppLibrary onOpenChat={title => newChat("history", title)} />;
    } else if (path === "/memory") {
      display = <Memory customTitles={customTitles} onOpenChat={title => newChat("history", title)} />;
    } else {
      const id = path.split("/")[2];
      let content;
      switch (base) {
        case "/network":
          content = <NetworkWorkspace id={id} view={view} rows={rows} table={table} replacements={regions} heading={setRecordHeading} />;
          break;
        case "/customers":
          content = <CustomerProfile id={id} seeded={id === "0" || Boolean(rows[id])} heading={setRecordHeading} view={view} table={table} replacements={regions} cards={cards} />;
          break;
        case "/leads":
        case "/quotes":
        case "/contracts":
          content = <SalesWorkspace path={path} states={route.states} original={original} view={view} rows={rows} query={query} table={table} replacements={regions} cards={cards} />;
          break;
        case "/workflows":
          content = <WorkflowTable view={original} table={table} />;
          break;
        default:
          content = <WorkspaceBlocks view={view} table={table} replacements={regions} cards={cards} />;
      }
      display = <div className="ac-crm-body" ref={main} data-ac-rendered="" onChange={saveSettings} onKeyDown={e => {
        if (e.key === "Enter" && e.target instanceof HTMLElement && e.target.matches("tr[data-record-id]")) {
          jumpRecord(e.target.dataset.recordId!);
        }
      }}>{content}</div>;
    }
  }
  const contents=<>{find&&<div className="ac-record-search"><input aria-label="Search records" placeholder={"Search "+route.title.toLowerCase()} value={filter} onChange={e=>setFilter(e.target.value)} autoFocus/><button onClick={()=>{setFind(false);setFilter("");setFilterIds(undefined);}} aria-label="Close search"><X size={16}/></button></div>}{display}
    <div hidden><ChatComposer agent={quickAgent} request={chat} onNewChat={value=>setTitles(addHistory(value))}/></div>
    {choices.length>0&&<div className="ac-filter-summary">{choices.map(choice=><button key={choice.group+choice.label} onClick={()=>setChoices(old=>old.filter(item=>item!==choice))}>{choice.label}<X size={12}/></button>)}<button onClick={()=>setChoices([])}>Clear filters</button></div>}
    {sheet&&<div className="ac-captured-overlay" data-details-hidden={detailsHidden} data-layout={panelWidth} data-ac-rendered="" ref={overlay} onInput={event=>{
      const input=event.target;
      if(!/filter/i.test(sheet.label)||!(input instanceof HTMLInputElement)||!(/search/i.test(input.placeholder)||input.type==="search"))return;
      overlay.current?.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]').forEach(option=>{option.hidden=!domName(option).toLowerCase().includes(input.value.toLowerCase());});
    }} onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet();}}><WorkspaceBlocks view={sheet.view} table={table}/></div>}
    {path==="/workflows"&&query.workflow&&<WorkflowDrawer id={query.workflow}/>}
    {panelMenu&&<PanelTools mode={panelMenu.mode} rect={panelMenu.rect} onClose={closeMenu} onWidth={setPanelWidth} onCopy={()=>{void navigator.clipboard?.writeText(location.href);setNotice("Link copied");}} onDownload={()=>window.print()}/>}
    {chooseColumns&&<aside role="dialog" aria-label="Manage View" className="ac-record-sheet"><header>Manage View<button aria-label="Close" onClick={()=>setChooseColumns(false)}><X size={16}/></button></header><section><h2>Columns</h2>{columns.map((name,index)=>name&&<label className="ac-record-pair" key={index}><span>{name}</span><input type="checkbox" checked={!hidden.includes(index)} onChange={()=>setHidden(prev=>prev.includes(index)?prev.filter(n=>n!==index):[...prev,index])}/></label>)}</section></aside>}
    {form&&<FieldEditor form={form} onCancel={()=>setForm(null)} onSave={saveForm}/>}
    {newCompany&&<CustomerWizard onClose={()=>setNewCompany(false)} onSave={fields=>saveForm(fields,fields.Company)}/>}
    {record&&<aside className="ac-record-sheet" role="dialog" aria-label={record.title}><header>{record.id}<button aria-label="Close" onClick={()=>{setRecord(null);router.replace(base);}}><X size={16}/></button></header><section><h2>{record.title}</h2><div className="ac-sheet-tools"><button onClick={()=>setForm({name:"Edit "+record.title,fields:Object.keys(record.fields),editing:record})}>Edit</button><button aria-label="Copy link" onClick={()=>void navigator.clipboard?.writeText(location.href)}><Copy size={15}/></button><button aria-label="Download" onClick={()=>downloadCsv(record.id,[Object.keys(record.fields),Object.values(record.fields)])}><Download size={15}/></button></div>{Object.entries(record.fields).map(([name,value])=><div className="ac-record-pair" key={name}><span>{name}</span><strong>{value||"—"}</strong></div>)}</section></aside>}
    {notice&&<div role="status" className="ac-crm-notice"><Check size={15}/>{notice}</div>}
  </>;
  return <div className="accordee" onClick={onClick}>{isSettings?<SettingsFrame pageTitle={route.title.split(" · ")[0]}>{contents}</SettingsFrame>:<WorkspaceShell agent={agents[0]??defaultAgents[0]} agents={agents} onSelectAgent={id=>router.push("/?agent="+id)} onQuickChat={showQuick} onAskQuestion={text=>router.push("/?ask="+encodeURIComponent(text))} pageTitle={recordHeading||route.title} pageHeader={shellHeader}>{contents}</WorkspaceShell>}</div>;
}
