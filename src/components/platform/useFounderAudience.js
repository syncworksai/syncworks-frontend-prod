import {useEffect,useState} from "react";
import api from "../../api/client";
import {directoryReceipt} from "./founderAudience.mjs";
export default function useFounderAudience(audience){
 const [input,setInput]=useState("");
 const [query,setQuery]=useState("");
 const [page,setPage]=useState(1);
 const [revision,setRevision]=useState(0);
 const [state,setState]=useState({loading:true,data:null,error:""});
 useEffect(()=>{
  const controller=new AbortController();
  setState({loading:true,data:null,error:""});
  api.get("/platform/broadcasts/audience/",{params:{audience,q:query,page},signal:controller.signal,timeout:12000}).then(({data})=>{
   if(controller.signal.aborted)return;
   const receipt=directoryReceipt(data,audience,page);
   if(!receipt)throw new Error("Directory response unavailable.");
   setState({loading:false,data:receipt,error:""});
  }).catch(error=>{
   if(!controller.signal.aborted)setState({loading:false,data:null,error:error?.response?.data?.detail||"Directory unavailable. Retry to reconnect."});
  });
  return ()=>controller.abort();
 },[audience,query,page,revision]);
 return {...state,input,setInput,page,search:()=>{setPage(1);setQuery(input.trim());setRevision(value=>value+1)},refresh:()=>setRevision(value=>value+1),previous:()=>setPage(value=>Math.max(1,value-1)),next:()=>state.data?.next_page&&setPage(state.data.next_page)};
}
