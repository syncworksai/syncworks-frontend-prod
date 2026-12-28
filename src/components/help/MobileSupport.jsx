import React,{useEffect,useRef,useState} from "react";
import { ArrowLeft,ChevronRight,LifeBuoy,X } from "lucide-react";
import {useAnchoredPhoneDrawer} from "../shell/useAnchoredPhoneDrawer";
import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import "./HelpCenterPhone.css";

export default function MobileSupport({initialView,back,nav,items,selected,setSelected,form,setForm,kindOptions,business,canAttachBusiness,loading,listErr,err,ok,submitting,filterStatus,setFilterStatus,searchQ,setSearchQ,loadList,submit,fmtDate,kindLabel}){
 const ref=useRef(null);useAnchoredPhoneDrawer(ref,true);
 const [compose,setCompose]=useState(initialView==="new"),[review,setReview]=useState(false);
 useEffect(()=>{if(initialView==="new"){setCompose(true);setReview(false)}else if(initialView==="history"){setCompose(false);setReview(false)}},[initialView]);
 useEffect(()=>{if(selected){setCompose(false);setReview(false)}},[selected]);
 const close=()=>{if(!submitting){setSelected(null);setCompose(false);setReview(false)}};
 const field=(key,value)=>setForm(current=>({...current,[key]:value}));
 const reviewReady=!!form.body.trim();
 return <main ref={ref} data-support-phone="true" className="sw-support-phone" aria-label="Support tickets">
  <header><button type="button" aria-label="Back" onClick={()=>nav(back)}><ArrowLeft size={20}/></button><div><h1>Support tickets</h1><small>Track platform support requests</small></div></header>
  <div className="sw-support-actions"><button type="button" onClick={()=>{setSelected(null);setCompose(true);setReview(false)}}><LifeBuoy size={17}/>New ticket</button><button type="button" onClick={()=>nav("/learn",{state:{returnTo:back}})}>Quick Help</button></div>
  <section className="sw-help-search"><label htmlFor="sw-support-status">Ticket status</label><select id="sw-support-status" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">All tickets</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="CLOSED">Closed</option></select><input type="search" aria-label="Search my support tickets" value={searchQ} onChange={e=>setSearchQ(e.target.value)} placeholder="Search tickets"/></section>
  {ok&&<p role="status">{ok}</p>}
  <div className="sw-support-list" aria-label="My support requests">{loading?<p role="status">Loading requests…</p>:listErr?<><p role="alert">{listErr}</p><button type="button" onClick={()=>loadList()}>Retry</button></>:!items.length?<p>No matching support tickets.</p>:items.map(row=><button type="button" key={row.id} onClick={()=>{setCompose(false);setSelected(row)}}><span><strong>{row.title||"Support request"}</strong><small>#{row.id} · {kindLabel(row.kind)} · {row.status}</small></span><ChevronRight size={17}/></button>)}</div>
  <footer className="sw-support-actions"><button type="button" onClick={()=>loadList()}>Refresh tickets</button></footer>
  {(compose||selected)&&<ResponsiveWorkspaceDrawer label={selected?"Support request":"Create support ticket"} variant="side" onDismiss={close} drawerProps={{"data-support-sheet":"true"}}>{()=> <div className="sw-support-sheet"><header><h2>{selected?selected.title||"Support request":review?"Review ticket":"New support ticket"}</h2><button type="button" aria-label="Close support ticket" disabled={submitting} onClick={close}><X size={20}/></button></header><div className="sw-support-sheet-body">
   {selected?<><p>Request #{selected.id} · {kindLabel(selected.kind)} · {selected.status}</p><small>{fmtDate(selected.created_at)}</small><p style={{whiteSpace:"pre-wrap"}}>{selected.body}</p><p>This request is recorded in SyncWorks Support. No response time is guaranteed.</p></>:review?<><p>Category: {kindLabel(form.kind)}</p><p>Subject: {form.title||"Support request"}</p><p>{canAttachBusiness&&form.include_business?"Business: "+business.name:"Personal / no business attached"}</p><p style={{whiteSpace:"pre-wrap"}}>{form.body}</p><p>Send this request to SyncWorks Support? No external email delivery is promised.</p></>:<>
   <p>Do not include passwords, verification codes or full bank/card information.</p>
   <label>Topic<select value={form.kind} onChange={e=>field("kind",e.target.value)}>{kindOptions.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
   <label>Subject (optional)<input value={form.title} onChange={e=>field("title",e.target.value)} maxLength={140} placeholder="Short summary"/></label>
   {canAttachBusiness&&<label className="sw-support-attachment"><input type="checkbox" checked={form.include_business} onChange={e=>field("include_business",e.target.checked)}/>Attach {business.name} (optional)</label>}
   <label>Description<textarea value={form.body} onChange={e=>field("body",e.target.value)} maxLength={10000} placeholder="What happened?"/></label></>}
   {err&&<p role="alert">{err}</p>}
  </div><footer>{selected?<button type="button" onClick={close}>Done</button>:review?<><button type="button" disabled={submitting} onClick={()=>setReview(false)}>Back to edit</button><button type="button" disabled={submitting||!reviewReady} onClick={submit}>{submitting?"Sending…":"Send ticket"}</button></>:<><button type="button" onClick={close}>Close</button><button type="button" disabled={!reviewReady} onClick={()=>setReview(true)}>Review ticket</button></>}</footer></div>}</ResponsiveWorkspaceDrawer>}
 </main>;
}
