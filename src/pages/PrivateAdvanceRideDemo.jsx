import React,{useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft,CalendarDays,CarFront,RotateCcw,ShieldCheck} from "lucide-react";
import {ADVANCE_RIDE_DEMO as D,DEMO_ZONES,demoLocalClock,validateDemoRide,makeDemoRide,decideDemoRide} from "./privateAdvanceRideModel.mjs";
import "./PrivateAdvanceRideDemo.css";

// Server founder proof comes from OnboardingLab. State stays in this mounted
// fictional preview; no provider calls, contact records, sharing, or writes.
const initial=()=>({pickup:D.places[0],dropoff:D.places[1],date:D.date,time:D.time,timezone:D.timezone,cutoff:D.cutoff,includePhone:false,sharePhone:false});
export default function PrivateAdvanceRideDemo(){
 const [params]=useSearchParams(),linked=params.get("rider")==="returning-demo";
 const [details,setDetails]=useState(initial),[stage,setStage]=useState("intake"),[request,setRequest]=useState(null),[decision,setDecision]=useState("");
 const set=(key,value)=>setDetails(d=>({...d,[key]:value}));
 const local=demoLocalClock(details.timezone),validation=validateDemoRide(details);
 const reset=()=>{setDetails(initial());setStage("intake");setRequest(null);setDecision("");};
 const submit=()=>{const result=makeDemoRide(details);if(result&&!request){setRequest(result);setStage("rider");}};
 const decide=()=>{if(request?.status==="REQUESTED"&&decision){setRequest(r=>decideDemoRide(r,decision));setDecision("");}};
 const label=request?.status==="ACCEPTED"?"Accepted (simulation)":request?.status==="DECLINED"?"Declined (simulation)":"Awaiting owner confirmation";
 return <section className="sw-taxi-demo" aria-label="Private advance ride demonstration">
  <header className="sw-taxi-head"><Link to="/private?tab=onboarding-lab" aria-label="Back to Private Onboarding Lab"><ArrowLeft size={18}/></Link><img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/><div><h1>Advance Ride Demo</h1><small>{D.business}</small></div><button type="button" onClick={reset} aria-label="Reset fictional ride"><RotateCcw size={18}/></button></header>
  <div className="sw-taxi-warning"><ShieldCheck size={15}/> FOUNDER PRIVATE · ALL DETAILS FICTIONAL</div>
  {!linked?<div className="sw-taxi-body"><div className="sw-taxi-card"><h2>Returning rider link</h2><p>Show how a returning rider reaches one named taxi business directly. This sample link is not a real registration, customer or public booking link.</p><Link className="sw-taxi-primary" to="/private?tab=advance-ride-demo&rider=returning-demo">Open sample returning-rider link</Link></div><p>Only advance requests are demonstrated. No live availability, dispatch, payment or messages.</p></div>:<>
  <nav className="sw-taxi-role" aria-label="Fictional demo viewpoints"><button type="button" aria-pressed={stage!=="owner"} onClick={()=>setStage(request?"rider":"intake")}>Rider</button><button type="button" disabled={!request} aria-pressed={stage==="owner"} onClick={()=>setStage("owner")}>Owner queue</button></nav>
  <div className="sw-taxi-body" aria-live="polite">
   {stage==="intake"&&<>
    <div className="sw-taxi-card"><span className="sw-taxi-kicker">Direct request · Sample returning rider</span><h2>{D.rider}</h2><p>Prefilled fictional profile. No real contact information is used.</p></div>
    <div className="sw-taxi-card"><h2>Where are you going?</h2><label>Pickup<select value={details.pickup} onChange={e=>set("pickup",e.target.value)}>{D.places.map(x=><option key={x}>{x}</option>)}</select></label><label>Drop-off<select value={details.dropoff} onChange={e=>set("dropoff",e.target.value)}>{D.places.map(x=><option key={x}>{x}</option>)}</select></label><div className="sw-taxi-grid"><label>Ride date<input type="date" value={details.date} onChange={e=>set("date",e.target.value)}/></label><label>Pickup time<input type="time" value={details.time} onChange={e=>set("time",e.target.value)}/></label></div></div>
    <details className="sw-taxi-card"><summary>Sample business advance-request rule</summary><p>Fictional clock: {local?.date} · {local?.time}. Submit before the previous local calendar day's cutoff, not a rolling 24 hours.</p><label>Owner timezone<select value={details.timezone} onChange={e=>set("timezone",e.target.value)}>{DEMO_ZONES.map(x=><option key={x}>{x}</option>)}</select></label><label>Owner preceding-day cutoff<input type="time" value={details.cutoff} onChange={e=>set("cutoff",e.target.value)}/></label></details>
    <details className="sw-taxi-card"><summary>Optional callback number (fictional)</summary><p>Self-reported sample number only; no verification or SMS.</p><label className="sw-taxi-check"><input type="checkbox" checked={details.includePhone} onChange={e=>setDetails(d=>({...d,includePhone:e.target.checked,sharePhone:false}))}/> Include fictional callback {D.phone}</label>{details.includePhone&&<label className="sw-taxi-check"><input type="checkbox" checked={details.sharePhone} onChange={e=>set("sharePhone",e.target.checked)}/> Explicitly share this fictional number only with {D.business} for this sample request.</label>}</details>
    <p className="sw-taxi-note">Return trips require a separate request. This V1 demonstration includes one trip only.</p>
    {!validation.ok&&<p role="alert" className="sw-taxi-error">{validation.error}</p>}
   </>}
   {stage==="review"&&<div className="sw-taxi-card"><span className="sw-taxi-kicker">Review sample request</span><h2>{D.business}</h2><Journey trip={{pickup_address:details.pickup,dropoff_address:details.dropoff,requested_date:details.date,requested_time:details.time,timezone:details.timezone,...(details.includePhone&&details.sharePhone?{contact_phone:D.phone,share_consent:true,contact_phone_verified:false}:{})}}/><p>Submitting this fictional request only creates a local demo entry marked REQUESTED. The sample rider name, journey and requested time are for the named fictional owner only; callback is included only with explicit consent. No availability is confirmed and no driver is assigned.</p></div>}
   {stage==="rider"&&request&&<><div className="sw-taxi-card"><span className="sw-taxi-kicker">Rider view · {request.request_id}</span><h2 role="status">{label}</h2><p>{request.status==="REQUESTED"?"REQUESTED · Sent to the fictional owner's demo queue for review. No availability has been confirmed.":request.status==="ACCEPTED"?"ACCEPTED · The fictional owner accepted the proposed journey in this demo. No actual vehicle is booked or dispatched.":"DECLINED · The fictional owner declined this requested journey. No booking or automatic rerouting occurred."}</p><Journey trip={request}/></div><button type="button" className="sw-taxi-primary" onClick={()=>setStage("owner")}>View fictional owner queue</button></>}
   {stage==="owner"&&request&&<><div className="sw-taxi-card"><span className="sw-taxi-kicker">Business scheduling queue · 1 simulated request</span><h2>{D.business}</h2><p>{D.rider} · {request.request_id}</p><span className="sw-taxi-status">{request.status}</span><Journey trip={request}/><p>{request.status==="REQUESTED"?"Review the requested journey and decide manually. No availability or scheduling is inferred.":"This sample decision is recorded in memory only; no notification or dispatch occurred."}</p></div>{request.status==="REQUESTED"&&<div className="sw-taxi-card"><h2>Owner decision</h2><div className="sw-taxi-grid"><button type="button" aria-pressed={decision==="ACCEPTED"} onClick={()=>setDecision("ACCEPTED")}>Accept request</button><button type="button" aria-pressed={decision==="DECLINED"} onClick={()=>setDecision("DECLINED")}>Decline request</button></div>{decision&&<p>Confirm this simulated {decision.toLowerCase()} decision. No message is sent.</p>}</div>}</>}
  </div>
  <footer className="sw-taxi-footer">
   {stage==="intake"&&<button type="button" className="sw-taxi-primary" disabled={!validation.ok} onClick={()=>setStage("review")}>Review sample ride</button>}
   {stage==="review"&&<><button type="button" className="sw-taxi-primary" disabled={!validation.ok} onClick={submit}>Confirm sample request</button><button type="button" onClick={()=>setStage("intake")}>Edit details</button></>}
   {stage==="owner"&&request?.status==="REQUESTED"&&<button type="button" className="sw-taxi-primary" disabled={!decision} onClick={decide}>Confirm simulated decision</button>}
   {stage==="owner"&&request?.status!=="REQUESTED"&&<button type="button" className="sw-taxi-primary" onClick={()=>setStage("rider")}>View rider status</button>}
   {stage==="rider"&&request?.status!=="REQUESTED"&&<button type="button" onClick={reset}>Start new fictional request</button>}
   <p>No real customer, ride request, availability check, GPS, dispatch, payment or messages.</p>
  </footer></>}
 </section>;
}
function Journey({trip}){return <dl className="sw-taxi-journey"><div><dt>Pickup</dt><dd>{trip.pickup_address}</dd></div><div><dt>Drop-off</dt><dd>{trip.dropoff_address}</dd></div><div><dt>Requested time</dt><dd><CalendarDays size={15}/> {trip.requested_date} · {trip.requested_time}</dd></div><div><dt>Business timezone</dt><dd>{trip.timezone}</dd></div>{trip.share_consent===true&&trip.contact_phone===D.phone&&<div><dt>Fictional callback · shared with named business only · unverified</dt><dd>{trip.contact_phone}</dd></div>}</dl>;}
