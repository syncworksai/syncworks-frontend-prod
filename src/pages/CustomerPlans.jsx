import {APPROVED_MODULES,modulePrice,toggleEstimateModule,estimatePlanModules,estimateMoney,businessIntroText,BUSINESS_FEE_TEXT} from "../components/upgrade/approvedModuleCatalog.mjs";
import React, {useEffect,useRef,useState} from "react";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import {mobileAppsBounds} from "../components/customer/customerMobileLayout.mjs";
import {useWorkspaceAppearance} from "../components/customer/CustomerWorkspace";
import "./CustomerPlansMobile.css";
import { ArrowLeft, CalendarDays, CircleDollarSign, Dumbbell, Mail, MapPinned, MessageSquareText, Sparkles, Users, Wrench } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import {useAuth} from "../auth/AuthContext";

const FEATURES = [
  [Wrench, "Marketplace & service requests", "Free foundation", "Find local help, create requests, track providers and keep service conversations organized."],
  [Sparkles, "Daily Brief / Sydney", "Free / Premium", "Free rules-based daily briefing; Sydney Premium adds conversational assistance and approved automation."],
  [CalendarDays, "Calendar intelligence", "Paid", "Combine calendars, surface conflicts and build leave-by guidance instead of checking schedules manually."],
  [Mail, "Email intelligence", "Paid", "Bring important outside email into the same decision layer as your SyncWorks Inbox."],
  [MapPinned, "Weather & traffic", "Free forecast", "Basic forecast from a saved supported location; advanced coordination remains subject to availability."],
  [Dumbbell, "Health & nutrition", "Paid", "Turn workouts, meals, recovery and goals into guidance that fits around the rest of your day."],
  [CircleDollarSign, "Money", "Paid", "Put bills, budgets and financial priorities beside the calendar and tasks that affect them."],
  [Users, "Family coordination", "Existing tools", "Coordinate household schedules, routines and shared responsibilities from one assistant."],
  [MessageSquareText, "Business & property depth", "Module plans", "Bring deeper Business and Property Management information into the same personal command layer."],
];

const PLANS = [
 {name:"Free",price:"$0",detail:"Use existing free tools.",accent:"cyan",bullets:["Marketplace & local services","Create and track service requests","Core Personal account"]},
 ...APPROVED_MODULES.map(row=>({name:row.name,price:modulePrice(row.key),detail:[row.detail,businessIntroText(row.key)].filter(Boolean).join(" "),accent:"emerald",bullets:["Commercial checkout pending verification"]}))
];

const MODULE_ICONS={SYDNEY:Sparkles,SBO:Wrench,SBO_FLAT:Wrench,PM:MapPinned,SALESOS:Users,FINANCE:CircleDollarSign,FITNESS:Dumbbell,LEADS:MessageSquareText,GROWTH:Mail};
const MODULE_FEATURES={SYDNEY:[1,2,3,4],SBO:[8],SBO_FLAT:[8],PM:[8],FINANCE:[6],FITNESS:[5]};
function MobilePlans({nav,initialPlan}) {
  const [theme]=useWorkspaceAppearance();
  const [selected,setSelected]=useState(initialPlan?"review":null);
  const [estimateKeys,setEstimateKeys]=useState(initialPlan?[initialPlan]:[]);
  const estimate=estimatePlanModules(estimateKeys);
  const toggleEstimate=(key)=>setEstimateKeys(current=>toggleEstimateModule(current,key));
  const [bounds,setBounds]=useState({top:115,bottom:84,short:false});
  const dialogRef=useRef(null),triggerRef=useRef(null);
  useEffect(()=>{
    let frame=0;const update=()=>{const header=document.querySelector("[data-syncworks-global-header]")?.getBoundingClientRect(),dock=document.querySelector("nav[data-simple-customer-nav],nav.sw-role-mobile-nav")?.getBoundingClientRect(),viewport=window.visualViewport;const next=mobileAppsBounds(window.innerHeight,header?.height?header.bottom:null,dock?.height?dock.top:null,viewport?.offsetTop||0,viewport?.height);setBounds(previous=>previous.top===next.top&&previous.bottom===next.bottom&&previous.short===next.short?previous:next);};
    const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(queue):null;for(const selector of ["[data-syncworks-global-header]","nav[data-simple-customer-nav]","nav.sw-role-mobile-nav"]){const el=document.querySelector(selector);if(el)observer?.observe(el);}
    const mutations=typeof MutationObserver!=="undefined"?new MutationObserver(queue):null;mutations?.observe(document.body,{childList:true,subtree:true});queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);window.visualViewport?.addEventListener("scroll",queue);return()=>{cancelAnimationFrame(frame);observer?.disconnect();mutations?.disconnect();window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue);};
  },[]);
  useEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;if(selected&&!dialog.open)dialog.showModal();else if(!selected&&dialog.open)dialog.close();},[selected]);
  const open=(value,event)=>{triggerRef.current=event.currentTarget;setSelected(value);};const close=()=>{setSelected(null);requestAnimationFrame(()=>(triggerRef.current||document.querySelector(".sw-plans-review-open"))?.focus());};
  const row=APPROVED_MODULES.find(m=>m.key===selected),featureRows=selected==="features"?FEATURES:(MODULE_FEATURES[selected]||[]).map(index=>FEATURES[index]);
  return <section data-mobile-plans="true" data-workspace-theme={theme.theme} className="sw-plans-mobile" style={{"--plans-top":bounds.top+"px","--plans-bottom":bounds.bottom+"px"}}>
    <div className="sw-plans-overview" data-short={bounds.short?"true":undefined}>
      <header className="sw-plans-title"><h1>Plans & subscriptions</h1><p>Compare the approved monthly plans.</p></header>
      <button type="button" className="sw-plans-free" onClick={event=>open("free",event)}><span><strong>Free foundation</strong><small>Marketplace, requests & Daily Brief</small></span><b>$0</b><span aria-hidden="true">›</span></button>
      <div className="sw-plans-notice" role="status">Approved monthly estimates only. Checkout pending verification.</div>
      <div className="sw-plans-grid" aria-label="Approved monthly module plans">{APPROVED_MODULES.filter(item=>item.key!=="SBO_FLAT").map(item=>{const Icon=MODULE_ICONS[item.key]||Sparkles;return <button type="button" key={item.key} className="sw-plans-tile" data-estimate-selected={estimateKeys.includes(item.key)?"true":undefined} aria-label={item.name+", "+modulePrice(item.key)+(estimateKeys.includes(item.key)?", selected in estimate":"")+", view details"} onClick={event=>open(item.key,event)}><Icon size={18}/><span>{item.name}{estimateKeys.includes(item.key)?" ✓":""}</span><strong>${(item.cents/100).toFixed(2)}<small> / mo</small></strong></button>;})}</div>
      <div className="sw-plans-bottom-actions"><button type="button" className="sw-plans-more" onClick={event=>open("features",event)}>What’s included <span aria-hidden="true">›</span></button><button type="button" className="sw-plans-review-open" onClick={event=>open("review",event)}>Review estimate · {estimateMoney(estimate.totalCents)} <span aria-hidden="true">›</span></button></div>
    </div>
    <dialog ref={dialogRef} className="sw-plans-detail" aria-labelledby="sw-plans-detail-title" onCancel={close} onClose={close} onClick={event=>{if(event.target===event.currentTarget)close();}}>
      {selected&&<div className="sw-plans-sheet"><header><h2 id="sw-plans-detail-title">{row?.name||(selected==="free"?"Free foundation":selected==="review"?"Review estimate":"What’s included")}</h2><button type="button" aria-label="Close plan details" autoFocus onClick={close}>×</button></header><div className="sw-plans-sheet-body">
      {selected==="review"&&<div className="sw-estimate-review"><p className="sw-estimate-notice">Review only. Your current access and billing are unchanged.</p><h3>Standard monthly estimate</h3>{estimate.rows.filter(item=>item.introCents).map(item=><p key={item.key}>{businessIntroText(item.key)}</p>)}{estimate.rows.length?estimate.rows.map(item=><div key={item.key} className="sw-estimate-line"><span>{item.name}</span><strong>{estimateMoney(item.cents)}</strong><button type="button" aria-label={"Remove "+item.name} onClick={()=>toggleEstimate(item.key)}>Remove</button></div>):<p>Free foundation · $0. Add optional modules below.</p>}<div className="sw-estimate-total"><span>Estimated monthly subtotal</span><strong>{estimateMoney(estimate.totalCents)}</strong></div>{estimate.possibleBundle&&<p>Growth OS may qualify for $29.95/month with verified SBO eligibility. Not applied to this estimate.</p>}<details><summary>Adjust plans & add-ons</summary>{APPROVED_MODULES.map(item=><button type="button" key={item.key} className="sw-estimate-choice" aria-pressed={estimateKeys.includes(item.key)} onClick={()=>toggleEstimate(item.key)}><span>{item.name} · {modulePrice(item.key)}</span><b>{estimateKeys.includes(item.key)?"Remove":"Add"}</b></button>)}<p>Choose one business plan: Leads Only, CRM with 1%, or flat-rate CRM.</p></details><details><summary>Promotion code & transaction fees</summary><label>Promotion code <input aria-label="Promotion code unavailable until billing verification" type="text" disabled placeholder="Available after verification"/></label><p>Promotion eligibility is not verified; standard rates are used in this estimate. {BUSINESS_FEE_TEXT}</p></details><p className="sw-estimate-notice">This is not a checkout quote. Taxes, trial eligibility, transaction and processing fees are not included in the monthly estimate.</p></div>}
      {row?<><p className="sw-plans-detail-price">{modulePrice(row.key)}</p><p>{row.detail}</p>{businessIntroText(row.key)&&<p>{businessIntroText(row.key)}</p>}{row.key==="SBO"&&<button type="button" className="sw-estimate-choice" onClick={()=>setSelected("SBO_FLAT")}>Compare flat-rate CRM · {modulePrice("SBO_FLAT")}</button>}</>:selected==="free"?<><p className="sw-plans-detail-price">$0</p><ul>{PLANS[0].bullets.map(item=><li key={item}>{item}</li>)}<li>Rules-based Daily Brief and basic saved-location forecast</li></ul></>:null}
      {featureRows.map(([Icon,title,tier,body])=><article key={title}><Icon size={17}/><div><strong>{title}</strong><small>{tier}</small><p>{body}</p></div></article>)}
      {row&&<p role="status">Commercial checkout is not available yet. Approved prices are display-only until Stripe and trial eligibility are verified.</p>}
      </div>{row?<button className="sw-plans-sheet-action" type="button" onClick={()=>{toggleEstimate(row.key);setSelected("review")}}>{estimateKeys.includes(row.key)?"Remove from estimate":"Add to estimate"}</button>:selected==="review"?<button className="sw-plans-sheet-action" disabled type="button">Checkout pending verification</button>:selected==="free"?<button type="button" className="sw-plans-sheet-action" onClick={()=>{close();nav("/customer/marketplace");}}>Use SyncWorks free</button>:null}</div>}
    </dialog>
  </section>;
}

export default function CustomerPlans() {
  const nav = useNavigate();
  const phone=useCustomerPhoneMode();
  const location=useLocation();
  const auth=useAuth();
  const initialPlan=["SBO","LEADS","SBO_FLAT"].includes(location.state?.businessPlanReview)?location.state.businessPlanReview:null;
  if(phone)return <MobilePlans key={String(auth.user?.id||"unverified")} nav={nav} initialPlan={initialPlan}/>;
  return (
    <div data-classic-utility="plans" className="min-h-dvh bg-[#020617] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,.10),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(139,92,246,.10),transparent_34%)]" />
      <main className="relative mx-auto max-w-6xl px-3 pb-24 pt-4 sm:px-5">
        <button type="button" onClick={() => nav(-1)} className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-white/10 bg-white/[.03] px-3 text-xs font-black text-slate-200"><ArrowLeft className="h-4 w-4" />Back</button>

        <section className="mt-4 rounded-[1.75rem] border border-cyan-300/15 bg-slate-950/70 p-5 sm:p-7">
          <div className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-300">Plans & features</div>
          <h1 className="mt-2 text-3xl font-black text-white sm:text-5xl">Why would I pay for SyncWorks?</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">The Marketplace stays the free foundation. Approved monthly display prices are shown below. Paid checkout is not yet available; trial eligibility and Stripe prices must be verified before launch.</p>
        </section>

        <section className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => <div key={plan.name} className="rounded-[1.5rem] border border-white/10 bg-white/[.025] p-4"><div className="text-[10px] font-black uppercase tracking-[.18em] text-cyan-300">{plan.name}</div><div className="mt-2 text-2xl font-black text-white">{plan.price}</div><p className="mt-2 min-h-12 text-xs leading-5 text-slate-400">{plan.detail}</p><div className="mt-4 space-y-2">{plan.bullets.map((item) => <div key={item} className="flex gap-2 text-xs text-slate-300"><span className="text-emerald-300">✓</span><span>{item}</span></div>)}</div><button type="button" disabled={plan.name!=="Free"} onClick={() => plan.name === "Free" && nav("/customer/marketplace")} className="mt-5 min-h-10 w-full rounded-2xl border border-cyan-300/20 bg-cyan-500/10 px-3 text-xs font-black text-cyan-100">{plan.name === "Free" ? "Use SyncWorks free" : "Checkout pending verification"}</button></div>)}
        </section>

        <section className="mt-5 rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-4 sm:p-6">
          <div className="text-[10px] font-black uppercase tracking-[.18em] text-violet-300">What the paid layer actually does</div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{FEATURES.map(([Icon,title,tier,body]) => <div key={title} className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500/10 text-cyan-300"><Icon className="h-4 w-4" /></span><div><div className="text-sm font-black text-white">{title}</div><div className="text-[9px] font-black uppercase tracking-wider text-violet-300">{tier}</div></div></div><p className="mt-3 text-xs leading-5 text-slate-400">{body}</p></div>)}</div>
        </section>

        <section className="mt-5 rounded-[1.75rem] border border-cyan-300/15 bg-cyan-500/[.04] p-5 text-center"><div className="text-lg font-black text-white">The goal is not more dashboards.</div><p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-400">The value is opening SyncWorks and immediately knowing what needs attention, what changed, and what you should do next.</p><button type="button" onClick={() => nav("/upgrade")} className="mt-4 min-h-11 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-5 text-sm font-black text-white">See subscription options</button></section>
      </main>
    </div>
  );
}
