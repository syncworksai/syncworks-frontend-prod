import {useEffect,useState} from "react";
import {isCustomerPhoneViewport} from "./customerMobileLayout.mjs";
const PHONE_UA=/iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|IEMobile|Opera Mini/i;
function readPhone(){
  if(typeof window==="undefined"||typeof navigator==="undefined")return false;
  const width=window.innerWidth||document.documentElement.clientWidth||0;
  const height=window.innerHeight||document.documentElement.clientHeight||0;
  return isCustomerPhoneViewport(width,height,PHONE_UA.test(String(navigator.userAgent||"")),Boolean(window.matchMedia?.("(pointer: coarse)")?.matches));
}
export default function useCustomerPhoneMode(){
 const [phone,setPhone]=useState(readPhone);
 useEffect(()=>{
   let frame=0;
   const update=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(()=>setPhone(readPhone()));};
   update();window.addEventListener("resize",update);window.addEventListener("orientationchange",update);
   return()=>{window.cancelAnimationFrame(frame);window.removeEventListener("resize",update);window.removeEventListener("orientationchange",update)};
 },[]);
 return phone;
}
