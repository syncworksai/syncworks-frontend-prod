import {useEffect,useLayoutEffect} from "react";
import {mobileAppsBounds} from "../customer/customerMobileLayout.mjs";

export function useAnchoredPhoneDrawer(ref,active,dockSelector="nav.sw-role-mobile-nav") {
 useLayoutEffect(()=>{
  const layer=ref.current;
  if(!active||!layer)return;
  let frame=0;
  const header=document.querySelector('[data-syncworks-global-header="true"]');
  const dock=document.querySelector(dockSelector);
  const viewport=window.visualViewport;
  const measure=()=>{
   frame=0;
   const h=header?.getBoundingClientRect(),d=dock?.getBoundingClientRect();
   const bounds=mobileAppsBounds(window.innerHeight,h?.height?h.bottom:null,d?.height?d.top:null,viewport?.offsetTop,viewport?.height);
   layer.style.setProperty("--sw-phone-drawer-top",bounds.top+"px");
   layer.style.setProperty("--sw-phone-drawer-bottom",bounds.bottom+"px");
   layer.dataset.phoneDrawerBounds="true";
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  measure();
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(schedule):null;
  if(header)observer?.observe(header);
  if(dock)observer?.observe(dock);
  window.addEventListener("resize",schedule);
  viewport?.addEventListener("resize",schedule);
  viewport?.addEventListener("scroll",schedule);
  return ()=>{
   observer?.disconnect();window.removeEventListener("resize",schedule);
   viewport?.removeEventListener("resize",schedule);viewport?.removeEventListener("scroll",schedule);
   if(frame)cancelAnimationFrame(frame);
   delete layer.dataset.phoneDrawerBounds;
   layer.style.removeProperty("--sw-phone-drawer-top");layer.style.removeProperty("--sw-phone-drawer-bottom");
  };
 },[ref,active,dockSelector]);
}

export function usePhoneDrawerFocus(ref,active,selector,restore=false) {
 useEffect(()=>{
  const panel=active?ref.current?.querySelector(selector):null;
  if(!panel)return;
  const original=document.activeElement;
  const nodes=()=>[...panel.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(node=>node.tabIndex>=0&&node.getClientRects().length>0&&!node.closest("[inert],[aria-hidden=true]"));
  const frame=requestAnimationFrame(()=>{
   if(restore&&!panel.contains(document.activeElement))nodes()[0]?.focus({preventScroll:true});
  });
  const onKey=event=>{
   if(event.key!=="Tab"||document.querySelector("dialog[open]"))return;
   const items=nodes();if(!items.length)return;
   const index=items.indexOf(document.activeElement);
   if(index===-1||event.shiftKey&&index===0||!event.shiftKey&&index===items.length-1){
    event.preventDefault();items[event.shiftKey?items.length-1:0].focus({preventScroll:true});
   }
  };
  document.addEventListener("keydown",onKey);
  return ()=>{
   cancelAnimationFrame(frame);document.removeEventListener("keydown",onKey);
   if(restore&&original?.isConnected&&!document.querySelector("dialog[open]")&&(!document.activeElement||document.activeElement===document.body||panel.contains(document.activeElement)))original.focus?.({preventScroll:true});
  };
 },[ref,active,selector,restore]);
}
