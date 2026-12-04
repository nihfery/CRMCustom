"use client";

import { ChevronLeft, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BoardPicture, boardTemplates, companies, type BoardTemplate } from "./whiteboard-model";

export function WhiteboardTemplates({ initial, onClose, onSelect }: { initial?: BoardTemplate; onClose: () => void; onSelect: (template: BoardTemplate, company: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(initial ?? null);
  const [company, setCompany] = useState("");
  useEffect(() => { const el = ref.current; el?.showModal(); return () => el?.close(); }, []);
  return (
    <dialog ref={ref} className="ac-wb-modal ac-wb-templates" onCancel={(event) => { event.preventDefault(); onClose(); }} aria-label="Templates">
      <header><div><h2>Templates</h2><p>Boards for sales and customer teams. Fill one in for a customer to start with their records.</p></div><button aria-label="Close" onClick={onClose}><X size={16} /></button></header>
      {chosen ? <div className="ac-wb-chosen"><button onClick={() => setChosen(null)}><ChevronLeft size={15} />All templates</button>
        <div className="ac-wb-template-details"><div className="ac-wb-preview"><BoardPicture board={chosen} /></div><div><small>{chosen.category}</small><h3>{chosen.title}</h3><p>{chosen.description}</p>
          <h4>What&apos;s inside</h4><p>{chosen.nodes.filter((item) => item.kind === "Section").map((item) => item.text).join(" · ")}</p>
          <label>Use with a customer (optional)<select value={company} onChange={(event) => setCompany(event.target.value)}><option value="">Choose a customer</option>{companies.map((item) => <option key={item}>{item}</option>)}</select></label>
          <p>Fills in their name, people and contracts, and links the board to them.</p><button className="ac-wb-primary" onClick={() => onSelect(chosen, company)}>Use template</button>
        </div></div></div> : <div className="ac-wb-template-layout"><nav>{["All", "Sales", "Customers and success", "Strategy"].map((item) => <button key={item} aria-pressed={item === category} onClick={() => setCategory(item)}>{item}<small>{boardTemplates.filter((t) => item === "All" || t.category === item).length}</small></button>)}</nav>
        <div className="ac-wb-template-body"><label className="ac-wb-search"><Search size={16} /><input type="search" aria-label="Search templates" placeholder="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <div className="ac-wb-template-grid">{boardTemplates.filter((item) => (category === "All" || item.category === category) && (item.title + " " + item.description).toLowerCase().includes(query.toLowerCase())).map((item) => <button key={item.id} onClick={() => setChosen(item)}><div className="ac-wb-preview"><BoardPicture board={item} /></div><span><strong>{item.title}</strong><small>{item.description}</small></span></button>)}</div>
        </div></div>}
    </dialog>
  );
}
