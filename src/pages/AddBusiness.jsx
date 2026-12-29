import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Building2, ShieldCheck, Sparkles } from "lucide-react";
import api, { getToken } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import "./BusinessOnboardingPhone.css";
import {useMobileDrawerViewport} from "../components/shell/useMobileDrawerViewport";
import {useBusinessOnboardingFocus} from "../components/sbo/useBusinessOnboardingFocus";
import {onboardingPhoneValue,BUSINESS_GUIDED_STEPS,businessGuidedError} from "../components/sbo/businessOnboardingLayout.mjs";

const cls = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-base text-white outline-none focus:border-cyan-400";
const errText = e => {
  const d = e?.response?.data;
  if (typeof d?.detail === "string") return d.detail;
  if (d && typeof d === "object") return Object.entries(d).map(([k,v])=>`${k}: ${Array.isArray(v)?v.join(", "):String(v)}`).join(" · ");
  return e?.message || "Unable to create this business.";
};

export default function AddBusiness() {
  const nav = useNavigate();
  const location=useLocation();
  const welcomeMail=location.state?.welcomeMail;
  const preparedInvite=location.state?.preparedInvite===true;
  const layoutRef=useRef(null);
  const bodyRef=useRef(null);
  const [phone,setPhone]=useState(()=>window.matchMedia("(max-width:767px)").matches);
  const [preferGuide,setPreferGuide]=useState(true);
  const guided=phone||preferGuide;
  useEffect(()=>{const m=window.matchMedia("(max-width:767px)");const update=()=>setPhone(m.matches);m.addEventListener("change",update);return()=>m.removeEventListener("change",update);},[]);
  useMobileDrawerViewport(layoutRef);
  useBusinessOnboardingFocus(bodyRef,phone);
  useEffect(() => {
    document.body.classList.add("sw-business-onboarding-active");
    return () => document.body.classList.remove("sw-business-onboarding-active");
  }, []);
  const [params] = useSearchParams();
  const vertical = ["retail","food"].includes(params.get("vertical")) ? params.get("vertical") : "service";
  const verticalLabel = vertical === "retail" ? "Retail & Shops" : vertical === "food" ? "Restaurants & Food" : "Service Business";
  const { user, reloadBusinesses, setActiveBusinessId } = useAuth();
  const [form,setForm] = useState({
    name:"", business_email:"", phone:"", city:"", state:"", base_zip:"",
    accepts_marketplace_tickets:false,
  });
  const [preparedStatus,setPreparedStatus]=useState("");
  useEffect(()=>{
    const token=getToken(),owner=user?.id;
    if(!preparedInvite||!token||!owner)return;
    let active=true;
    api.get("/auth/prepared-business-prefill/",{expectedAuthToken:token}).then(r=>{
      if(!active||token!==getToken())return;
      const data=r.data?.prefill;
      if(typeof data?.business_name!=="string"){setPreparedStatus("Prepared details unavailable. Enter your business details below.");return;}
      setForm(prev=>({...prev,name:prev.name||data.business_name,business_email:prev.business_email||(typeof data.business_email==="string"?data.business_email:""),phone:prev.phone||onboardingPhoneValue(data.phone)}));
      setPreparedStatus("Prepared company details loaded. Review and edit them before creating your business.");
    }).catch(()=>{if(active&&token===getToken())setPreparedStatus("Prepared details unavailable. Enter your business details below.");});
    return()=>{active=false};
  },[preparedInvite,user?.id]);
  const [saving,setSaving] = useState(false);
  const [step,setStep]=useState(0);
  useEffect(()=>{if(phone)bodyRef.current?.scrollTo({top:0,behavior:"instant"});},[step,phone]);
  const [createdId,setCreatedId] = useState(null);
  const [error,setError] = useState("");
  const set = (key,value)=>setForm(p=>({...p,[key]:value}));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if(saving||createdId)return;
    if(!form.name.trim()){setError("Enter your business name.");setStep(0);return;}
    if(guided){const issue=businessGuidedError(form,step);if(issue){setError(issue);return;}if(step<BUSINESS_GUIDED_STEPS.length-1){setStep(step+1);return;}}
    const personalEmail = String(user?.email||"").trim().toLowerCase();
    const companyEmail = String(form.business_email||"").trim().toLowerCase() || personalEmail;
    if (!/^\d{5}(?:-?\d{4})?$/.test(form.base_zip.trim())) { setError("Enter a valid five-digit US ZIP code."); return; }
    if (!companyEmail) { setError("Your account must have a verified email."); return; }
    setSaving(true);
    try {
      const result=await api.post("/businesses/",{
        name:form.name.trim(), business_email:companyEmail,
        owner_name:[user?.first_name,user?.last_name].filter(Boolean).join(" "),
        phone:onboardingPhoneValue(form.phone),city:form.city.trim(),state:form.state.trim().toUpperCase(),
        base_zip:form.base_zip.trim(),accepts_marketplace_tickets:form.accepts_marketplace_tickets,
        service_radius_miles:25,business_presence_mode:vertical==="service"?"on_site":"in_person",
      });
      const id=result?.data?.id;
      if (!id) throw new Error("Business was created but its ID was not returned. Refresh your Business list before retrying.");
      setCreatedId(id);
      try { localStorage.setItem("sw_active_business_id",String(id)); } catch {}
      try { setActiveBusinessId?.(id); } catch {}
      await Promise.resolve(reloadBusinesses?.()).catch(()=>{});
      // Promotional codes belong to final subscription review, never business creation.
      try { localStorage.setItem("sw_active_business_id",String(id)); } catch {}
      try { setActiveBusinessId?.(id); } catch {}
      await Promise.resolve(reloadBusinesses?.()).catch(()=>{});
      nav("/sbo/settings/general?setup=1&return=%2Fsbo",{replace:true});
    } catch(e) { setError(errText(e)); }
    finally{setSaving(false);}
  }

  const label=(name, key, options={})=><label className="block text-xs font-bold text-slate-300">{name}
    <input className={cls} type={options.type||"text"} value={form[key]} onChange={e=>set(key,options.upper?e.target.value.toUpperCase():e.target.value)} required={options.required||false} autoComplete={options.autoComplete} inputMode={options.inputMode} maxLength={options.maxLength} placeholder={options.placeholder||""}/>
  </label>;

  if (createdId) return <div data-sbo-desktop-onboarding={!phone?"created":undefined} className="min-h-dvh bg-[#030712] px-4 pt-8 pb-[max(12rem,env(safe-area-inset-bottom))] text-white">
    <main className="mx-auto max-w-lg rounded-3xl border border-amber-400/25 bg-[#081525] p-6">
      <h1 className="text-2xl font-black">Business created</h1>
      <p className="mt-3 text-sm text-slate-300">Your business profile exists. Complete company settings and then review subscription billing. Promotional subscription codes are applied only at the final billing step.</p>
      {error ? <p role="alert" className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">{error}</p> : null}
      <Link to="/sbo/settings/general?setup=1&return=%2Fsbo" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-cyan-400 px-4 font-bold text-slate-950">Continue Business setup</Link>
    </main>
  </div>;
  return <div data-sw-business-onboarding data-sbo-desktop-onboarding={!phone?"true":undefined} className="relative min-h-dvh bg-[#030712] px-4 pt-8 pb-[max(14rem,env(safe-area-inset-bottom))] text-white">
    <main ref={layoutRef} className="sw-add-business-main mx-auto max-w-xl">
      <Link to="/get-started" className="sw-add-business-back text-sm font-bold text-cyan-300">← All onboarding options</Link>
      <div className="sw-add-business-card mt-6 rounded-3xl border border-cyan-400/25 bg-[#081525]/90 p-5 shadow-2xl sm:p-7">
        <div className="flex items-center gap-3"><Building2 size={28} className="text-cyan-200"/><div><p className="text-xs uppercase tracking-widest text-cyan-300">{guided?`Sydney guided setup · ${step+1} of ${BUSINESS_GUIDED_STEPS.length}`:"Step 2 · Business"}</p><h1 className="text-2xl font-black">{guided?"Set up your business":`Add your ${verticalLabel} business`}</h1></div></div>
        <p className="sw-add-business-intro mt-3 text-sm leading-6 text-slate-300">{guided?"I’ll help you set up your company under your existing account. This free guided setup does not use paid AI.":"Your Personal login already exists. Set up this company under the same account. Subscription pricing and promotional codes are reviewed at the end, after company setup."}</p>
        <div className="sw-add-business-account mt-4 flex gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-100"><ShieldCheck size={17} className="shrink-0 mt-0.5"/> Personal sign-in: {user?.email||"verified account"}</div>
        {step===0&&preparedStatus&&<p role="status" className="mt-2 text-xs text-slate-300">{preparedStatus}</p>}
        {step===0&&["ACCEPTED","QUEUED","FAILED","UNKNOWN","UNAVAILABLE","ATTEMPTED"].includes(welcomeMail)&&<p role="status" className="mt-2 text-xs text-slate-300">{welcomeMail==="ACCEPTED"?"Account created. Welcome email accepted for sending.":welcomeMail==="QUEUED"||welcomeMail==="ATTEMPTED"?"Account created. Welcome email queued; delivery unconfirmed.":"Account created. Welcome email delivery could not be confirmed."}</p>}
        {!phone&&<button type="button" className="mt-3 rounded-xl border border-white/20 px-3 py-2 text-sm" disabled={saving} onClick={()=>{setPreferGuide(value=>!value);setStep(0);setError("")}}>{guided?"Use form instead":"Use Sydney guide"}</button>}
        <form onSubmit={submit} className="sw-add-business-form mt-5 space-y-4">
          <div ref={bodyRef} className="sw-add-business-scroll space-y-4">
        {error?<p role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>:null}
          {guided?<div className="sw-business-guide">
            <div className="sw-guide-message"><Sparkles size={20} aria-hidden="true"/><div><small>Sydney · Setup guide</small><h2>{BUSINESS_GUIDED_STEPS[step].question}</h2><p>{BUSINESS_GUIDED_STEPS[step].why}</p></div></div>
            {step===0&&label("Business name","name",{required:true,autoComplete:"organization"})}
            {step===1&&<>{label("Business contact email","business_email",{type:"email",autoComplete:"off",placeholder:"work@company.com"})}<p>Leave blank to use your Personal login email: {user?.email||"not available"}. Your sign-in stays the same.</p></>}
            {step===2&&<>{label("Business phone (optional)","phone",{type:"tel",autoComplete:"tel"})}<p>You can add it later in Business Settings.</p></>}
            {step===3&&<><div className="grid grid-cols-2 gap-3">{label("City","city",{autoComplete:"address-level2"})}{label("State","state",{maxLength:2,upper:true,autoComplete:"address-level1"})}</div>{label("Service ZIP","base_zip",{required:true,autoComplete:"postal-code",inputMode:"numeric",maxLength:10})}</>}
            {step===4&&<div className="sw-guide-choices"><button type="button" aria-pressed={form.accepts_marketplace_tickets===true} onClick={()=>set("accepts_marketplace_tickets",true)}>Yes, receive eligible requests</button><button type="button" aria-pressed={form.accepts_marketplace_tickets===false} onClick={()=>set("accepts_marketplace_tickets",false)}>Not now (no Marketplace requests)</button><p>This choice does not publish a public listing, send a request, or start billing. You can change it in Coverage.</p></div>}
            {step===5&&<div className="sw-guide-review">{[["Business name",form.name,0],["Contact email",form.business_email||user?.email||"Unavailable",1],["Phone",form.phone||"Not entered",2],["Service area",[form.city,form.state,form.base_zip].filter(Boolean).join(", "),3],["Marketplace requests",form.accepts_marketplace_tickets?"Allowed":"Not now",4]].map(([title,value,index])=><button key={title} type="button" onClick={()=>{setError("");setStep(index)}}><span><small>{title}</small><strong>{value}</strong></span><b>Edit</b></button>)}<p>Creating only your business profile. Services, verification and plan review come next. No payment is collected.</p></div>}
          </div>:<>          {true?<div className="space-y-4">
          {label("Business name","name",{required:true,autoComplete:"organization"})}
          {label("Business contact email","business_email",{type:"email",autoComplete:"off",placeholder:user?.email||"work@company.com"})}
          <p className="-mt-2 text-xs text-slate-400">Optional. Leave blank to use your Personal login email. Changing this doesn't change how you sign in.</p>
          {label("Business phone","phone",{type:"tel",autoComplete:"tel"})}
          </div>:null}{true?<div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">{label("City","city",{autoComplete:"address-level2"})}{label("State","state",{maxLength:2,upper:true,autoComplete:"address-level1"})}</div>
          {label("Service ZIP","base_zip",{required:true,autoComplete:"postal-code",inputMode:"numeric",maxLength:10})}
          <label className="flex items-start gap-2 rounded-xl border border-slate-700 p-3 text-sm"><input type="checkbox" checked={form.accepts_marketplace_tickets} onChange={e=>set("accepts_marketplace_tickets",e.target.checked)} className="mt-1"/> Allow eligible customers in my service area to request jobs (optional; change later in Business Settings → Coverage)</label>
          <p className="text-xs text-slate-400">Coverage, offered services, plan review and verification continue after creation. No subscription payment is collected here.</p></div>:null}
</>}
          </div>
          <div className="sw-add-business-actions">{guided&&step>0?<button type="button" disabled={saving} onClick={()=>{setError("");setStep(previous=>Math.max(0,previous-1));}} className="min-h-11 rounded-xl border border-white/15 px-3 text-sm font-bold">Back</button>:null}
          <button type="submit" disabled={saving} className="relative z-10 min-h-14 w-full touch-manipulation rounded-xl bg-cyan-400 px-4 py-3 font-black text-slate-950 disabled:opacity-40">{saving?(phone?"Creating…":"Creating business…"):guided?(step===BUSINESS_GUIDED_STEPS.length-1?"Create & continue":step===1&&!form.business_email.trim()?"Use personal email":step===2&&!form.phone.trim()?"Skip for now":"Continue"):"Create business and continue setup"}</button></div>
        </form>
      </div>
    </main>
  </div>;
}
