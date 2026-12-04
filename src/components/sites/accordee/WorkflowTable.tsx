"use client";

import { useState, type MouseEvent } from "react";
import { WorkspaceBlocks, type TableControls } from "./WorkspaceBlocks";
import { partText, type ViewElement, type ViewPart, type WorkspaceView } from "./catalog-types";
import { useLocalRecord } from "./DiscoveryShared";
import { fromAppTemplate, type AppWorkflow, type Workflow } from "./workflow-model";

const modes=["All","On","Paused"] as const;
type Mode=typeof modes[number];
function childParts(node:ViewElement) {return node.slice(1) as ViewPart[];}
function text(n:ViewPart|undefined) {return n===undefined?"":partText(n);}

export function WorkflowTable({view,table}:{view:WorkspaceView;table:TableControls}) {
  const [mode,setMode]=useState<Mode>("All");
  const [edits]=useLocalRecord<Workflow>("accordee.workflow.edits");
  const [templates]=useLocalRecord<AppWorkflow>("accordee.workflow.templates");
  const [status,setStatus]=useLocalRecord<boolean>("accordee.workflow.status");
  const elements=[...view.elements];
  const created=Object.keys({...templates,...edits}).filter(k=>/^WF-\d+$/.test(k)).sort((a,b)=>Number(b.slice(3))-Number(a.slice(3)));
  const local=(id:string)=>edits[id]??(templates[id]?fromAppTemplate(templates[id]):undefined);
  const all:ViewElement[]=[];
  function collect(n:ViewPart){if(typeof n==="string")return;const d=view.elements[n[0]];if(d.tag==="tr"&&d.props?.["data-record-id"])all.push(n);else childParts(n).forEach(collect);}
  view.body.forEach(collect);
  if(!all.length)return <WorkspaceBlocks view={view} table={table}/>;
  const records=[...created.map(id=>({id,row:all[0],added:true})),...all.map(row=>({id:String(view.elements[row[0]].props?.["data-record-id"]),row,added:false}))].map(item=>{
    const cells=childParts(item.row),draft=local(item.id),active=status[item.id]??draft?.active??(text(cells[2])==="On");
    return {...item,cells,draft,active};
  });
  const counts={All:records.length,On:records.filter(r=>r.active).length,Paused:records.filter(r=>!r.active).length};
  const selected=records.filter(r=>mode==="All"||r.active===(mode==="On"));
  const addNode=(tag:string,className:string,kids:ViewPart[],props?:Record<string,string|boolean>):ViewElement=>[elements.push({tag,className,props})-1,...kids];
  function cell(node:ViewPart,from:string,to:string):ViewPart {
    if(typeof node==="string")return node.trim()===from?to:node;
    return [node[0],...childParts(node).map(c=>cell(c,from,to))];
  }
  function rowPart(item:typeof records[number],i:number):ViewElement {
    const d=view.elements[item.row[0]],{draft,cells,id,active}=item, name=draft?.name??text(cells[1]);
    function switchState(n:ViewPart):ViewPart{
      if(typeof n==="string") return n==="On"||n==="Paused"?(active?"On":"Paused"):n;
      const d=view.elements[n[0]],kids=childParts(n);
      if(d.props?.role==="switch")return [elements.push({...d,props:{...d.props,"aria-checked":String(active),"aria-label":name+" on","data-wf-on":String(active)}})-1,...kids];
      return [n[0],...kids.map(switchState)];
    }
    const next=cells.map((n,col)=>{
      if(col===2)return switchState(n);
      if(col===0)return cell(n,text(n),String(i+1));
      if(!draft)return n;
      if(col===5 && Array.isArray(n))return [n[0],addNode("span","ac-wf-step-count",[String(draft.steps.length)+" "+(draft.steps.length===1?"step":"steps")])] as ViewElement;
      const value=col===1?name:col===3?draft.summary:col===4?draft.schedule:col===6?draft.runs[0]?.time??(item.added?"Never":null):col===7&&item.added?"Jane Moore":null;
      return value===null?n:cell(n,text(n),value);
    });
    return [elements.push({...d,props:{...d.props,"data-record-id":id}})-1,...next];
  }
  function walk(n:ViewPart):ViewPart{
    if(typeof n==="string")return n;
    const d=view.elements[n[0]],kids=childParts(n);
    if(d.tag==="tbody")return [n[0],...selected.map(rowPart)];
    if(d.props?.role==="tab"){
      const choice=modes.find(m=>partText(n).startsWith(m+" ")||partText(n)===m);
      if(choice){
        const pressed=choice===mode, original=d.props?.["aria-selected"]==="true";
        const classes=pressed===original?d.className:pressed?d.className?.replace("border-transparent text-textSecondary hover:bg-panelBg","border-borderDark bg-panelBg text-textPrimary"):d.className?.replace("border-borderDark bg-panelBg text-textPrimary","border-transparent text-textSecondary hover:bg-panelBg");
        return [elements.push({...d,className:classes,props:{...d.props,"aria-selected":String(pressed),"data-wf-mode":choice}})-1,...kids.map(k=>Array.isArray(k)&&/^\d+$/.test(partText(k))?[k[0],String(counts[choice])] as ViewElement:k)];
      }
    }
    return [n[0],...kids.map(walk)];
  }
  function click(e:MouseEvent<HTMLDivElement>){
    const el=e.target instanceof Element?e.target:null,tab=el?.closest<HTMLElement>("[data-wf-mode]"),toggle=el?.closest<HTMLElement>("[role=switch]");
    if(tab){e.stopPropagation();setMode(tab.dataset.wfMode as Mode);}
    if(toggle){const row=toggle.closest<HTMLElement>("[data-record-id]");if(row?.dataset.recordId){e.stopPropagation();setStatus(row.dataset.recordId,toggle.getAttribute("aria-checked")!=="true");}}
  }
  const derived={...view,elements,body:view.body.map(walk)};
  return <div className="ac-workflow-index" onClick={click}><WorkspaceBlocks view={derived} table={{...table,extras:table.extras.filter(x=>!created.includes(x.id))}}/></div>;
}
