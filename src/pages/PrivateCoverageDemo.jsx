import React,{useState} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,MapPin,RotateCcw,ShieldCheck} from "lucide-react";
import {freshCoverage,addCoverage,coverageReady,sampleMatch,SAMPLE_POSTAL} from "./privateCoverageDemoModel.mjs";
import PrivateCoverageCityPicker from "./PrivateCoverageCityPicker";
import "./PrivateCoverageDemo.css";
export default function PrivateCoverageDemo({onExit,onComplete}={}){
 const [s,set]=useState(freshCoverage),[zip,setZip]=useState(""),[state,setState]=useState("AL"),[err,setErr]=useState(""),[step,move]=useState("setup"),[stage,setStage]=useState(0),[testZip,setTestZip]=useState("36116"),[service,setService]=useState("HVAC");
 const change=(key,value)=>{set(old=>({...old,[key]:value,consent:false}));setErr("")};
 const add=(kind,raw,lookupPlace)=>{const result=addCoverage(s,kind,raw,lookupPlace);if(result.error){setErr(result.error);return false;}set(result.state);setErr("");if(kind==="zip")setZip("");return true;};
 const reset=()=>{set(freshCoverage());setErr("");move("setup");setStage(0);setZip("");setState("AL");setTestZip("36116");setService("HVAC")};
 const match=sampleMatch(s,testZip,service),stageNames=["Primary area","Additional ZIPs","Whole cities","Whole states","Owner review"];
 return <section className="sw-coverage-demo" aria-label="Fictional business coverage demo">
 <header>{onExit?<button onClick={onExit} aria-label="Exit signup"><ArrowLeft size={18}/></button>:<Link to="/private?tab=onboarding-lab" aria-label="Return to Onboarding Lab"><ArrowLeft size={18}/></Link>}<div><h1>Business coverage</h1><small>Example HVAC · Owner workspace</small></div><button onClick={reset} aria-label="Reset demo"><RotateCcw size={18}/></button></header>
 <div className="sw-coverage-banner"><ShieldCheck size={14}/> DEMO · fictional fixtures · no live updates</div>
 {step==="setup"&&<div className="sw-coverage-progress">Step {stage+1} of 5 · {stageNames[stage]}</div>}
 <div className="sw-coverage-body">
 {step==="setup"?<>
 {stage===0&&<section><h2>Service area</h2><div className="sw-coverage-pair"><label>Primary ZIP<select value={s.base} onChange={e=>change("base",e.target.value)}>{Object.keys(SAMPLE_POSTAL).map(z=><option key={z}>{z}</option>)}</select></label><label>Radius (miles)<input type="number" min="1" max="200" value={s.radius} onChange={e=>change("radius",e.target.value)}/></label></div>
 <p>{SAMPLE_POSTAL[s.base]?.city}, {SAMPLE_POSTAL[s.base]?.state} · sample geography only</p>
 <div className="sw-coverage-modes"><button aria-pressed={s.mode==="COMBINED"} onClick={()=>change("mode","COMBINED")}>Primary/radius + ZIPs</button><button aria-pressed={s.mode==="ZIP_ONLY"} onClick={()=>change("mode","ZIP_ONLY")}>ZIPs only</button></div>
 <p>{s.mode==="COMBINED"?"Eligible sample ZIPs may match primary ZIP, evidenced radius, or added ZIPs.":"Only explicitly listed ZIPs match. An empty list holds every request."}</p>
 </section>}
 {stage===1&&<section><h2>Additional ZIPs</h2><div className="sw-coverage-add"><label>Sample ZIP<input value={zip} inputMode="numeric" maxLength={5} onChange={e=>setZip(e.target.value)} placeholder="36116"/></label><button onClick={()=>add("zip",zip)}>Add ZIP</button></div><div className="sw-coverage-chips">{s.zips.map(z=><button key={z} onClick={()=>change("zips",s.zips.filter(x=>x!==z))} aria-label={"Remove ZIP "+z}>{z} ×</button>)}</div></section>}
 {stage===2&&<PrivateCoverageCityPicker cities={s.cities} onEdit={()=>setErr("")} onAdd={(row,lookup)=>add("city",row,lookup)} onRemove={placeId=>change("cities",s.cities.filter(x=>x.placeId!==placeId))}/>}
 {stage===3&&<section><h2>Whole state planning</h2><p>State plans need future verification; they never authorize routing here.</p><div className="sw-coverage-add"><label>Whole state<select value={state} onChange={e=>setState(e.target.value)}><option>AL</option><option>GA</option><option>OH</option><option>IL</option><option>NY</option></select></label><button onClick={()=>add("state",state)}>Add state (plan)</button></div><div className="sw-coverage-chips">{s.states.map(x=><button key={x} aria-label={"Remove state "+x} onClick={()=>change("states",s.states.filter(y=>x!==y))}>{x} ×</button>)}</div></section>}
 {err&&<p className="sw-coverage-error" role="alert">{err}</p>}
 {stage===4&&<section><h2>Owner review</h2><p>Primary ZIP: {s.base} · {s.radius} mi · {s.mode}</p><p>Additional ZIPs: {s.zips.join(", ")||"None"}</p><p>Planning only: {[...s.cities.map(c=>c.canonicalName+", "+c.state),...s.states].join(" · ")||"None"}</p><label className="sw-coverage-consent"><input type="checkbox" checked={s.consent} onChange={e=>set(old=>({...old,consent:e.target.checked}))}/>I approve these fictional sample rules for this simulation only.</label></section>}
 </>:<>
 <section><h2>Review sample rules</h2><p><MapPin size={16}/> {s.mode==="COMBINED"?"Primary ZIP + evidenced radius + ZIPs":"Explicit ZIPs only"}</p><p>Home ZIP: {s.base} · {s.radius} miles saved</p><p>Additional ZIPs: {s.zips.join(", ")||"None"}</p><p>City/state plans: {[...s.cities.map(c=>c.canonicalName+", "+c.state),...s.states].join(" · ")||"None"}</p></section>
 <section><h2>Test sample eligibility</h2><div className="sw-coverage-pair"><label>Requested service<select value={service} onChange={e=>setService(e.target.value)}><option>HVAC</option><option>Plumbing</option></select></label><label>Request ZIP<select value={testZip} onChange={e=>setTestZip(e.target.value)}>{Object.keys(SAMPLE_POSTAL).map(z=><option key={z}>{z}</option>)}<option>99999</option></select></label></div><div className="sw-coverage-result" role="status"><strong>{match.status.replaceAll("_"," ")}</strong><p>{match.reason}</p><p>No actual availability, provider, or dispatch confirmed.</p></div></section>
 </>}
 </div><footer>{step==="setup"?<div className="sw-coverage-footer-actions">{stage>0&&<button onClick={()=>{setStage(n=>n-1);setErr("")}}>Back</button>}{stage<4?<button className="sw-coverage-primary" onClick={()=>{setStage(n=>n+1);setErr("")}}>Continue</button>:<button className="sw-coverage-primary" disabled={!coverageReady(s)} onClick={()=>move("review")}>Review sample rules</button>}</div>:<div className="sw-coverage-footer-actions"><button onClick={()=>{move("setup");setStage(0);setErr("")}}>Edit sample rules</button>{onComplete&&<button className="sw-coverage-primary" onClick={()=>onComplete(s)}>Open Business workspace</button>}</div>}<small>Census place names; fictional sample ZIPs/distances. Nothing is stored or sent.</small></footer></section>
}
