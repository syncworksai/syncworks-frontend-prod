import React,{useRef,useState} from "react";
import {Share2,Copy,X} from "lucide-react";
export const PUBLIC_SYNCWORKS_SHARE_URL="https://syncworksapp.com/get-started";
// Intentional public signup URL only. Never derive shared content from the
// signed-in location, account, current workspace, tokens or private routes.
export default function DesktopPublicShare(){
 const dialog=useRef(null),opener=useRef(null),input=useRef(null);
 const [status,setStatus]=useState("");
 const open=()=>{setStatus("");dialog.current?.showModal()};
 const close=()=>{dialog.current?.close();window.setTimeout(()=>opener.current?.focus(),0)};
 const copy=async()=>{try{if(!navigator.clipboard?.writeText)throw new Error("clipboard unavailable");await navigator.clipboard.writeText(PUBLIC_SYNCWORKS_SHARE_URL);setStatus("Public link copied.")}catch{input.current?.focus();input.current?.select();setStatus("Select and copy the public link.")}};
 const share=async()=>{try{await navigator.share({title:"SyncWorks",text:"Discover SyncWorks",url:PUBLIC_SYNCWORKS_SHARE_URL});setStatus("Share options completed.")}catch(error){if(error?.name!=="AbortError"){setStatus("Sharing is unavailable. Copy the public link instead.");}}};
 return <><button ref={opener} type="button" onClick={open} aria-label="Share SyncWorks" title="Share SyncWorks"><Share2 size={22}/></button>
 <dialog ref={dialog} className="sw-desktop-share-dialog" aria-label="Share SyncWorks" onCancel={event=>{event.preventDefault();close()}}><header><h2>Share SyncWorks</h2><button type="button" onClick={close} aria-label="Close share dialog"><X size={19}/></button></header><p>Share the public signup link. Your account and workspace stay private.</p><label htmlFor="sw-public-share-link">Public app link</label><input ref={input} id="sw-public-share-link" readOnly value={PUBLIC_SYNCWORKS_SHARE_URL} onFocus={event=>event.target.select()}/><div className="sw-desktop-share-controls"><button type="button" onClick={copy}><Copy size={16}/> Copy link</button>{typeof navigator.share==="function"&&<button type="button" onClick={share}><Share2 size={16}/> Share…</button>}</div><p role="status">{status}</p></dialog></>;
}
