import React,{useMemo,useState} from "react";
import {useNavigate} from "react-router-dom";
import {ArrowLeft,Archive,CheckCircle2,Download,FileCheck2,FileText,FolderOpen,ShieldAlert,Table2} from "lucide-react";
import {useWorkspaceAppearance} from "../components/customer/CustomerWorkspace";
import "./FreelanceUpworkDesk.css";
import "./FreelanceUpworkPipeline.css";
import "./FreelanceContractWorkroom.css";

// Strictly synthetic fixtures. Never expose this demo as an actual funded contract.
const CONTRACT={title:"Community Grant Research",client:"Illustrative opportunity — 369 Zen Circle",bid:"$40 fixed",state:"Proposal draft only"};
const FILES=[
 {id:"instructions",name:"01_sample_project_brief.txt",type:"TXT",group:"Source files",desc:"Synthetic project requirements, no client materials",content:"DEMO ONLY — Sample community-grant research assignment.\nFind eligible local nonprofit event grants.\nRecord eligibility, deadline, funding restrictions, source URLs and verification status.\nDraft an example letter of inquiry.\nNo information is verified or client-provided."},
 {id:"tracker",name:"02_sample_grant_tracker.csv",type:"CSV",group:"Working drafts",desc:"Example table for research verification",content:"Funder,Program,Eligibility,Deadline,Grant amount,Source,Verification\nExample Foundation,Community Event Support,Needs client verification,Unknown,Unknown,Example only - no URL,Not verified\n"},
 {id:"proposal",name:"03_sample_letter_of_inquiry.txt",type:"TXT",group:"Working drafts",desc:"Illustrative letter requiring client information",content:"SAMPLE ONLY — NOT FOR CLIENT SUBMISSION\nDear Grant Committee,\n\nWe are preparing a community wellness event and would like to learn more about your eligibility requirements.\n\nOrganization name, 501(c)(3) status, event dates, impact measures, budget, and funding eligibility must all be supplied and verified before this draft can be used.\n\nSincerely,\n[Authorized organization representative]"},
 {id:"qa",name:"04_quality_review.txt",type:"TXT",group:"QA review",desc:"Explicit missing data and submission blockers",content:"SYNTHETIC QUALITY CHECK\n[BLOCKED] No confirmed client contract or funding.\n[BLOCKED] No verified grant sources.\n[BLOCKED] No confirmed event budget, dates, eligibility or organization authorization.\n[BLOCKED] No approved client-ready artifact.\nResult: NOT READY FOR SUBMISSION."},
];
function saveFile(file){const blob=new Blob([file.content],{type:file.type==="CSV"?"text/csv;charset=utf-8":"text/plain;charset=utf-8"});const url=URL.createObjectURL(blob);const anchor=document.createElement("a");anchor.href=url;anchor.download=file.name;document.body.appendChild(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function FreelanceContractWorkroom(){
 const nav=useNavigate(),[appearance]=useWorkspaceAppearance(),[tab,setTab]=useState("Source files"),[active,setActive]=useState("instructions"),[reviewed,setReviewed]=useState(false);
 const groups=["Source files","Working drafts","QA review","Final deliverables"];
 const selected=useMemo(()=>FILES.find(f=>f.id===active)||FILES[0],[active]);
 const current=FILES.filter(f=>f.group===tab);
 const chooseTab=(g)=>{setTab(g);const first=FILES.find(f=>f.group===g);if(first)setActive(first.id);};
 return <main className="sw-upwork-stage sw-upwork-pipeline sw-contract-workroom" data-upwork-theme={appearance.theme||"legacy"} aria-label="Freelance Contract Workroom pilot">
  <header className="sw-contract-header"><div><p className="sw-pipe-accent text-[11px] font-bold uppercase tracking-wider">SyncWorks / Sydney / Freelance workroom</p><h1 className="text-2xl font-bold">Contract Workroom</h1><p className="sw-pipe-muted text-xs">{CONTRACT.client} · {CONTRACT.bid}</p></div><button type="button" className="sw-pipe-control rounded-xl border px-3 py-2 text-xs" onClick={()=>nav("/customer/freelance/upwork")}><ArrowLeft size={15} className="inline"/> Upwork Pipeline</button></header>
  <section className="sw-contract-notice" role="status"><ShieldAlert size={18}/><span><strong>Safe UI demonstration — no real client files or funded contract.</strong> Files are generated from synthetic examples inside your browser. They are not uploaded, synced, securely saved, or delivered to Upwork. Use no sensitive client information here.</span></section>
  <div className="sw-contract-metrics">{[["Contract status",CONTRACT.state],["Storage","Browser memory only"],["Submission","Blocked until verified"],["Export","Demo TXT / CSV"]].map(([name,value])=><div key={name} className="sw-pipe-card"><small className="sw-pipe-muted">{name}</small><strong>{value}</strong></div>)}</div>
  <nav className="sw-contract-tabs" aria-label="Workroom folders">{groups.map(g=><button key={g} type="button" onClick={()=>chooseTab(g)} aria-pressed={tab===g} className="sw-pipe-control"><FolderOpen size={15}/>{g}<small>{FILES.filter(f=>f.group===g).length}</small></button>)}</nav>
  <div className="sw-contract-main">
   <section className="sw-pipe-card sw-contract-list" aria-label="Files"><h2>Documents</h2>{current.length?current.map(f=><button key={f.id} type="button" aria-pressed={selected.id===f.id} onClick={()=>setActive(f.id)} className="sw-contract-file"><span>{f.type==="CSV"?<Table2 size={20}/>:<FileText size={20}/>}</span><span><strong>{f.name}</strong><small>{f.desc}</small></span></button>):<div className="sw-contract-empty"><FileCheck2 size={28}/><strong>No final deliverables</strong><p>Nothing can be approved or sent until an actual contract, client instructions, and quality review are verified.</p></div>}</section>
   <section className="sw-pipe-card sw-contract-preview" aria-label="File preview"><div className="sw-contract-preview-heading"><div><h2>{current.length?selected.name:"Awaiting verified work"}</h2><p className="sw-pipe-muted text-xs">Readable sample preview · not a client deliverable</p></div>{current.length&&<button type="button" className="sw-pipe-control" onClick={()=>saveFile(selected)}><Download size={15}/> Export sample</button>}</div>{current.length?<pre tabIndex={0}>{selected.content}</pre>:<div className="sw-contract-empty"><Archive size={30}/><p>Approved deliverables will appear here after cloud storage, versioning, and QA are connected.</p></div>}</section>
  </div>
  <footer className="sw-contract-footer"><label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> I reviewed the synthetic QA demonstration</label><span className="sw-pipe-muted">QA acknowledgment is local to this screen. No client submission is enabled.</span><button type="button" className="sw-pipe-control" disabled={!reviewed} onClick={()=>chooseTab("QA review")}><CheckCircle2 size={15}/> Reopen QA report</button></footer>
 </main>;
}
