import React,{useMemo,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,ArrowRight,RotateCcw,ShieldCheck,MessagesSquare,GitBranch,ClipboardCheck,Inbox,CheckCircle2,Bell,Handshake,CalendarDays,Receipt,BriefcaseBusiness} from "lucide-react";
import {JOURNEY_MODES,JOURNEY_ROUTES,journeySteps} from "./privateBusinessJourney.mjs";
import "./PrivateBusinessJourney.css";
const labels={chat:MessagesSquare,route:GitBranch,review:ClipboardCheck,lead:Inbox,accepted:CheckCircle2,update:Bell,handoff:Handshake,schedule:CalendarDays,invoice:Receipt,upgrade:BriefcaseBusiness};
// Mounted only after the existing immutable founder proof in OnboardingLab.
// All state is in-memory and static; no request, provider lookup, persistence, messages or payments.
export default function PrivateBusinessJourney(){
 const [route,setRoute]=useState("marketplace"),[mode,setMode]=useState("leads"),[position,setPosition]=useState(0);
 const steps=useMemo(()=>journeySteps(route,mode),[route,mode]);
 const current=steps[position],Icon=labels[current.icon]||BriefcaseBusiness;
 const last=position===steps.length-1;
 function reset(){setPosition(0);}
 function selectMode(m){setMode(m);reset();}
 return <section className="sw-journey" aria-label="Private Business Journey Demo">
 <header className="sw-journey-head">
 <Link to="/private?tab=onboarding-lab" aria-label="Back to Private Onboarding Lab"><ArrowLeft size={18}/></Link>
 <img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/>
 <div><h1>Business Journey Demo</h1><small>From first request to business follow-through</small></div>
 <button type="button" aria-label="Reset demo" onClick={reset}><RotateCcw size={18}/></button>
 </header>
 <p className="sw-journey-warning"><ShieldCheck size={14}/> FOUNDER PRIVATE · FICTIONAL DEMO</p>
 <div className="sw-journey-modes" role="group" aria-label="Choose business plan example">{JOURNEY_MODES.map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>selectMode(id)}>{label}</button>)}</div>
 <div className="sw-journey-progress"><span>Step {position+1} of {steps.length}</span><strong>{current.role} view</strong></div>
 <div className="sw-journey-meter" aria-hidden="true">{steps.map((s,i)=><i key={s.id} className={i<=position?"is-filled":""}/>)}</div>
 <article className="sw-journey-stage" aria-live="polite" key={current.id}>
 <span className="sw-journey-status"><Icon size={17}/>{current.status}</span>
 <h2>{current.title}</h2><p>{current.text}</p>
 {current.id==="route"&&<div className="sw-journey-routes" role="group" aria-label="Choose fictional provider route">{JOURNEY_ROUTES.map(([id,label])=><button key={id} type="button" aria-pressed={route===id} onClick={()=>setRoute(id)}>{label}</button>)}</div>}
 <dl className={current.id==="customer"?"sw-journey-rows sw-journey-chat":"sw-journey-rows"}>{current.rows.map(([k,v],i)=><div key={k+i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
 </article>
 <footer className="sw-journey-footer">
 <div><button type="button" disabled={position===0} onClick={()=>setPosition(v=>Math.max(0,v-1))}><ArrowLeft size={16}/> Back</button><button type="button" onClick={()=>last?reset():setPosition(v=>Math.min(steps.length-1,v+1))}>{current.next}<ArrowRight size={16}/></button></div>
 <p>Sample screens only. No real lead, provider, booking, invoice, payment, notification, or upgrade is created.</p>
 </footer>
 </section>
}
