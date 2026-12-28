import React,{useEffect,useState} from "react";
import api,{getToken} from "../../api/client";
import {useAuth} from "../../auth/AuthContext";
import {supportWorkspace} from "../help/helpGuides.mjs";
import "./SubscriptionManagement.css";

export default function SubscriptionManagementPanel({onNavigate}){
 const {user,activeBusinessId}=useAuth();
 const owner=String(user?.id||"");
 const [proof,setProof]=useState(null),[scope,setScope]=useState("user"),[attempt,setAttempt]=useState(0);
 const [result,setResult]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[review,setReview]=useState(false);
 useEffect(()=>{
  let live=true;const token=getToken();setProof(null);setScope("user");setReview(false);
  if(owner&&token&&activeBusinessId)api.get("/me/businesses/",{timeout:5000,expectedAuthToken:token}).then(response=>{
   const workspace=supportWorkspace(Array.isArray(response.data)?response.data:response.data?.results,activeBusinessId,owner);
   if(live&&token===getToken()&&workspace)setProof({token,owner,workspace});
  }).catch(()=>{});
  return()=>{live=false;};
 },[owner,activeBusinessId]);
 const workspace=proof?.token===getToken()&&proof?.owner===owner&&String(proof?.workspace?.id)===String(activeBusinessId)?proof.workspace:null;
 const safeScope=scope==="business"&&workspace?"business":"user";
 useEffect(()=>{
  const token=getToken();let active=true;const controller=new AbortController();
  setResult(null);setReview(false);setError("");setLoading(true);
  if(!owner||!token){setLoading(false);setError("Sign in to view your subscription.");return()=>controller.abort();}
  const params={scope:safeScope,...(safeScope==="business"?{business_id:workspace.id}:{})};
  api.get("/billing/subscription/status/",{params,expectedAuthToken:token,timeout:10000,signal:controller.signal}).then(response=>{
   const data=response.data;
   const exact=data?.scope===safeScope&&(safeScope==="user"?String(data?.user_id)===owner:String(data?.business_id)===String(workspace.id));
   if(active&&token===getToken()){
    if(!exact||!["local_snapshot","unavailable"].includes(data?.status_source))throw Error("Subscription snapshot scope could not be verified.");
    setResult({data,token,owner,scope:safeScope,businessId:workspace?.id||null});
   }
  }).catch(()=>{if(active&&token===getToken())setError("Subscription status is unavailable or your role lacks billing access.")}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false;controller.abort();};
 },[owner,safeScope,workspace?.id,attempt]);
 const data=result?.token===getToken()&&result?.owner===owner&&result?.scope===safeScope&&(safeScope!=="business"||result?.businessId===workspace?.id)?result.data:null;
 const isSaved=data?.status_source==="local_snapshot";
 const date=data?.current_period_end?new Date(data.current_period_end):null;
 const period=date&&Number.isFinite(date.getTime())?date.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Unavailable";
 const manage=safeScope==="user"||(workspace?.owner===true&&(!data||data.can_manage_subscription===true));
 const support=()=>onNavigate("/support?view=new&topic=billing&return=%2Fcustomer%2Fsettings");
 return <section className="sw-subscription-management" aria-label="Current subscription management">
   <h3>Current subscription</h3>
   <p>Choose a subscription scope. Your free account, history and workspaces are separate from paid plans.</p>
   <div className="sw-subscription-scopes"><button type="button" aria-pressed={safeScope==="user"} onClick={()=>setScope("user")}>Personal</button>{workspace&&<button type="button" aria-pressed={safeScope==="business"} onClick={()=>setScope("business")}>{workspace.name}</button>}</div>
   <div className="sw-subscription-status"><strong>{loading?"Checking saved status…":isSaved?"Saved billing status: "+String(data.subscription_status||"Unavailable"):"Billing status not verified"}</strong>{error&&<p role="alert">{error}</p>}{isSaved&&<p>Saved period end: {period} (not confirmed by provider).</p>}{isSaved&&data.cancel_at_period_end===true&&<p>A cancellation was recorded in the local snapshot. Current provider confirmation is unavailable.</p>}<p>Provider verification unavailable. This is not a live billing quote.</p><button type="button" onClick={()=>setAttempt(value=>value+1)} disabled={loading}>Refresh saved status</button></div>
   <div className="sw-subscription-status"><strong>Next monthly bill</strong><div><span>Invoice amount</span><b>Not verified</b></div><div><span>Invoice date</span><b>Not verified</b></div><p>Individual module charges, discounts and final taxes require verified provider information.</p><button type="button" onClick={()=>onNavigate("/customer/plans")}>Compare plan estimates</button></div>
   <div className="sw-subscription-status"><strong>Unsubscribe</strong><p>Manage a specific subscription without deleting your account or history.</p>{manage?<><button type="button" className="sw-subscription-unsubscribe" onClick={()=>setReview(value=>!value)} aria-expanded={review}>Unsubscribe</button>{review&&<div className="sw-subscription-review"><p>Module-level cancellation, access end date, affected features and the next bill cannot be verified yet. No cancellation has been requested. Your free foundation remains available.</p><p>Use Billing Support to request help with cancellation. You can create the ticket without changing your subscription.</p><button type="button" disabled>Confirm cancellation unavailable</button></div>}</>:<p>Only the business owner may request subscription cancellation for this workspace.</p>}<button type="button" onClick={support}>Billing Support</button></div>
 </section>;
}
