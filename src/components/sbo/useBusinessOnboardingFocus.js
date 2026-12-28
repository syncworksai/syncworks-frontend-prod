import {useEffect} from "react";
import {onboardingFocusScroll} from "./businessOnboardingLayout.mjs";

// Adjust only the form's internal scrolling region when iOS shifts/resizes its
// visual viewport. Never scroll the entire document or dismiss the keyboard.
export function useBusinessOnboardingFocus(ref,active){
 useEffect(()=>{
  const body=ref.current;
  if(!active||!body||!window.matchMedia("(max-width:767px)").matches)return;
  let frame=0;
  const reveal=()=>{
   frame=0;
   const field=document.activeElement;
   if(!field||!body.contains(field)||!field.matches("input:not([type=checkbox]):not([type=radio]),textarea,select"))return;
   const shift=onboardingFocusScroll(body.getBoundingClientRect(),field.getBoundingClientRect());
   if(shift)body.scrollTop+=shift;
  };
  const queue=()=>{if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(reveal);};
  body.addEventListener("focusin",queue);
  window.addEventListener("resize",queue);
  window.visualViewport?.addEventListener("resize",queue);
  window.visualViewport?.addEventListener("scroll",queue);
  return()=>{cancelAnimationFrame(frame);body.removeEventListener("focusin",queue);window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue);};
 },[ref,active]);
}
