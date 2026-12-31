import React,{useId,useRef} from "react";
import {Info,X} from "lucide-react";
import "./ConnectionInfo.css";

export const INTEGRATION_REQUEST="/support?view=new&integration=1&return=%2Fcustomer%2Fsettings";
export default function ConnectionInfo({title,children}){
 const ref=useRef(null),trigger=useRef(null),id=useId();
 const close=()=>ref.current?.close();
 return <><button ref={trigger} type="button" className="sw-connection-info" aria-label={`Information about ${title}`} onClick={()=>ref.current?.showModal()}><Info size={19}/></button><dialog ref={ref} className="sw-connection-info-dialog" aria-labelledby={id} onCancel={event=>{event.preventDefault();close()}} onClose={()=>trigger.current?.focus()}><header><h2 id={id}>{title}</h2><button type="button" aria-label="Close information" onClick={close} autoFocus><X size={20}/></button></header><div className="sw-connection-info-copy">{children}</div></dialog></>;
}
