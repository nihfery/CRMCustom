"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { pageTitle } from "@/lib/branding";

export function useWorkflowHeading(sourceName:string,name:string,enabled=true) {
  const router=useRouter();
  useEffect(()=>{
    if(!enabled)return;
    const header=document.querySelector(".ac-crm-header");
    if(!header)return;
    const walk=document.createTreeWalker(header,NodeFilter.SHOW_TEXT);
    let node:Node|null, match:Node|null=null;
    while((node=walk.nextNode())) { if(node.nodeValue?.trim()===sourceName) { match=node; break; } }
    const old=match?.nodeValue, title=document.title;
    if(match)match.nodeValue=name;
    document.title = pageTitle(name);
    const close=(event:Event)=>{
      if(event.target instanceof Element && event.target.closest('button[aria-label="Close workflow"]')){
        event.stopPropagation();router.push("/workflows");
      }
    };
    header.addEventListener("click",close);
    return()=>{header.removeEventListener("click",close);if(match&&old)match.nodeValue=old;document.title=title;};
  },[sourceName,name,enabled,router]);
}
