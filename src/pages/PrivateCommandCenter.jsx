import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {Link,Navigate} from "react-router-dom";
import {ArrowLeft,RefreshCw,ClipboardList,FolderKanban,CalendarDays,FileText,Download,ChevronLeft,ChevronRight,LayoutGrid,Inbox,NotebookText,Upload,BriefcaseBusiness,Wallet,HeartPulse,Building2,Dumbbell,Users,Trophy,Home,Lightbulb,ListChecks,AlertCircle,Sparkles} from "lucide-react";
import {useAuth} from "../auth/AuthContext";
import {projectsFounderAccess} from "../components/customer/projectsScope.mjs";
import api,{getToken} from "../api/client";
import {fetchPersonalCalendarEvents} from "../api/personalCalendarAgenda";
import {CATEGORIES,UNSORTED,categoryCounts,template,parseSummary,normalizeLocal,storageKey,localKey,accountItems,saveReviewedTask} from "./commandCenterModel.mjs";
import "./PrivateCommandCenter.css";

function useBounds(){
 const [bounds,setBounds]=useState({top:145,bottom:86});
 useLayoutEffect(()=>{
  const measure=()=>{const viewport=window.visualViewport,top=viewport?.offsetTop||0,end=Math.min(innerHeight,top+(viewport?.height||innerHeight));
   const headerEl=document.querySelector("[data-syncworks-global-header]");if(headerEl)ro?.observe(headerEl);const header=headerEl?.getBoundingClientRect();
   const start=Math.max(top,header?.height?header.bottom:top+10)+6;
   const docks=Array.from(document.querySelectorAll("nav[data-simple-customer-nav],nav.sw-role-mobile-nav,.sw-global-sync-launcher")).map(el=>{ro?.observe(el);return el.getBoundingClientRect()}).filter(r=>r.height&&r.width&&r.top>start);
   const bottom=Math.max(0,innerHeight-Math.max(start,Math.min(end-6,...docks.map(r=>r.top-6))));
   setBounds(v=>v.top===Math.round(start)&&v.bottom===Math.round(bottom)?v:{top:Math.round(start),bottom:Math.round(bottom)});};
  const queue=()=>measure();
  const ro=typeof ResizeObserver==="function"?new ResizeObserver(queue):null;
  document.querySelectorAll("[data-syncworks-global-header],nav[data-simple-customer-nav],nav.sw-role-mobile-nav,.sw-global-sync-launcher").forEach(el=>ro?.observe(el));
  const mo=typeof MutationObserver==="function"?new MutationObserver(queue):null;mo?.observe(document.body,{childList:true,subtree:true});
  queue();window.addEventListener("resize",queue);window.addEventListener("transitionend",queue,true);window.addEventListener("animationend",queue,true);window.visualViewport?.addEventListener("resize",queue);window.visualViewport?.addEventListener("scroll",queue);
  return()=>{ro?.disconnect();mo?.disconnect();window.removeEventListener("resize",queue);window.removeEventListener("transitionend",queue,true);window.removeEventListener("animationend",queue,true);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue)};
 },[]);return bounds;
}
const desktopCategoryIcons=[BriefcaseBusiness,Wallet,HeartPulse,Building2,Dumbbell,Users,Trophy,Home,Lightbulb];
const desktopTabIcons={Overview:LayoutGrid,Records:Inbox,Import:Upload,Notes:NotebookText};
const recordStatus=x=>String(x.status||"Unknown").toLowerCase().replace(/_/g," ");
const readLocal=key=>{try{return normalizeLocal(JSON.parse(localStorage.getItem(key)||"[]"))}catch{return []}};
function downloadNotes(notes){
 const grouped=new Map();for(const note of notes){const k=JSON.stringify([note.sourceDate,note.source]);if(!grouped.has(k))grouped.set(k,{sourceDate:note.sourceDate,source:note.source,items:[]});grouped.get(k).items.push({category:note.category,type:note.type,status:note.status,title:note.title});}
 const url=URL.createObjectURL(new Blob([JSON.stringify([...grouped.values()],null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="command-center-local-notes.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Center({ownerId}){
 const key=storageKey(ownerId),bounds=useBounds();
 const [notes,setNotes]=useState(()=>readLocal(key)),[rows,setRows]=useState([]),[loadState,setLoadState]=useState("loading");
 const [view,setView]=useState("Overview"),[category,setCategory]=useState("All"),[filter,setFilter]=useState("All"),[page,setPage]=useState(0);
 const [paste,setPaste]=useState(""),[staged,setStaged]=useState([]),[review,setReview]=useState(0),[notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[receipts,setReceipts]=useState({}),[detail,setDetail]=useState(null);
 const serial=useRef(0),active=useRef(true),writing=useRef(false);
 const session=useRef(getToken());
 const scopeValid=()=>active.current&&Boolean(session.current)&&session.current===getToken();
 async function refresh(){const seq=++serial.current;setLoadState("loading");setError("");try{const data=await fetchPersonalCalendarEvents({maxDurationMs:18000});if(scopeValid()&&seq===serial.current){setRows(data);setLoadState("ready")}}catch{if(scopeValid()&&seq===serial.current){setRows([]);setLoadState("unavailable");setError("Account records could not be confirmed. Refresh to try again.")}}}
 useEffect(()=>{active.current=true;refresh();return()=>{active.current=false;serial.current++}},[]);
 const account=useMemo(()=>accountItems(rows),[rows]);
 const unsorted=categoryCounts(account,UNSORTED);
 const openRecords=account.filter(x=>["OPEN","ACTIVE"].includes(x.status));
 const recentOpen=[...openRecords].sort((a,b)=>Number(b.id)-Number(a.id)).slice(0,3);
 const verifiedCount=n=>loadState==="ready"?n:"—";
 const current=account.filter(x=>(category==="All"||x.category===category)&&(filter==="All"||(filter==="Task"&&x.type==="Task")||(filter==="Project"&&x.type==="Project")||(filter==="Open"&&["OPEN","ACTIVE"].includes(x.status))||(filter==="Done"&&["DONE","COMPLETED"].includes(x.status))));
 const sorted=[...current].sort((a,b)=>Number(!["OPEN","ACTIVE"].includes(a.status))-Number(!["OPEN","ACTIVE"].includes(b.status))||Number(b.id)-Number(a.id));
 const perPage=3,maxPage=Math.max(0,Math.ceil(sorted.length/perPage)-1),selectedPage=Math.min(page,maxPage);
 const item=staged[review],marker=item?localKey(item):"";
 function openView(next,c="All"){setView(next);setCategory(c);setFilter("All");setPage(0);setError("");setNotice("");setDetail(null);}
 function reviewPaste(){try{const entries=parseSummary(paste);setStaged(entries);setReview(0);setReceipts({});setView("Review");setError("");setNotice("Review each item. Nothing has been saved.");}catch(e){setError(e.message)}}
 function saveLocal(item){
  if(item.type==="Task"||!scopeValid())return;
  const existing=notes.find(x=>localKey(x)===localKey(item));if(existing){setReceipts(v=>({...v,[marker]:"Already on this device"}));return}
  if(notes.length>=100){setError("Device note limit reached. Export and clear before adding more.");return}
  const next=[item,...notes];try{localStorage.setItem(key,JSON.stringify(next));setNotes(next);setReceipts(v=>({...v,[marker]:"Saved on this device only"}));setNotice("Local note saved. It is not in your account or Sydney.");}catch{setError("This browser could not save the note. Export or copy your summary instead.")}
 }
 async function saveTask(item){
  if(writing.current||busy||receipts[marker])return;
  writing.current=true;setBusy(true);setError("");setNotice("");
  try{
   const result=await saveReviewedTask({item,scopeValid,readFresh:()=>{window.dispatchEvent(new Event("syncworks:tasks-changed"));return fetchPersonalCalendarEvents({maxDurationMs:18000})},post:payload=>api.post("/personal-calendar/events/",payload,{timeout:45000,expectedAuthToken:session.current})});
   if(!scopeValid())return;
   if(result.status==="saved"){setReceipts(v=>({...v,[marker]:"Saved to your account"}));setNotice("One task saved. Open Tasks to see it; Sydney uses the existing account task feed when eligible for its brief.");window.dispatchEvent(new Event("syncworks:tasks-changed"));await refresh()}
   else if(result.status==="duplicate"){setReceipts(v=>({...v,[marker]:"Matching account task already exists"}));setNotice("Matching title/import already exists. No duplicate was created.");}
   else{setReceipts(v=>({...v,[marker]:"Unconfirmed — check Tasks"}));setError("Save could not be confirmed. No automatic retry. Check your account Tasks before trying again.")}
  }catch(e){if(scopeValid())setError(e.message||"Could not prepare the task. Nothing was automatically retried.")}
  finally{writing.current=false;if(scopeValid())setBusy(false)}
 }
 const localPages=Math.max(0,Math.ceil(notes.length/2)-1),localPage=Math.min(page,localPages);
 return <main className="cc-center" style={{"--cc-top":bounds.top+"px","--cc-bottom":bounds.bottom+"px"}} data-command-center>
  <header className="cc-header"><Link to="/customer" aria-label="Back to home"><ArrowLeft size={19}/></Link><div><small>PRIVATE FOUNDER PILOT</small><h1>Command Center</h1></div><button disabled={loadState==="loading"||busy} onClick={refresh} aria-label="Refresh account records"><RefreshCw size={18}/></button></header>
  <nav className="cc-tabs" aria-label="Command Center sections"><div className="cc-desktop-only cc-sidebar-label"><small>COMMAND CENTER</small><strong>My workspace</strong></div>{["Overview","Records","Import","Notes"].map(v=>{const Icon=desktopTabIcons[v];return <button key={v} aria-pressed={view===v||(v==="Import"&&view==="Review")} disabled={busy} onClick={()=>openView(v)}><Icon className="cc-desktop-only" size={18} aria-hidden="true"/><span>{v}</span><ChevronRight className="cc-desktop-only cc-nav-arrow" size={15} aria-hidden="true"/></button>})}<div className="cc-desktop-only cc-sidebar-brand"><img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/><strong>SyncWorks</strong></div></nav>
  <div className="cc-message" role={error?"alert":"status"}>{error||notice||(loadState==="ready"?"Account records synced. Categories use saved labels or linked apps.":loadState==="loading"?"Loading your account records…":"Account records are unavailable.")}</div>
  {view==="Overview"&&<section className="cc-overview">
   <div className="cc-main-dashboard">
    <div className="cc-desktop-only cc-summary-heading"><small>YOUR WORK AT A GLANCE</small><h2>Stay on top of what matters.</h2><p>One place to review existing tasks, projects and decisions.</p></div>
    <div className="cc-desktop-only cc-metrics" aria-label="Account overview metrics">
     <button onClick={()=>openView("Records")}><Inbox size={20}/><small>Account records</small><strong>{verifiedCount(account.length)}</strong></button>
     <button onClick={()=>{openView("Records");setFilter("Open")}}><ListChecks size={20}/><small>Open records</small><strong>{verifiedCount(openRecords.length)}</strong></button>
     <button onClick={()=>openView("Records",UNSORTED)}><AlertCircle size={20}/><small>Unsorted records</small><strong>{verifiedCount(unsorted.total)}</strong></button>
    </div>
    <div className="cc-desktop-only cc-section-title"><LayoutGrid size={17}/><h2>Responsibility areas</h2><small>Choose an area to review its records</small></div>
    <div className="cc-category" aria-label="Responsibility categories">{CATEGORIES.map((c,i)=>{const counts=categoryCounts(account,c),Icon=desktopCategoryIcons[i];return <button key={c} onClick={()=>openView("Records",c)}><Icon className="cc-desktop-only cc-area-icon" size={22} aria-hidden="true"/><strong>{c}</strong><small>{loadState==="ready"?counts.open+" open · "+counts.total+" total":"—"}</small><ChevronRight className="cc-desktop-only cc-area-arrow" size={15} aria-hidden="true"/></button>})}</div>
   </div>
   <aside className="cc-dashboard-rail">
    <div className="cc-desktop-only cc-section-title"><AlertCircle size={17}/><h2>Needs review</h2></div>
    <div className="cc-overview-actions"><button className="cc-all" onClick={()=>openView("Records")}>All records {loadState==="ready"?"· "+account.length:""}</button><button className="cc-unsorted" onClick={()=>openView("Records",UNSORTED)}><strong>Review Unsorted {loadState==="ready"?"· "+unsorted.total:""}</strong><small>{loadState==="ready"?unsorted.open+" open · review saved categories":"Not yet loaded"}</small></button></div>
    <section className="cc-desktop-only cc-recent" aria-label="Recent open records"><div className="cc-section-title"><ListChecks size={17}/><h2>Recent open records</h2></div>
      {loadState==="ready"?recentOpen.length?recentOpen.map(row=><button key={row.id} title={row.title} onClick={()=>{openView("Records",row.category);setFilter("Open");setDetail(row)}}><span><strong>{row.title}</strong><small>{row.category} · {row.type}</small></span><ChevronRight size={15}/></button>):<p>No open records.</p>:<p>Account records not yet confirmed.</p>}
    </section>
    <div className="cc-desktop-only cc-section-title"><Sparkles size={17}/><h2>Quick access</h2></div>
    <div className="cc-links"><Link to="/customer/tasks"><ClipboardList size={15}/> Tasks</Link><Link to="/customer/projects?scope=personal"><FolderKanban size={15}/> Projects</Link><Link to="/calendar"><CalendarDays size={15}/> Calendar</Link><Link to="/sync/assist/chief"><FileText size={15}/> Sydney Brief</Link></div>
   </aside>
  </section>}
  {view==="Records"&&<section className="cc-body">
   <div className="cc-select"><label>Area<select value={category} onChange={e=>{setCategory(e.target.value);setPage(0);setDetail(null)}}>{["All",...CATEGORIES,UNSORTED].map(x=><option key={x}>{x}</option>)}</select></label><label>Show<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);setDetail(null)}}>{["All","Open","Done","Task","Project"].map(x=><option key={x}>{x}</option>)}</select></label></div>
   <div className="cc-list">{loadState==="ready"&&sorted.slice(selectedPage*perPage,(selectedPage+1)*perPage).map(row=><button className="cc-card" key={row.id} onClick={()=>setDetail(detail?.id===row.id?null:row)}><small>{row.category} · {row.type} · {recordStatus(row)}</small><strong>{row.title}</strong><small>{row.sourceDate?row.sourceDate+" · ":""}{row.source} · {row.categoryEvidence}</small></button>)}{loadState==="ready"&&!sorted.length&&<p>No matching account records. Use Review Unsorted for records without a matching saved category.</p>}{loadState!=="ready"&&<p>Account records are not confirmed.</p>}</div>
   {detail&&<div role="status" className="cc-detail"><strong>{detail.title}</strong><span>{detail.categoryEvidence}. {detail.category===UNSORTED?"Review the original record; no category has been silently assigned.":detail.type==="Task"?"Open Tasks to update status.":"Open Projects to update status."}</span>{detail.category===UNSORTED&&detail.type==="Task"&&<small>Use the task’s Sydney planning details to review its saved category when appropriate. Command Center does not change account metadata.</small>}<Link to={detail.type==="Task"?"/customer/tasks":"/customer/projects?scope="+(detail.raw.metadata.project_type==="BUSINESS"?"business":"personal")}>Open original {detail.type.toLowerCase()}</Link></div>}
   <div className="cc-pager"><button aria-label="Previous page" disabled={selectedPage===0} onClick={()=>{setPage(selectedPage-1);setDetail(null)}}><ChevronLeft size={18}/></button><span>{selectedPage+1} / {maxPage+1}</span><button aria-label="Next page" disabled={selectedPage===maxPage} onClick={()=>{setPage(selectedPage+1);setDetail(null)}}><ChevronRight size={18}/></button></div>
  </section>}
  {view==="Import"&&<section className="cc-body cc-import"><p>Paste only a reviewed, structured summary. No chat history is accessed. Review one action at a time.</p><button onClick={()=>setPaste(template)}>Use fictional example</button><label>Summary JSON<textarea value={paste} onChange={e=>setPaste(e.target.value.slice(0,18000))} placeholder="Paste approved summary here" spellCheck={false}/></label><button className="cc-primary" onClick={reviewPaste} disabled={!paste.trim()}>Review summary</button></section>}
  {view==="Review"&&item&&<section className="cc-body">
   <div className="cc-review"><small>{item.sourceDate} · {item.source}</small><small>{item.category} · {item.type} · {item.status}</small><strong>{item.title}</strong><span>{receipts[marker]||(item.type==="Task"?(item.status==="Open"?"Adds one unscheduled task to your existing account.":"Only Open tasks can be created. Done or Review stays unsaved."):"This decision or note stays on this device only. It does not sync.")}</span></div>
   {item.type==="Task"?<button className="cc-primary" disabled={busy||!!receipts[marker]||item.status!=="Open"} onClick={()=>saveTask(item)}>{busy?"Checking and saving…":"Confirm: save one task"}</button>:<button className="cc-primary" disabled={!!receipts[marker]} onClick={()=>saveLocal(item)}>Confirm: keep local note</button>}
   <div className="cc-pager"><button aria-label="Previous summary item" disabled={busy||review===0} onClick={()=>setReview(review-1)}><ChevronLeft size={18}/></button><span>Item {review+1} / {staged.length}</span><button aria-label="Next summary item" disabled={busy||review===staged.length-1} onClick={()=>setReview(review+1)}><ChevronRight size={18}/></button></div>
   <button disabled={busy} onClick={()=>openView("Import")}>Back to summary</button>
  </section>}
  {view==="Notes"&&<section className="cc-body"><p>Decisions and notes are device-local only. They are not in Sydney or your account. Avoid confidential material on a shared device. Export groups can be pasted one at a time.</p><div className="cc-list">{notes.slice(localPage*2,(localPage+1)*2).map(row=><article className="cc-card" key={localKey(row)}><small>{row.category} · {row.type} · {row.status}</small><strong>{row.title}</strong><small>{row.sourceDate} · {row.source}</small></article>)}{!notes.length&&<p>No local notes yet. Use Import to review a summary.</p>}</div>
   <div className="cc-pager"><button aria-label="Previous note page" disabled={localPage===0} onClick={()=>setPage(localPage-1)}><ChevronLeft size={18}/></button><span>{localPage+1} / {localPages+1}</span><button aria-label="Next note page" disabled={localPage===localPages} onClick={()=>setPage(localPage+1)}><ChevronRight size={18}/></button></div>
   <div className="cc-select"><button disabled={!notes.length} onClick={()=>downloadNotes(notes)}><Download size={16}/> Export local notes</button><button disabled={!notes.length} onClick={()=>{if(window.confirm("Clear local Command Center notes on this device? Account tasks are unchanged.")){try{localStorage.removeItem(key);setNotes([]);setPage(0);setNotice("Local notes cleared.")}catch{setError("Could not clear local notes")}}}}>Clear local notes</button></div>
  </section>}
 </main>
}
export default function PrivateCommandCenter(){const {user}=useAuth();if(!projectsFounderAccess(user)||!storageKey(user?.id))return <Navigate to="/customer" replace/>;return <Center key={String(user.id)} ownerId={String(user.id)}/>}
