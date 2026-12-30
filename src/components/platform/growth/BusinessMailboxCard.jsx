import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../../api/client";
const ROOT="/platform-growth/business-inbox/";
const button="min-h-10 rounded-xl px-3 text-sm border border-[#5b5043] text-[#e0c5a0] disabled:opacity-50";
const PAGE_SIZE=4;

export function checkedBusinessConsentURL(raw){
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.host!=="login.microsoftonline.com"||url.username||url.password||
    !/^\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/oauth2\/v2\.0\/authorize$/i.test(url.pathname)||
    url.searchParams.getAll("scope").length!==1||url.searchParams.get("scope")!=="offline_access User.Read Mail.Read"||
    url.searchParams.getAll("redirect_uri").length!==1||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.searchParams.get("client_id")||"")||
    url.searchParams.get("response_type")!=="code"||
    url.searchParams.getAll("response_mode").length!==1||url.searchParams.get("response_mode")!=="form_post"||
    url.searchParams.get("code_challenge_method")!=="S256"||
    url.searchParams.get("redirect_uri")!=="https://api.syncworksapp.com/api/v1/platform-growth/business-inbox/oauth/callback/"||
    !url.searchParams.get("state")||!url.searchParams.get("code_challenge"))throw new Error("Invalid business consent link.");
  return url.href;
}

export default function BusinessMailboxCard(){
  const [open,setOpen]=useState(false),[status,setStatus]=useState(null),[rows,setRows]=useState(null),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const token=useRef(getToken()),epoch=useRef(0);
  function clear(){epoch.current++;setOpen(false);setStatus(null);setRows(null);setPage(0);setNotice("");setBusy(false);}
  useEffect(()=>{
    const check=()=>{const next=getToken();if(next!==token.current){token.current=next;clear();}};
    window.addEventListener("storage",check);window.addEventListener("focus",check);const timer=setInterval(check,1000);
    return()=>{window.removeEventListener("storage",check);window.removeEventListener("focus",check);clearInterval(timer);epoch.current++;};
  },[]);
  useEffect(()=>{
    const query=new URLSearchParams(window.location.search);
    if(query.has("business_mail")){
      // Callback flag never establishes connection. Read actual saved status only.
      query.delete("business_mail");window.history.replaceState(window.history.state,"",window.location.pathname+(query.size?"?"+query.toString():"")+window.location.hash);
      setOpen(true);refresh();
    }
  },[]);
  function current(n,t){return n===epoch.current&&t===getToken()&&t===token.current;}
  async function refresh(){
    const t=getToken();token.current=t;const n=++epoch.current;setStatus(null);setRows(null);setPage(0);setBusy(true);setNotice("");
    try{
      const r=await api.get(ROOT+"status/",{expectedAuthToken:t});
      if(current(n,t)&&r.data?.read_only===true)setStatus(r.data);
    }catch{if(current(n,t))setNotice("Private business mailbox settings unavailable.");}
    finally{if(current(n,t))setBusy(false);}
  }
  async function connect(){
    if(!status?.configured||busy)return;
    const t=getToken(),n=++epoch.current;setBusy(true);setRows(null);setNotice("");
    try{
      const r=await api.post(ROOT+"oauth/start/",{},{expectedAuthToken:t});
      if(current(n,t))window.location.assign(checkedBusinessConsentURL(r.data.authorization_url));
    }catch{if(current(n,t))setNotice("Business consent link unavailable. No account was connected.");}
    finally{if(current(n,t))setBusy(false);}
  }
  async function preview(){
    if(!status?.saved_authorization||busy)return;
    const t=getToken(),n=++epoch.current;setBusy(true);setRows(null);setPage(0);setNotice("");
    try{
      const r=await api.get(ROOT+"preview/",{expectedAuthToken:t});
      if(current(n,t)&&r.data?.read_only===true&&Array.isArray(r.data.rows))setRows(r.data.rows.slice(0,10));
    }catch{if(current(n,t)){setStatus(null);setNotice("Business mailbox read not confirmed. Refresh status or reconnect.");}}
    finally{if(current(n,t))setBusy(false);}
  }
  async function disconnect(){
    if(busy||!window.confirm("Clear only the business Outlook authorization from SyncWorks? No mailbox data is changed."))return;
    const t=getToken(),n=++epoch.current;setBusy(true);setRows(null);setPage(0);setNotice("");
    try{
      const r=await api.post(ROOT+"disconnect/",{},{expectedAuthToken:t});
      if(current(n,t)&&r.data?.disconnected===true){setStatus(s=>s?{...s,saved_authorization:false,verified_at:null}:null);setNotice("Local business Outlook authorization cleared. Microsoft consent may be revoked separately in My Apps.");}
    }catch{if(current(n,t))setNotice("Disconnect not confirmed. Refresh status.");}
    finally{if(current(n,t))setBusy(false);}
  }
  const visible=token.current===getToken()&&open;
  return <section className="rounded-2xl border border-[#39332b] bg-[#141414] p-4 text-[#f3e3ca]">
    <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">Business Outlook</h3><p className="text-xs text-neutral-300">Separate Microsoft 365 mailbox · read-only founder preview</p></div>
      <button type="button" className={button} onClick={()=>{if(open)clear();else{setOpen(true);refresh();}}}>{open?"Close":"Open business inbox"}</button>
    </div>
    {visible&&<div className="mt-3 grid gap-3">
      <p className="text-xs text-neutral-300">No personal or property mailbox access, sends, changes, automatic lead import, or calendar permissions. Only a manually requested preview of recent sender, subject and date.</p>
      {status&&<><div className="rounded-xl bg-black/40 p-3"><p className="text-sm break-all">{status.mailbox}</p><p className="text-xs mt-1">{!status.configured?"Setup not enabled":status.saved_authorization?"Saved authorization; latest identity check "+(status.verified_at?new Date(status.verified_at).toLocaleString():"recorded"):"Not connected"}</p></div>
        <div className="flex gap-2 flex-wrap"><button className={button} type="button" onClick={connect} disabled={!status.configured||busy}>{status.saved_authorization?"Reconnect business account":"Connect business account"}</button>
        <button className={button} type="button" onClick={preview} disabled={!status.saved_authorization||busy}>Preview business inbox</button>
        <button className={button} type="button" onClick={disconnect} disabled={busy}>Clear local authorization</button></div></>}
      <button type="button" className={button} onClick={refresh} disabled={busy}>Refresh status</button>
      {notice&&<p role="status" className="text-sm">{notice}</p>}
      {rows&&<div className="grid gap-2"><h4 className="text-sm font-semibold">Recent inbox metadata</h4>{rows.length===0&&<p className="text-sm">No recent messages in preview.</p>}
        {rows.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map((row,i)=><article key={i} className="rounded-xl border border-[#39332b] p-2 bg-black/40"><p className="font-medium text-sm break-words">{row.subject||"(No subject)"}</p><p className="text-xs break-all">{row.sender||"Unknown sender"}</p><p className="text-xs text-neutral-400">{row.received_at||"Date unavailable"} · {row.is_read?"Read":"Unread"}</p></article>)}
        <div className="flex justify-between items-center"><button className={button} disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><span className="text-xs">Page {page+1} of {Math.max(1,Math.ceil(rows.length/PAGE_SIZE))}</span><button className={button} disabled={(page+1)*PAGE_SIZE>=rows.length} onClick={()=>setPage(p=>p+1)}>Next</button></div>
      </div>}
    </div>}
  </section>;
}
