import {useEffect,useRef} from "react";
import {pmMobileInsets} from "../components/pm/pmViewportMath.mjs";

// Measure existing visible chrome; no reads, polling or mutations of business records.
export function useMobileBusinessViewport(enabled=true){
 const ref=useRef(null);
 useEffect(()=>{
  if(!enabled||!ref.current)return;
  const el=ref.current,media=window.matchMedia("(max-width:767px)");
  let frame=0;
  const rect=selector=>{const n=document.querySelector(selector);if(!n)return null;const s=getComputedStyle(n),r=n.getBoundingClientRect();return s.display!=="none"&&s.visibility!=="hidden"&&r.height&&r.width?r:null;};
  const measure=()=>{frame=0;if(!media.matches){el.style.removeProperty("--sw-specialty-top");el.style.removeProperty("--sw-specialty-bottom");return;}
    const top=rect("[data-syncworks-global-header]")?.bottom??115;
    const docks=["nav.sw-role-mobile-nav",".sw-business-assist-dock",".sw-mobile-bots-dock",".sw-pm-assist-dock"].map(rect).filter(Boolean);
    const b=pmMobileInsets(window.innerHeight,top,docks.map(r=>r.top));
    el.style.setProperty("--sw-specialty-top",b.top+"px");el.style.setProperty("--sw-specialty-bottom",b.bottom+"px");};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const observer=new ResizeObserver(schedule);observer.observe(el);
  const change=new MutationObserver(schedule);change.observe(document.body,{childList:true,subtree:true});
  window.addEventListener("resize",schedule);window.visualViewport?.addEventListener("resize",schedule);measure();
  return()=>{observer.disconnect();change.disconnect();window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);if(frame)cancelAnimationFrame(frame);el.style.removeProperty("--sw-specialty-top");el.style.removeProperty("--sw-specialty-bottom");};
 },[enabled]);
 return ref;
}
