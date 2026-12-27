import {useEffect} from "react";
import {drawerViewport} from "./mobileDrawerViewport.mjs";

export function useMobileDrawerViewport(ref) {
 useEffect(()=>{
  const element=ref.current;
  if(!element)return;
  const viewport=window.visualViewport;
  const measure=()=>{
   const bounds=drawerViewport(window.innerHeight,viewport);
   element.style.setProperty("--sw-drawer-view-top",bounds.top+"px");
   element.style.setProperty("--sw-drawer-view-bottom",bounds.bottom+"px");
  };
  measure();
  window.addEventListener("resize",measure);
  viewport?.addEventListener("resize",measure);
  viewport?.addEventListener("scroll",measure);
  return ()=>{
   window.removeEventListener("resize",measure);
   viewport?.removeEventListener("resize",measure);
   viewport?.removeEventListener("scroll",measure);
   element.style.removeProperty("--sw-drawer-view-top");
   element.style.removeProperty("--sw-drawer-view-bottom");
  };
 },[ref]);
}
