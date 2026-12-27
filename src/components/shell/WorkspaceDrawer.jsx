import React,{useEffect,useRef} from "react";
import {createPortal} from "react-dom";
import {useMobileDrawerViewport} from "./useMobileDrawerViewport";
import "./WorkspaceDrawer.css";

// Native top-layer modal: keeps current route mounted, supplies background
// inertness, keyboard focus containment and focus return to the opener.
export default function WorkspaceDrawer({label,variant="side",onDismiss,children,...rest}) {
 const ref=useRef(null);
 useMobileDrawerViewport(ref);
 useEffect(()=>{
  const modal=ref.current;
  if(!modal)return;
  if(!modal.open)modal.showModal();
  return ()=>{if(modal.open)modal.close();};
 },[]);
 return createPortal(
  <dialog {...rest} ref={ref} aria-label={label} aria-modal="true"
   className="sw-flow-drawer" data-flow-variant={variant}
   onCancel={event=>{event.preventDefault();onDismiss();}}
   onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onDismiss();}}>
   {children}
  </dialog>, document.body);
}
