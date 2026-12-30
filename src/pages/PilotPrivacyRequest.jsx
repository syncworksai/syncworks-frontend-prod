import React,{useState} from "react";
const base=import.meta.env.VITE_API_BASE_URL||import.meta.env.VITE_API_BASE||"http://127.0.0.1:8000/api/v1";
const ACTIONS={ACCESS:"Request access to pilot-interest information",WITHDRAW_PILOT:"Withdraw pilot contact",WITHDRAW_MARKETING:"Withdraw marketing only",ERASE:"Request removal of pilot-interest information"};
const field="w-full min-h-10 rounded-xl border border-[#38332c] bg-[#141414] px-3 text-white placeholder:text-neutral-500";
const button="min-h-11 rounded-xl bg-[#e0c5a0] text-black font-semibold px-4 disabled:opacity-50";
async function post(step,body){
  const response=await fetch(base.replace(/\/$/,"")+"/public/pilot-interest/privacy/"+step+"/",{method:"POST",credentials:"omit",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!response.ok){const error=new Error("Privacy request unavailable.");error.status=response.status;throw error;}
  return response.json();
}
export default function PilotPrivacyRequest(){
  const [email,setEmail]=useState(""),[action,setAction]=useState("WITHDRAW_PILOT"),[challenge,setChallenge]=useState(null),[code,setCode]=useState(""),[receipt,setReceipt]=useState(null),[statusId,setStatusId]=useState(""),[result,setResult]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function start(event){
    event.preventDefault();if(busy)return;setBusy(true);setError("");setCode("");
    try{const r=await post("start",{email,action});if(!r.received||typeof r.challenge_id!=="string")throw new Error();setChallenge(r.challenge_id);}
    catch(e){setError(e.status===429?"Please try again later.":"Verification is not available right now. Existing account holders can use secure Support.");}finally{setBusy(false);}
  }
  async function verify(event){
    event.preventDefault();if(busy||!challenge)return;setBusy(true);setError("");
    try{const r=await post("verify",{email,challenge_id:challenge,code});if(r.status!=="PENDING_REVIEW"||typeof r.request_id!=="string")throw new Error();setReceipt(r.request_id);setStatusId(r.request_id);setChallenge(null);setCode("");setEmail("");}
    catch(e){setError(e.status===429?"Please try again later.":"Verification was not confirmed. Check the code and address, or start again if it has expired.");}finally{setBusy(false);}
  }
  async function checkStatus(event){
    event.preventDefault();if(busy)return;setBusy(true);setError("");setResult("");
    try{const r=await post("status",{request_id:statusId.trim()});setResult(r.status==="HANDLED"?"Handled after private review.":r.status==="PENDING_REVIEW"?"Pending private review.":"Status unavailable.");}
    catch{setError("Status unavailable. Check your receipt or try again later.");}finally{setBusy(false);}
  }
  return <main className="min-h-screen bg-black px-4 py-5 text-[#f3e3ca]"><div className="mx-auto max-w-xl">
    <header className="flex items-center justify-between gap-3"><a href="/discover" className="flex items-center gap-2 font-semibold"><img className="h-9 w-9" src="/brands/syncworks-metallic-s-desktop.webp" alt="" />SyncWorks</a><a href="/pilot-interest" className="text-sm underline">Back to pilot</a></header>
    <section className="mt-5 rounded-2xl border border-[#39332b] bg-[#141414] p-5">
      <h1 className="text-2xl font-bold">Secure pilot privacy request</h1>
      <p className="mt-2 text-sm text-neutral-300">Use this link to request access, separately stop pilot or marketing contact, or remove your pilot-interest information. No account is created; requests await private founder review after mailbox verification. This applies only to pilot interest, not other SyncWorks accounts or services.</p>
      {receipt?<div className="mt-4 grid gap-2" role="status"><h2 className="font-semibold">Verified request queued</h2><p className="text-sm">Your request is pending private review. No data or consent changes are confirmed yet. Keep this status-only receipt private:</p><strong className="break-all">{receipt}</strong><button type="button" className={button} onClick={()=>{setReceipt(null);setStatusId("");setResult("");}}>Start another request</button></div>:
      challenge?<form onSubmit={verify} className="grid gap-3 mt-5"><p className="text-sm">If this address matches a pilot record and verified delivery is available, a code may be sent. The code expires in 10 minutes and is valid only for this request. Never share it.</p>
        <label className="grid gap-1 text-sm">Verification email<input className={field} value={email} type="email" readOnly /></label><label className="grid gap-1 text-sm">Six-digit code<input className={field} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value)} /></label>
        <button className={button} disabled={busy} type="submit">Verify request</button><button className="underline text-sm" type="button" disabled={busy} onClick={()=>{setChallenge(null);setCode("");setError("");}}>Start again</button></form>:
      <form onSubmit={start} className="grid gap-3 mt-5"><label className="grid gap-1 text-sm">Exact pilot contact email<input autoComplete="email" name="email" type="email" required maxLength={254} className={field} value={email} onChange={e=>setEmail(e.target.value)} /></label><label className="grid gap-1 text-sm">Privacy request<select className={field} value={action} onChange={e=>setAction(e.target.value)}>{Object.entries(ACTIONS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button className={button} disabled={busy} type="submit">Request verification</button></form>}
      {error&&<p role="alert" className="mt-3 text-red-200 text-sm">{error}</p>}
      <form className="mt-5 border-t border-[#39332b] pt-4 grid gap-2" onSubmit={checkStatus}><h2 className="font-semibold">Check an existing request</h2><label className="grid gap-1 text-sm">Private status receipt<input className={field} autoComplete="off" value={statusId} required maxLength={36} onChange={e=>setStatusId(e.target.value)} /></label><button className={button} type="submit" disabled={busy}>Check status</button>{result&&<p role="status" className="text-sm">{result}</p>}</form>
      <details className="mt-5 text-sm text-neutral-300"><summary className="cursor-pointer">How privacy requests are handled</summary><p className="mt-2">Only the pilot team reviews a verified request. Pending requests use a keyed address fingerprint to match the relevant pilot records. Handled status receipts retain no contact address. Do not enter health, payment, identity documents, or passwords. An access response, if needed, is handled separately through a verified channel. If verification is unavailable, existing account holders can sign in and use the secure Support area.</p></details>
      <a href="/support" className="mt-4 inline-block underline text-sm">Other support for existing accounts</a>
    </section>
  </div></main>;
}
