"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp, Bell, CalendarClock, FilePenLine, Mail, NotebookText, ReceiptText, SquareCheck } from "lucide-react";
import { AgentMark } from "./shared";
import { useWorkflowHeading } from "./workflow-heading";
import { useLocalRecord } from "./DiscoveryShared";
import { nextWorkflowId, originalWorkflow, syncWorkflowList, type Workflow, type AppWorkflow } from "./workflow-model";
import type { WorkspaceView } from "./catalog-types";
import options from "./workflow-options.json";

const examples = [
  { id:"WF-renewals",name:"Renewal heads-up",description:"60 days before a contract ends, the owner gets a task and the team hears in Slack.",icons:[CalendarClock,SquareCheck] },
  { id:"WF-overdue",name:"Chase overdue invoices",description:"When an invoice is a week late, Rune emails the signer and you get a heads-up.",icons:[ReceiptText,Mail,Bell] },
  { id:"WF-welcome",name:"Welcome new customers",description:"The moment a contract is signed: a welcome email, a kickoff task and a note.",icons:[FilePenLine,Mail,SquareCheck,NotebookText] },
];
const examplePrompt="When an invoice is 14 days overdue, email the signer and ping me";
const base:Workflow={name:"Untitled workflow",description:"",active:false,trigger:"Choose a trigger",summary:"Choose a trigger",schedule:"When it happens",instructions:"",conditions:[],steps:[],runs:[],connections:{}};
function buildPrompt(text:string):Workflow {
  const matches=(pattern:RegExp)=>pattern.test(text);
  const trigger=matches(/invoice|overdue/i)?"Invoice becomes overdue":matches(/renew|end date/i)?"Contract enters renewal window":matches(/lead/i)?"Lead is created":matches(/ticket/i)?"Ticket comes in":matches(/week|monday/i)?"Every week":matches(/quote/i)?"Quote is viewed":"Contract is signed";
  const days=text.match(/(\d+)\s*days?/i)?.[1], value=text.match(/\$[\d,]+/)?.[0];
  const conditions:string[]=[];
  if(trigger==="Invoice becomes overdue" && days)conditions.push("Days late >= "+days);
  if(value)conditions.push((trigger.includes("Invoice")?"Invoice amount":"Annual value")+" >= "+value);
  const steps = [
    {test:/task|follow.up/i,action:"Create task",detail:"Follow up with {customer} about {title}"},
    {test:/email|mail|signer/i,action:"Email the signer",detail:"Hi {signer}, following up on {title} for {customer}."},
    {test:/slack/i,action:"Post to Slack",detail:"{customer} · {title}"},
    {test:/note/i,action:"Add a note",detail:"{title} · {customer}"},
    {test:/ping|notify|heads.up|alert/i,action:"Notify in Inbox",detail:"{customer} · {title}"},
    {test:/webhook/i,action:"Send webhook",detail:"{customer} · {title}"},
  ].filter(s=>matches(s.test)).map(({action,detail})=>({action,detail}));
  if(!steps.length)steps.push({action:"Create task",detail:text});
  return {...base,name:text.length>64?text.slice(0,61).trimEnd()+"…":text,description:text,trigger,summary:trigger,schedule:trigger.includes("overdue")||trigger.includes("renewal")?"Daily 09:00":trigger==="Every week"?"Mon 08:00":"When it happens",conditions,steps};
}

export function WorkflowNew({sourceName}:{sourceName:string}){
  const router=useRouter();
  useWorkflowHeading(sourceName,"New workflow");
  const [drafts,store]=useLocalRecord<Workflow>("accordee.workflow.edits");
  const [templates]=useLocalRecord<AppWorkflow>("accordee.workflow.templates");
  const [prompt,setPrompt]=useState(""),[loading,setLoading]=useState(""),[error,setError]=useState("");
  function start(workflow:Workflow){
    const id=nextWorkflowId(drafts,templates);
    store(id,workflow);syncWorkflowList(id,workflow);router.push("/workflows/"+id);
  }
  async function template(item:typeof examples[number]){
    if(loading)return;
    setLoading(item.id);setError("");
    try{
      const files:Record<string,string>=options.files;
      const res=await fetch("/sites/accordee/views/"+files[item.id]);
      if(!res.ok)throw Error();
      const source=originalWorkflow(await res.json() as WorkspaceView);
      start({...source,name:item.name,active:false,runs:[]});
    }catch{setLoading("");setError("This template could not be opened.");}
  }
  return <div className="ac-wf-new"><div className="ac-wf-new-content"><div className="ac-wf-new-intro"><span><AgentMark size={26}/></span><h1>What should this workflow do?</h1><p>Describe it in your own words and Rune builds it on the canvas. You can change anything after.</p></div>
    <form className="ac-wf-prompt" onSubmit={e=>{e.preventDefault();if(prompt.trim())start(buildPrompt(prompt.trim()));}}>
      <textarea aria-label="What should this workflow do?" value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={examplePrompt}
        onKeyDown={e=>{if(e.key==="Tab"&&!e.shiftKey&&!prompt){e.preventDefault();setPrompt(examplePrompt);}if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();if(prompt.trim())start(buildPrompt(prompt.trim()));}}}/>
      <div><AgentMark size={14}/><span>Rune builds it for you</span>{!prompt&&<small>· <kbd>Tab</kbd> to use this example</small>}<button type="submit" aria-label="Build it" disabled={!prompt.trim()||!!loading}><ArrowUp size={16}/></button></div>
    </form>
    <section><h2>Or start from a template</h2><div>{examples.map(item=><button key={item.id} disabled={!!loading} onClick={()=>void template(item)}>
      <span className="ac-wf-new-icons">{item.icons.map((Icon,i)=><i key={i}><Icon size={13}/></i>)}{item.id==="WF-renewals"&&<i className="slack" aria-label="Slack"/>}</span>
      <span><strong>{item.name}</strong><span>{item.description}</span></span><small>{loading===item.id?"Opening…":"Use template"} <ArrowRight size={13}/></small>
    </button>)}</div></section>
    {error&&<p role="status">{error}</p>}<button className="ac-wf-scratch" disabled={!!loading} onClick={()=>start(base)}>Start from scratch<ArrowRight size={14}/></button>
  </div></div>;
}
