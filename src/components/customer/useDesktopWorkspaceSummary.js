import {useEffect,useState} from "react";
import api,{getToken,getActiveBusinessId} from "../../api/client";
import {useAuth} from "../../auth/AuthContext";
import {boundedHomeRead} from "./mobileHomeReads.mjs";
import {desktopBusinessRows,desktopBusinessKpis,desktopPmSummary} from "./desktopHomeReferenceModel.mjs";
const empty={owner:"",session:null,businessStatus:"loading",businesses:[],businessId:"",businessKpis:null,pmStatus:"loading",pm:null,pmMetrics:null};
export default function useDesktopWorkspaceSummary(refresh=0){
 const {user,isAuthed,activeBusinessId}=useAuth();
 const owner=String(user?.id||""),session=getToken(),activeId=String(activeBusinessId||"");
 const [proof,setProof]=useState(empty);
 useEffect(()=>{
  const controller=new AbortController(),current=()=>!controller.signal.aborted&&session===getToken();
  setProof({...empty,owner,session});
  if(!owner||!session||!isAuthed)return ()=>controller.abort();
  const update=patch=>{if(current())setProof(old=>old.owner===owner&&old.session===session?{...old,...patch}:old)};
  const read=(path,extra={})=>boundedHomeRead(options=>api.get(path,{...options,...extra,expectedAuthToken:session}),{signal:controller.signal,attemptMs:8000,retry:false});
  void (async()=>{try{
   const result=await read("/me/businesses/");if(!current())return;
   const rows=desktopBusinessRows(result.data);if(!rows)throw Error("Unverified membership response");
   const selected=rows.find(row=>row.id===activeId)||(rows.length===1?rows[0]:null);
   update({businessStatus:rows.length?"ready":"none",businesses:rows,businessId:selected?.id||""});
   // Never switch a global business just to retrieve summary. Only the current
   // server-verified membership with matching request scope may show KPIs.
   if(!selected||selected.id!==activeId||String(getActiveBusinessId()||"")!==activeId)return;
   try{
    const kpi=await read("/kpis/business/",{params:{days:30}});if(!current()||String(getActiveBusinessId()||"")!==activeId)return;
    const header=kpi.config?.headers?.get?.("X-Business-Id")??kpi.config?.headers?.["X-Business-Id"];
    update({businessKpis:desktopBusinessKpis(kpi.data,header,selected.id)});
   }catch{/* identity remains verified; metrics explicitly unavailable */}
  }catch{update({businessStatus:"unavailable"});}})();
  void (async()=>{try{
   const result=await read("/pm-hub/workspaces/current/");if(!current())return;
   const workspace=result.data;
   if(!workspace?.id||typeof workspace?.name!=="string"||!workspace.name.trim()){update({pmStatus:"unavailable"});return;}
   const id=String(workspace.id);
   update({pmStatus:"ready",pm:{id,name:workspace.name.trim()}});
   try{
    const summary=await read("/pm-hub/dashboard/command-center/",{headers:{"X-PM-Workspace-ID":id}});
    if(!current())return;update({pmMetrics:desktopPmSummary(summary.data,id)});
   }catch{/* identity remains verified; missing summary is not an empty portfolio */}
  }catch(error){update({pmStatus:error?.response?.status===404?"none":"unavailable"});}})();
  return()=>controller.abort();
 },[owner,session,activeId,isAuthed,refresh]);
 return isAuthed&&owner&&session&&proof.owner===owner&&proof.session===session?{...proof,businessKpis:proof.businessId===activeId&&String(getActiveBusinessId()||"")===activeId?proof.businessKpis:null}:empty;
}
