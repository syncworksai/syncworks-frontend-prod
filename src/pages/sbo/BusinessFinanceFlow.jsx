import React,{useEffect,useState} from "react";
import WorkspaceDrawer from "../../components/shell/WorkspaceDrawer";
import "./BusinessFinanceFlow.css";
export function useBusinessFinancePhone(){
 const [phone,setPhone]=useState(()=>window.matchMedia("(max-width:767px)").matches);
 useEffect(()=>{const media=window.matchMedia("(max-width:767px)");const update=()=>setPhone(media.matches);media.addEventListener("change",update);return()=>media.removeEventListener("change",update)},[]);
 return phone;
}
// Keep existing desktop inline content and drafts. Phone opens a native sheet.
export function BusinessFinancePanel({title,open,onOpen,onClose,busy=false,error,message,children}){
 const phone=useBusinessFinancePhone(),[local,setLocal]=useState(false);
 const visible=open??local;
 const dismiss=()=>{if(!busy){if(onClose)onClose();else setLocal(false)}};
 if(!phone)return <>{children}</>;
 return <><button type="button" className="sw-business-finance-panel-trigger" aria-expanded={visible} onClick={()=>onOpen?onOpen():setLocal(true)}>{title}<span aria-hidden="true">›</span></button>
 {visible?<WorkspaceDrawer label={title} variant="side" data-sbo-finance-native="panel" onDismiss={dismiss}><div data-flow-content className="sw-business-finance-panel"><header><strong>{title}</strong><button type="button" disabled={busy} onClick={dismiss} aria-label={"Close "+title}>×</button></header>{error?<p role="alert">{error}</p>:null}{message?<p role="status">{message}</p>:null}{children}</div></WorkspaceDrawer>:null}</>;
}
export function BusinessFinanceDetail({active,label,onClose,children,error,message}){
 const phone=useBusinessFinancePhone();
 if(!phone)return <div className={active?"sw-sbo-finance-detail sw-sbo-finance-drawer space-y-3":"hidden"}>{children}</div>;
 return active?<WorkspaceDrawer label={label} variant="side" data-sbo-finance-native="detail" onDismiss={onClose}><div data-flow-content className="sw-sbo-finance-detail sw-sbo-finance-drawer space-y-3">{error?<p role="alert">{error}</p>:null}{message?<p role="status">{message}</p>:null}{children}</div></WorkspaceDrawer>:null;
}
