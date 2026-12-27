import React,{useState,useEffect} from "react";
import WorkspaceDrawer from "../shell/WorkspaceDrawer";
import "./PortalPhoneFlow.css";
// Only presentation: the role-scoped portal owns its own data and handlers.
export function PortalInlinePanel({title,busy,onClose,error,notice,children}){
 const [phone,setPhone]=useState(()=>window.matchMedia("(max-width:767px)").matches),[open,setOpen]=useState(false);
 useEffect(()=>{const media=window.matchMedia("(max-width:767px)");const update=()=>setPhone(media.matches);media.addEventListener("change",update);return()=>media.removeEventListener("change",update)},[]);
 const dismiss=()=>{if(!busy){setOpen(false);onClose?.()}};
 if(!phone)return <>{children}</>;
 return <><button type="button" className="sw-portal-flow-trigger" aria-expanded={open} onClick={()=>setOpen(true)}>{title}<span aria-hidden="true">›</span></button>
 {open?<WorkspaceDrawer label={title} variant="side" data-pm-portal-flow="inline" onDismiss={dismiss}><div data-flow-content className="sw-portal-flow-content"><header><strong>{title}</strong><button type="button" disabled={busy} onClick={dismiss} aria-label={"Close "+title}>×</button></header>{error?<p role="alert">{error}</p>:null}{notice?<p role="status">{notice}</p>:null}{children}</div></WorkspaceDrawer>:null}</>;
}
