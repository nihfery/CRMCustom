"use client";

import { useEffect, type RefObject } from "react";
import type { WorkflowCanvas } from "./workflow-model";

const links=[["When","Workflow"],["Schedule","Workflow"],["If","Workflow"],["Workflow","Then"],["Workflow","Apps"],["Workflow","Recent runs"]];
export function useWorkflowWires(host:RefObject<HTMLDivElement|null>,canvas:WorkflowCanvas) {
  useEffect(()=>{
    const world=host.current?.querySelector<HTMLElement>("[data-wf-canvas]");
    const svg=world?.querySelector<SVGSVGElement>(".ac-wf-wires");
    if(!world||!svg)return;
    const sections:Record<string,HTMLElement>=Object.fromEntries([...world.querySelectorAll<HTMLElement>("[data-wf-section]")].map(e=>[e.dataset.wfSection??"",e] as const));
    function draw(){
      if(!world||!svg||innerWidth<768)return;
      const box=world.getBoundingClientRect(), scale=box.width/world.offsetWidth;
      if(!scale)return;
      const path=(d:string,fill:boolean)=>{
        const p=document.createElementNS("http://www.w3.org/2000/svg","path");
        p.setAttribute("d",d);p.setAttribute("class",fill?"arrow":"line");return p;
      };
      const lines=links.flatMap(([start,end])=>{
        const a=sections[start]?.getBoundingClientRect(),b=sections[end]?.getBoundingClientRect();
        if(!a||!b)return [];
        const x1=(a.right-box.x)/scale+4,y1=(a.y-box.y)/scale+22,x2=(b.x-box.x)/scale-10,y2=(b.y-box.y)/scale+22;
        const direction=Math.sign(y2-y1),mid=(x1+x2)/2,r=Math.min(12,Math.abs(y2-y1)/2,Math.abs(x2-x1)/4);
        const connector=direction?`M ${x1} ${y1} H ${mid-r} Q ${mid} ${y1} ${mid} ${y1+r*direction} V ${y2-r*direction} Q ${mid} ${y2} ${mid+r} ${y2} H ${x2}`:`M ${x1} ${y1} H ${x2}`;
        return [path(connector,false),path(`M ${x2} ${y2-4} l 6 4 l -6 4 Z`,true)];
      });
      svg.replaceChildren(...lines);
    }
    const observer=new ResizeObserver(draw);
    observer.observe(world);Object.values(sections).forEach(s=>observer.observe(s));
    draw();
    return()=>observer.disconnect();
  },[canvas,host]);
}
