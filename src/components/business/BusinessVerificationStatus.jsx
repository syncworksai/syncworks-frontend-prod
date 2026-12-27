import React,{useEffect,useState} from "react";
import api from "../../api/client";
const LABELS={UNVERIFIED:"Not reviewed",IN_REVIEW:"In review",VERIFIED:"Manual review complete",REJECTED:"Review not approved",REVIEW_REQUIRED:"Review evidence required"};
export default function BusinessVerificationStatus({businessId}){
 const [reply,setReply]=useState(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setReply(null);setError("");setLoading(true);
  if(!businessId){setLoading(false);return}
  api.get(`/identity/businesses/${businessId}/trust/`,{signal:controller.signal,timeout:12000}).then(({data})=>{
   if(controller.signal.aborted)return;
   if(String(data?.business?.id)!==String(businessId)||!LABELS[data?.verification?.status])throw new Error("Verification receipt unavailable");
   setReply(data);
  }).catch(caught=>{if(!controller.signal.aborted)setError(caught?.response?.data?.detail||"Review status unavailable. Retry.")}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[businessId,revision]);
 async function submit(){
  if(!reply?.can_submit_review||saving||!businessId||["VERIFIED","IN_REVIEW"].includes(reply?.verification?.status))return;
  setSaving(true);setError("");
  try{
   const {data}=await api.patch(`/identity/businesses/${businessId}/trust/`,{action:"SUBMIT"},{timeout:12000});
   if(String(data?.business?.id)!==String(businessId)||data?.verification?.status!=="IN_REVIEW")throw new Error("Submission receipt unavailable");
   setReply(data);
  }catch(caught){setError(caught?.response?.data?.detail||"Review request could not be confirmed. Refresh status before trying again.")}
  finally{setSaving(false)}
 }
 const status=reply?.verification?.status;
 return <section className="mt-5 rounded-2xl border p-4" style={{borderColor:"var(--sw-classic-edge,#71624d)",background:"var(--sw-classic-glass,#111)"}} aria-label="Business verification status"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold">Business review</h3><span className="rounded-full border border-white/20 px-3 py-1 text-xs font-bold">{loading?"Checking…":status?LABELS[status]:"Unavailable"}</span></div>
  <p className="mt-2 text-sm leading-6">Save your business information before requesting review. The account email is verified separately. Business email, identity and details are manually reviewed; licenses and insurance depend on the services you provide.</p>
  {reply&&<p className="mt-2 text-sm">Saved business email: {reply.business.business_email||"Not entered"} · {reply.verification.business_email_review_method==="MANUAL_REVIEW"?"Manually reviewed":"Not reviewed"}</p>}
  <p className="mt-2 text-xs text-slate-400">Do not add sensitive credential documents in public descriptions. No verification badge is granted by submitting, and manual review does not guarantee service quality.</p>
  {error&&<p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
  <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="min-h-11 rounded-xl border border-white/20 px-3 text-sm" disabled={loading||saving} onClick={()=>setRevision(value=>value+1)}>Refresh status</button>{reply?.can_submit_review&&!["VERIFIED","IN_REVIEW"].includes(status)&&<button type="button" disabled={saving||!reply.business.business_email} className="min-h-11 rounded-xl px-3 text-sm font-bold disabled:opacity-40" style={{background:"var(--sw-classic-gold,#dfc18d)",color:"#15110a"}} onClick={submit}>{saving?"Submitting…":"Request manual review"}</button>}</div>
 </section>;
}
