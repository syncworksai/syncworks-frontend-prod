import {useAuth} from "../../auth/AuthContext";
import api,{getToken} from "../../api/client";
import {useCallback,useEffect,useRef,useState} from "react";
import {verifiedSydneyAccess} from "./customerMobileLayout.mjs";
import {boundedHomeRead} from "./mobileHomeReads.mjs";

// Home-only read; account and token must still match when a response resolves.
// Never infer access from founder email, a paid module, or user-editable profile.
export default function useSydneyLauncherAccess(){
 const {user,isAuthed}=useAuth();
 const owner=String(user?.id||"");
 const [proof,setProof]=useState({owner:"",access:false});
 const generation=useRef(0),controller=useRef(null),verifiedToken=useRef(null);
 const verify=useCallback(async()=>{
  const current=++generation.current;
  controller.current?.abort();
  const token=getToken();
  if(verifiedToken.current!==token){verifiedToken.current=null;setProof({owner,access:false});}
  if(!isAuthed||!owner||!token)return false;
  const request=new AbortController();controller.current=request;
  try{
   const response=await boundedHomeRead(options=>api.get("/sync-ai/assistant/launcher-access/",options),{signal:request.signal,attemptMs:10000});
   if(current!==generation.current)return false;
   const access=verifiedSydneyAccess(response.data,owner,getToken()===token,isAuthed);
   verifiedToken.current=access?token:null;
   setProof({owner,access});
   return access;
  }catch{
   if(current===generation.current){verifiedToken.current=null;setProof({owner,access:false});}
   return false;
  }
 },[owner,isAuthed]);
 useEffect(()=>{
  const recheck=()=>{if(document.visibilityState!=="hidden")void verify();};
  void verify();
  window.addEventListener("focus",recheck);document.addEventListener("visibilitychange",recheck);
  return()=>{generation.current++;controller.current?.abort();verifiedToken.current=null;window.removeEventListener("focus",recheck);document.removeEventListener("visibilitychange",recheck);};
 },[verify]);
 return {visible:Boolean(isAuthed&&owner&&proof.owner===owner&&proof.access&&verifiedToken.current&&verifiedToken.current===getToken()),verify};
}
