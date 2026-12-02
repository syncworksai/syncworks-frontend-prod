import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useNavigate } from "react-router-dom";
import { Bot, BriefcaseBusiness, CheckCircle2, Clock3, ExternalLink, FileText, ShieldAlert, Sparkles, Wallet, FolderOpen, X } from "lucide-react";
import { useWorkspaceAppearance } from "../components/customer/CustomerWorkspace";
import SydneyFreelanceUpdates from "./SydneyFreelanceUpdates";
import PiperTaskWorkroom from "./PiperTaskWorkroom";
import "./FreelanceUpworkDesk.css";
import "./FreelanceUpworkPipeline.css";

/**
 * Founder pilot. The Upwork data below is an explicitly dated read-only snapshot.
 * Never infer a hire, payment, or current view status from manually changed stages.
 * This screen does not authenticate with Upwork or schedule server-side agents.
 */
const SNAPSHOT_AT="2026-11-30T16:32:20Z";
const CONNECTS_SNAPSHOT=119;
const CONFIRMED=[
 {id:"2127440603155238913",jobId:"2127384248088608120",title:"Product Photography — 1–2 Home Photos",url:"https://www.upwork.com/jobs/~022127384248088608120",stage:"Submitted",amount:"$20 fixed",details:"Proposal verified Nov 30 · Not yet viewed at verification · No boost",bot:"Sydney",note:"Await client instructions for the selected product. No contract or payment yet.",submitted:"Nov 30"},
 {id:"2127157445730978672",jobId:"2112603785322441648",title:"American English Conversation Recording",url:"https://www.upwork.com/jobs/~022112603785322441648",stage:"Invitation accepted",amount:"$20/hr",details:"Invitation/proposal acceptance confirmed Nov 30 · No contract verified",bot:"Sydney",note:"Client must confirm partner, schedule, FunCrowd participation rules and contract before recording.",submitted:"Nov 30"},
 {id:"2125302184257974793",jobId:"2125160830223473195",title:"AI Research Assistant (Remote, Part-Time) — UpForward",url:"https://www.upwork.com/jobs/~022125160830223473195",stage:"Invitation accepted",amount:"$30/hr",details:"Client viewed at Nov 30 verification · No offer confirmed",bot:"Sydney",note:"Client viewed the application. Invitation accepted is not a hire.",submitted:"Nov 25"},
 {id:"2124993311948001281",jobId:"2124978383444007582",title:"Manual Amazon Product Research and Spreadsheet Curation",url:"https://www.upwork.com/jobs/~022124978383444007582",stage:"Submitted",amount:"$30 fixed",details:"Proposal verified Nov 30 · Not viewed by client at verification",bot:"Proposal Agent",note:"Do not resubmit. Await client response.",submitted:"Nov 23"}
];
const CANDIDATES=[
 {id:"2126259811823525088",title:"Home Services Phone Research & Quality Assurance",url:"https://www.upwork.com/jobs/~022126259811823525088",price:"$15–$55/hr",reason:"Saved in Upwork Nov 28. Requires outbound calls and documented research. Client had already hired one person.",risk:"Check hiring availability; one hire and limited client history",score:null},
 {id:"2126260564929740205",title:"Home Services Market Research & Lead Qualification",url:"https://www.upwork.com/jobs/~022126260564929740205",price:"$10–$55/hr",reason:"Saved in Upwork Nov 28. Research services and availability by calling assigned businesses.",risk:"Newer client, no completed contracts verified",score:null},
 {id:"2126716851987611053",title:"Etsy Store Helper — Data Entry",url:"https://www.upwork.com/jobs/~022126716851987611053",price:"$100 fixed",reason:"Saved in Upwork Nov 28. Product listing uploads, store setup and customer messages.",risk:"Confirm exact listing count and expected work",score:null}
];
// Manual eligibility assessments; NEVER treat these as an AI-generated probability,
// authenticated client approval, or a live job recommendation.
const AI_FIT_REVIEWS=[
 {id:"2127384248088608120",title:"Product Photography — 1–2 Home Photos",url:"https://www.upwork.com/jobs/~022127384248088608120",price:"$20 fixed",tier:"Submitted · Human work",estimate:"Low",work:"Review instructions, organize and check photo deliverables",remaining:"Personally photograph the actual product and obtain client approval",bid:"Submitted at $20 · no boost",risk:"Verified submission Nov 30. This is not an open approval request; no funded contract yet.",submitted:true},
 {id:"2112603785322441648",title:"American English Conversation Recording",url:"https://www.upwork.com/jobs/~022112603785322441648",price:"$20/hr",tier:"Invitation accepted · Human work",estimate:"Low",work:"Coordinate sessions, review requirements and track progress",remaining:"Two real human speakers and original natural conversation via FunCrowd",bid:"Accepted at $20/hr · 0 Connects",risk:"Verified invitation acceptance Nov 30. Confirm project overlap restrictions before recording.",submitted:true},
 {id:"2126506256568733077",title:"Community Grant Research & Proposal",url:"https://www.upwork.com/jobs/~022126506256568733077",price:"$40 fixed",tier:"AI-assisted",estimate:"High",work:"Research sources, eligibility tracker, one tailored narrative",remaining:"Confirm nonprofit facts, funder eligibility and final sources",bid:"$40 fixed",risk:"Requires client facts and human verification; posting is not an accepted contract"},
 {id:"2126716851987611053",title:"Etsy Store Helper — Data Entry",url:"https://www.upwork.com/jobs/~022126716851987611053",price:"$100 fixed",tier:"AI-assisted",estimate:"Medium",work:"Format listing copy, map products and create upload-ready files",remaining:"Client-authorized store access, actual uploads and customer support",bid:"Review exact listing count first",risk:"No permission for unsupervised messages or storefront changes"},
 {id:"2126259811823525088",title:"Home Services Phone Research & QA",url:"https://www.upwork.com/jobs/~022126259811823525088",price:"$15–$55/hr",tier:"Human required",estimate:"Low",work:"Prepare call scripts, logging templates and reports",remaining:"Real calls to businesses and firsthand observations",bid:"Do not auto-apply",risk:"Client specifically requests U.S. phone calls"}
];
const WORKFLOW=[
 {id:"screen",name:"Screen job opportunities",agent:"Research Agent",state:"Suggested",detail:"Check client history, scope, pay and competition; reject misleading or low-value work."},
 {id:"draft",name:"Prepare two tailored proposals",agent:"Proposal Agent",state:"Awaiting build",detail:"Draft against the complete postings and genuine portfolio, then place in approval queue."},
 {id:"monitor",name:"Check existing proposal status",agent:"Sydney",state:"Awaiting connection",detail:"Read Upwork statuses once server-side authorization is available; do not auto-advance."},
 {id:"deliver",name:"Prepare work deliverables",agent:"Operations Agent",state:"Awaiting contract",detail:"Only after an actual contract and permission for AI assistance; require QA approval."}
];
const cls="sw-pipe-card rounded-2xl backdrop-blur-md";
function dollars(n){return "$"+Number(n).toFixed(2);}
export default function FreelanceUpworkDesk({items=[],addJob,updateJob}){
 const nav=useNavigate();
 const [appearance]=useWorkspaceAppearance();
 const [tab,setTab]=useState(()=>window.location.search.includes("tab=fit")?"fit":"pipeline");
 const [selected,setSelected]=useState(null);
 const [message,setMessage]=useState("");
 const [draftRequests,setDraftRequests]=useState([]);
 const [draftLoading,setDraftLoading]=useState(false);
 const [draftError,setDraftError]=useState("");
 const [draftBusy,setDraftBusy]=useState("");
 const [reviewed,setReviewed]=useState({});
 const [applicationPage,setApplicationPage]=useState(0);
 const [agentBusy,setAgentBusy]=useState(false);
 const [agentError,setAgentError]=useState("");
 const [agentReport,setAgentReport]=useState(null);
 const [agentDetail,setAgentDetail]=useState(null);
 useEffect(()=>{
  if(tab!=="approvals")return;
  let active=true;
  setDraftLoading(true);setDraftError("");
  api.get("/sync-ai/freelance/pilot/draft-requests/").then(({data})=>{if(active)setDraftRequests(data.requests||[]);}).catch(error=>{if(active)setDraftError(error?.response?.data?.detail||"Cannot load the secure draft queue. Check founder access and the backend deployment.");}).finally(()=>{if(active)setDraftLoading(false);});
  return()=>{active=false;};
 },[tab]);
 const requestInternalDraft=async candidate=>{
  setDraftBusy(candidate.id);setDraftError("");
  try{
   const {data}=await api.post("/sync-ai/freelance/pilot/draft-requests/",{job_id:candidate.id,title:candidate.title});
   setDraftRequests(data.requests||[]);
   setMessage("Internal draft request saved on the server. No Upwork proposal was sent.");
  }catch(error){setDraftError(error?.response?.data?.detail||"Could not save request. No external action occurred.");}
  finally{setDraftBusy("");}
 };
 const archiveDraft=async item=>{
  setDraftBusy(item.id);setDraftError("");
  try{
   const {data}=await api.post(`/sync-ai/freelance/pilot/draft-requests/${item.id}/`,{decision:"archive"});
   setDraftRequests(data.requests||[]);
  }catch(error){setDraftError(error?.response?.data?.detail||"Could not archive request.");}
  finally{setDraftBusy("");}
 };

 const reviewWithOperationsAgent=async()=>{
  setAgentBusy(true);setAgentError("");setAgentReport(null);
  try {
   // Explicitly classified founder sample records; never mislabel as fresh Upwork research.
   const jobs=[
    {job_id:"2126506256568733077",title:"Community Grant Research & Proposal",category:"RESEARCH",proposal_competition:"unknown",human_performance_required:false},
    {job_id:"2126716851987611053",title:"Etsy Store Helper — Data Entry",category:"DATA_ENTRY",proposal_competition:"unknown",human_performance_required:false},
    {job_id:"2126259811823525088",title:"Home Services Phone Research & QA",category:"PHONE_CALLS",proposal_competition:"unknown",human_performance_required:true}
   ];
   const response=await api.post("/sync-ai/freelance/pilot/operations-intelligence/",{jobs});
   setAgentReport(response.data);
  } catch(error) {
   setAgentError(error?.response?.data?.detail || "Agent analysis is not available on this deployment. The backend must be enabled for the founder pilot.");
  } finally {setAgentBusy(false);}
 };
 const openSydney=()=>window.dispatchEvent(new CustomEvent("syncworks:victoria-open"));
 const stored=useMemo(()=>CONFIRMED.map(p=>({...p,local:items.find(x=>x.proposalId===p.id||x.upworkJobId===p.jobId)})),[items]);
 
 const saveCandidate=c=>{if(items.some(x=>x.upworkJobId===c.id)){setMessage("Already in your local SyncWorks queue and saved in Upwork.");return;}
  addJob({title:c.title,platform:"Upwork",url:c.url,type:c.price.includes("/hr")?"Hourly":"Fixed price",budget:c.price.includes("fixed")?100:0,upworkJobId:c.id,status:"Saved",source:"Upwork saved job confirmed 2026-11-28; not a live SyncWorks feed"});
  setMessage("Saved to this browser only. Upwork bookmark was confirmed Nov 28; no new application sent.");
 };
 const saveKnown=p=>{if(p.local)return setSelected(p);
  addJob({title:p.title,platform:"Upwork",url:p.url,type:p.amount.includes("/hr")?"Hourly":"Fixed price",budget:p.amount.includes("/hr")?0:Number(p.amount.replace(/[^0-9.]/g,"")),proposalId:p.id,upworkJobId:p.jobId,status:"Applied",source:"Upwork snapshot verified 2026-11-30; not live"});
  setMessage("Saved locally. This does not send an application.");
 };
 const card=(children,extra="")=><div className={cls+" "+extra}>{children}</div>;
 const select=(record)=>{setSelected(record);setMessage("");};
 const current=selected?.id?selected:null;
 return <main className="sw-upwork-stage sw-upwork-pipeline relative flex flex-col gap-3 overflow-hidden rounded-3xl p-3 sm:p-5" data-upwork-theme={appearance.theme||"legacy"} aria-label="Upwork AI pipeline">
  <header className="flex flex-wrap items-center justify-between gap-3">
   <div><div className="text-[10px] font-bold uppercase tracking-[.19em] sw-pipe-accent">SyncWorks / AI Workforce / Founder pilot</div><h1 className="text-2xl font-semibold">Upwork <span className="sw-pipe-accent">Income Pipeline</span></h1><p className="text-xs sw-pipe-muted">Verified Nov 30 application snapshot · No automatic Upwork synchronization</p></div>
   <div className="flex flex-wrap gap-2"><button className="sw-pipe-control rounded-xl border px-3 py-2 text-xs" onClick={openSydney}> <Bot size={14} className="inline"/> Sydney / Sync Assist</button><span className="sw-pipe-connection rounded-xl border sw-pipe-line px-3 py-2 text-xs" role="status">Automation not connected</span></div>
  </header>
  <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
   {[["Verified applications",String(CONFIRMED.length),"2 submitted · 2 invitations accepted"],["Saved jobs","3","Nov 28 bookmark snapshot"],["Connects snapshot",String(CONNECTS_SNAPSHOT),"Verified Nov 30 · not live"],["Verified active contracts","0","No funded contract confirmed"]].map(([label,value,description])=><section key={label} className={cls+" p-3"}><p className="text-[11px] sw-pipe-muted">{label}</p><strong className="block text-2xl">{value}</strong><small className="text-[10px] sw-pipe-muted">{description}</small></section>)}
  </div>
  <div className="flex flex-wrap items-center gap-2"><button type="button" className="sw-pipe-control rounded-xl border px-3 py-2 text-xs" onClick={()=>nav("/customer/freelance/workroom")}><FolderOpen size={14} className="inline"/> Open Contract Workroom demo</button><span className="sw-pipe-muted text-[11px]">Synthetic files only · no cloud storage yet</span></div>
  <nav aria-label="Pipeline sections" className="flex shrink-0 gap-2 overflow-x-auto pb-1">
   {[["pipeline","Pipeline"],["updates","Sydney updates"],["piper","Talk to Piper"],["discover","Shortlist"],["fit","AI fit review"],["operations","Freelance agent"],["agents","AI tasks"],["approvals","Approvals"]].map(([id,name])=><button type="button" key={id} onClick={()=>setTab(id)} aria-pressed={tab===id} className={"shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold "+(tab===id?"sw-pipe-active-border sw-pipe-active-bg sw-pipe-ink":"sw-pipe-line sw-pipe-muted")}>{name}</button>)}
  </nav>
  {tab==="updates"&&<SydneyFreelanceUpdates/>}
   {tab==="piper"&&<PiperTaskWorkroom/>}
   {tab==="pipeline"&&<div className="sw-pipe-applications flex min-h-0 flex-1 flex-col gap-3">
    <div className="flex shrink-0 items-center justify-between gap-3" aria-label="Application pages"><p className="text-xs sw-pipe-muted">Applications {applicationPage*2+1}–{Math.min(applicationPage*2+2,stored.length)} of {stored.length} · Verified snapshot</p><div className="flex shrink-0 items-center gap-2"><button type="button" aria-label="Previous applications" disabled={applicationPage===0} onClick={()=>setApplicationPage(p=>Math.max(0,p-1))} className="sw-pipe-control rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40">Previous</button><button type="button" aria-label="Next applications" disabled={(applicationPage+1)*2>=stored.length} onClick={()=>setApplicationPage(p=>p+1)} className="sw-pipe-control rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40">Next</button></div></div>
    <section className="sw-pipe-application-grid grid gap-3 lg:grid-cols-2">{stored.slice(applicationPage*2,applicationPage*2+2).map(p=><article key={p.id} className={cls+" p-4"}>
     <div className="mb-2 flex justify-between gap-2"><span className="text-[10px] uppercase tracking-wide sw-pipe-accent">{p.stage} · {p.submitted}</span><span className="text-xs font-bold">{p.amount}</span></div>
     <h2 className="text-sm font-semibold">{p.title}</h2><p className="mt-2 text-xs sw-pipe-muted">{p.details}</p><p className="mt-1 text-[11px] sw-pipe-accent">{p.note}</p>
     <div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>select(p)} className="sw-pipe-control rounded-lg border px-3 py-2 text-xs">Details & actions</button><button className="rounded-lg border sw-pipe-line px-3 py-2 text-xs" onClick={()=>saveKnown(p)}>{p.local?"Tracked locally":"Track locally"}</button><a className="rounded-lg border sw-pipe-line px-3 py-2 text-xs" href={p.url} target="_blank" rel="noopener noreferrer">Upwork <ExternalLink size={12} className="inline"/></a></div>
    </article>)}</section>
   </div>}
  {tab==="discover"&&<section className="grid gap-3 lg:grid-cols-2">{CANDIDATES.map(c=><article key={c.id} className={cls+" p-4"}><div className="flex items-center justify-between"><span className="text-xs sw-pipe-accent">Saved in Upwork · Review before applying</span><strong className="text-sm">{c.price}</strong></div><h2 className="mt-2 text-base font-semibold">{c.title}</h2><p className="mt-2 text-xs sw-pipe-muted">{c.reason}</p><p className="mt-2 text-xs sw-pipe-warning"><ShieldAlert size={13} className="inline"/> {c.risk}</p><div className="mt-4 flex gap-2"><button className="rounded-lg border sw-pipe-line px-3 py-2 text-xs" onClick={()=>saveCandidate(c)}>Save locally</button><a className="rounded-lg border sw-pipe-line px-3 py-2 text-xs" href={c.url} target="_blank" rel="noopener noreferrer">Full posting <ExternalLink size={12} className="inline"/></a></div></article>)}</section>}
  {tab==="fit"&&<section className="grid gap-3 lg:grid-cols-2" aria-label="AI suitability assessments">
    {AI_FIT_REVIEWS.map(c=><article key={c.id} className={cls+" p-4"}>
      <div className="flex items-center justify-between gap-2"><span className="sw-pipe-accent text-xs font-semibold">{c.tier} · {c.estimate} automation potential</span><strong className="text-xs">{c.price}</strong></div>
      <h2 className="mt-2 text-sm font-bold">{c.title}</h2>
      <p className="mt-2 text-xs sw-pipe-muted"><strong>AI can prepare:</strong> {c.work}</p>
      <p className="mt-2 text-xs sw-pipe-muted"><strong>Still needs verification:</strong> {c.remaining}</p>
      <p className="mt-2 text-xs sw-pipe-warning">{c.risk}</p>
      <p className="mt-2 text-xs sw-pipe-accent">Suggested terms: {c.bid}</p>
      <div className="mt-3 flex flex-wrap gap-2">
       {!c.submitted&&<button type="button" className="sw-pipe-control rounded-lg border px-3 py-2 text-xs" onClick={()=>setReviewed(a=>({...a,[c.id]:!a[c.id]}))} aria-pressed={!!reviewed[c.id]}>{reviewed[c.id]?"Marked for review":"Queue for review"}</button>}
       <a href={c.url} target="_blank" rel="noopener noreferrer" className="sw-pipe-control rounded-lg border px-3 py-2 text-xs">Open job <ExternalLink size={12} className="inline"/></a>
      </div>
    </article>)}
    <div className={cls+" p-4 lg:col-span-2"}><p className="text-xs sw-pipe-muted">Submitted records were verified November 30; unsubmitted assessment examples were inspected November 28. The labels are qualitative estimates, not measured AI completion percentages. Queue decisions remain on this screen only; they do not create drafts, submit bids, spend Connects, or synchronize with Sydney's server.</p>
    <p className="mt-2 text-xs sw-pipe-accent">{Object.values(reviewed).filter(Boolean).length} selected for later review</p></div>
  </section>}
  {tab==="operations"&&<section aria-label="Freelance Operations Agent" className="sw-pipe-agent-panel flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
    <div className={cls+" shrink-0 p-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
       <div className="flex items-center gap-2"><span aria-hidden="true" className="sw-pipe-control rounded-full border p-2"><Bot size={20}/></span><div><h2 className="text-sm font-bold">Freelance Operations Agent</h2><p className="text-[11px] sw-pipe-muted">Reports to Sydney · Opportunity intelligence</p></div></div>
       <div className="flex flex-wrap gap-2"><button type="button" className="sw-pipe-control rounded-xl border px-3 py-2 text-xs" onClick={openSydney}>Brief Sydney</button><button type="button" disabled={agentBusy} className="sw-pipe-primary rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50" onClick={reviewWithOperationsAgent}>{agentBusy?"Analyzing…":agentReport?"Reanalyze examples":"Analyze saved examples"}</button></div>
      </div>
      {!agentReport&&<p className="mt-2 text-xs sw-pipe-muted">Evaluate three dated sample opportunities. Rule-based pilot; no live Upwork feed, paid model calls, submitted proposals or Connects spent.</p>}
      {agentError&&<p role="alert" className="sw-pipe-warning mt-2 text-xs">{agentError}</p>}
    </div>
    {agentReport&&<div className={cls+" min-h-0 flex-1 p-3"} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs sw-pipe-accent font-semibold">Sydney's opportunity report · {agentReport.ranked?.length||0} reviewed</p><span className="text-[11px] sw-pipe-muted">Zero model calls · No external actions · Approval required</span></div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
       {(agentReport.ranked||[]).map(item=><button type="button" key={item.job_id} onClick={()=>setAgentDetail(item)} className="sw-pipe-control flex min-w-0 flex-col items-start justify-between gap-1 rounded-xl border p-3 text-left text-xs" aria-label={`Open details for ${item.title}`}>
        <span className="w-full font-semibold">{item.title}</span>
        <span className="sw-pipe-accent text-[10px] font-bold">{item.verdict.replaceAll("_"," ")}</span>
        <span className="sw-pipe-muted text-[11px]">{item.worker} · Score {item.score}</span>
        <span className="sw-pipe-accent text-[11px]">Open analysis & details</span>
       </button>)}
      </div>
      <p className="mt-2 text-[11px] sw-pipe-muted">Source: dated examples supplied to internal rules, not authenticated Upwork data. Select a card for warnings, specialist tasks and reasoning.</p>
    </div>}
   </section>}
  {tab==="agents"&&<section className="grid gap-2 lg:grid-cols-2">{WORKFLOW.map(t=><article key={t.id} className={cls+" p-4"}><div className="flex items-center justify-between gap-2"><strong className="text-sm">{t.name}</strong><span className="text-[10px] sw-pipe-accent">{t.state}</span></div><small className="sw-pipe-accent">{t.agent}</small><p className="mt-2 text-xs sw-pipe-muted">{t.detail}</p></article>)}</section>}
  {tab==="approvals"&&<section className={cls+" flex min-h-0 flex-col gap-3 overflow-auto p-4"}>
  <h2 className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18}/> Sydney's approval & draft desk</h2>
  <p className="text-xs sw-pipe-muted">These are durable, owner-only INTERNAL proposal draft requests. A client's Upwork reply, interview, offer, active contract or payment must be verified through the provider, not inferred from these records. Saving a request never sends a proposal or spends Connects.</p>
  {draftError&&<p role="alert" className="sw-pipe-warning text-xs">{draftError}</p>}
  {draftLoading&&<p className="text-xs sw-pipe-muted">Loading secure requests…</p>}
  <div className="grid gap-2 lg:grid-cols-2">
   <div className="sw-pipe-control rounded-xl border p-3"><h3 className="text-xs font-semibold">Request a proposal draft</h3>
    {CANDIDATES.map(c=><div key={c.id} className="mt-2 flex items-center justify-between gap-2 border-t sw-pipe-line pt-2">
      <span className="text-xs">{c.title}</span>
      <button type="button" disabled={!!draftBusy||draftLoading} className="sw-pipe-primary shrink-0 rounded-lg px-3 py-2 text-xs disabled:opacity-50" onClick={()=>requestInternalDraft(c)}>{draftBusy===c.id?"Saving…":"Request draft"}</button>
    </div>)}
   </div>
   <div className="sw-pipe-control rounded-xl border p-3"><h3 className="text-xs font-semibold">Server-saved draft requests · {draftRequests.filter(x=>x.status!=="ARCHIVED").length} active</h3>
    {draftRequests.length===0&&!draftLoading&&<p className="mt-3 text-xs sw-pipe-muted">No draft requests have been recorded. Select a candidate to add one.</p>}
    {draftRequests.slice(0,8).map(item=><div key={item.id} className="mt-2 flex items-center justify-between gap-2 border-t sw-pipe-line pt-2">
      <div className="min-w-0"><p className="text-xs font-semibold">{item.title}</p><p className="text-[11px] sw-pipe-muted">{item.status.replaceAll("_"," ")} · Internal only</p>{item.status==="CHECKLIST_PREPARED"&&<details className="mt-1 text-[11px] sw-pipe-muted"><summary className="cursor-pointer sw-pipe-accent">View prepared verification checklist</summary><ul className="mt-1 list-inside list-disc">{(item.checklist||[]).map((step,i)=><li key={i}>{step}</li>)}</ul></details>}</div>
      {item.status!=="ARCHIVED"&&<button type="button" disabled={!!draftBusy} className="sw-pipe-control rounded-lg border px-2 py-1.5 text-xs disabled:opacity-50" onClick={()=>archiveDraft(item)}>Archive</button>}
    </div>)}
   </div>
  </div>
 </section>}
  {message&&<p role="status" className="rounded-lg border sw-pipe-line sw-pipe-inset px-3 py-2 text-xs">{message}</p>}
  <footer className="mt-auto flex flex-wrap justify-between gap-2 border-t sw-pipe-line pt-3 text-[10px] sw-pipe-muted"><span>Snapshot at {new Date(SNAPSHOT_AT).toLocaleString()} · Upwork not authenticated to SyncWorks · Snapshot does not update automatically</span><button className="underline" onClick={()=>nav("/customer/freelance/earnings")}>Open earnings ledger</button></footer>
  {agentDetail&&<div className="fixed inset-0 z-[1000] flex items-center justify-center sw-pipe-overlay p-3" onMouseDown={()=>setAgentDetail(null)}><aside role="dialog" aria-modal="true" aria-label="Opportunity assessment details" onMouseDown={e=>e.stopPropagation()} className="max-h-[82dvh] w-full max-w-lg overflow-auto rounded-2xl border sw-pipe-line sw-pipe-modal p-5 shadow-2xl">
    <div className="flex items-center justify-between gap-2"><span className="text-xs sw-pipe-accent font-bold">Freelance Operations · {agentDetail.verdict.replaceAll("_"," ")}</span><button type="button" aria-label="Close assessment" onClick={()=>setAgentDetail(null)}><X size={20}/></button></div>
    <h2 className="mt-2 text-lg font-semibold">{agentDetail.title}</h2>
    <p className="mt-2 text-xs sw-pipe-muted">Assigned specialist: {agentDetail.worker} · Relative triage score: {agentDetail.score}</p>
    <h3 className="mt-4 text-sm font-semibold">What the agent can prepare</h3>
    <ul className="mt-1 list-inside list-disc text-xs sw-pipe-muted">{(agentDetail.agent_can_prepare||[]).map(task=><li key={task}>{task}</li>)}</ul>
    <h3 className="mt-4 text-sm font-semibold">Checks and requirements</h3>
    {(agentDetail.warnings||[]).length?<ul className="mt-1 list-inside list-disc text-xs sw-pipe-warning">{agentDetail.warnings.map((warn,i)=><li key={i}>{warn}</li>)}</ul>:<p className="mt-1 text-xs sw-pipe-muted">Verify job details and client authorization before any action.</p>}
    <p className="mt-4 text-xs sw-pipe-muted">This report is based on supplied sample attributes, not current Upwork provider records. It does not submit a proposal or authorize work.</p>
    <button type="button" className="sw-pipe-control mt-4 rounded-lg border px-3 py-2 text-xs" onClick={()=>setAgentDetail(null)}>Close</button>
   </aside></div>}
  {current&&<div className="fixed inset-0 z-[1000] flex items-center justify-center sw-pipe-overlay p-3" onMouseDown={()=>setSelected(null)}><aside role="dialog" aria-modal="true" aria-label="Application detail" onMouseDown={e=>e.stopPropagation()} className="max-h-[90dvh] w-full max-w-lg overflow-auto rounded-2xl border sw-pipe-line sw-pipe-modal p-5 shadow-2xl"><div className="flex justify-between"><span className="text-xs sw-pipe-accent">{current.stage}</span><button onClick={()=>setSelected(null)} aria-label="Close"><X size={19}/></button></div><h2 className="mt-2 text-lg font-semibold">{current.title}</h2><p className="mt-3 text-xs sw-pipe-muted">{current.details}</p><p className="mt-3 text-xs sw-pipe-accent">{current.note}</p><p className="mt-4 text-xs">Assigned: {current.bot} · Proposal ID: {current.id}</p><p className="mt-2 text-xs sw-pipe-muted">Snapshot verified November 30, 2026. Do not interpret local tracking as a current Upwork status.</p><div className="mt-5 flex gap-2"><a href={current.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border sw-pipe-line px-3 py-2 text-xs">View Upwork record</a><button className="rounded-xl border sw-pipe-line px-3 py-2 text-xs" onClick={()=>{setSelected(null);openSydney();}}>Ask Sydney</button></div></aside></div>}
 </main>;
}
