import React,{useEffect,useState} from "react";
import WorkspaceDrawer from "./WorkspaceDrawer";

// Desktop retains contextual anchored popovers; on a phone the same content
// becomes a native, keyboard-aware modal sheet.
export default function ResponsiveWorkspaceDrawer({label,onDismiss,desktopProps,motionEnabled=true,variant="sheet",drawerProps={},children}) {
 const [phone,setPhone]=useState(()=>window.matchMedia("(max-width:767px)").matches);
 useEffect(()=>{
  const media=window.matchMedia("(max-width:767px)");
  const update=()=>setPhone(media.matches);
  update();media.addEventListener("change",update);
  return ()=>media.removeEventListener("change",update);
 },[]);
 return phone?<WorkspaceDrawer {...drawerProps} variant={variant} data-flow-motion={motionEnabled?"on":"off"} label={label} onDismiss={onDismiss}>{children(true)}</WorkspaceDrawer>:<div {...desktopProps}>{children(false)}</div>;
}
