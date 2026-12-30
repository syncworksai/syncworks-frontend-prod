import React,{useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,ArrowUp,CheckCircle2,ClipboardList,RotateCcw,ShieldCheck,Search} from "lucide-react";
import {PRIVATE_CATALOG_ROWS,PRIVATE_DEMO_SHORTCUTS,PRIVATE_DEMO_OUTCOMES,privateDemoScenario,privateDemoSearch,sampleAnswer,fictionalSavedOutcome} from "./privateConciergeExamples.mjs";
import "./PrivateConciergeDemo.css";

// Founder proof is supplied by OnboardingLab. Every answer and outcome is a
// local fictional fixture. Browsing the static catalog never resolves a live leaf,
// matches providers, submits a request, books a ride, or sends any communication.
export default function PrivateConciergeDemo(){
  const [scenario,setScenario]=useState("ride"),[answered,setAnswered]=useState(0),[outcome,setOutcome]=useState(""),[choices,setChoices]=useState({}),[providerChoice,setProviderChoice]=useState("");
  const [chooser,setChooser]=useState(false),[search,setSearch]=useState("");
  const history=useRef(null);
  const sample=privateDemoScenario(scenario,choices),done=answered===sample.questions.length;
  const step=sample.questions[answered];
  const results=privateDemoSearch(search);
  const groups=results.reduce((map,row)=>{const k=row.verticalLabel+" / "+row.categoryLabel;if(!map.has(k))map.set(k,[]);map.get(k).push(row);return map;},new Map());
  function reset(){setAnswered(0);setOutcome("");setChoices({});setProviderChoice("");}
  function select(key){if(!privateDemoScenario(key))return;setScenario(key);setChooser(false);setSearch("");reset();}
  useEffect(()=>{const transcript=history.current;if(transcript)transcript.scrollTop=transcript.scrollHeight},[scenario,answered,outcome,providerChoice]);
  const bubble=(text,who,key)=> <div key={key} data-speaker={who} className={"sw-demo-bubble "+(who==="You"?"sw-demo-from-user":"sw-demo-from-concierge")}><span className="sw-demo-speaker">{who}</span><span>{text}</span></div>;
  return <section className="sw-demo-conversation" aria-label="Private Concierge conversation demo">
    <header className="sw-demo-chat-head">
      <Link to="/private?tab=onboarding-lab" aria-label="Back to Private Onboarding Lab"><ArrowLeft size={18}/></Link>
      <img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/>
      <div><h1>Concierge Demo</h1><small>Service discovery assistant</small></div>
      <button type="button" onClick={reset} aria-label="Reset sample conversation"><RotateCcw size={18}/></button>
    </header>
    <div className="sw-demo-chat-warning"><ShieldCheck size={14}/> FOUNDER PRIVATE · SIMULATION ONLY</div>
    <nav className="sw-demo-scenarios" aria-label="Fictional service examples">{PRIVATE_DEMO_SHORTCUTS.map(([key,label])=><button key={key} type="button" aria-pressed={scenario===key} onClick={()=>select(key)}>{label}</button>)}</nav>
    <div className="sw-demo-catalog-bar">
      <button type="button" aria-expanded={chooser} aria-controls="sw-demo-catalog" onClick={()=>setChooser(v=>!v)}><Search size={15}/> Browse all {PRIVATE_CATALOG_ROWS.length} services</button>
      {!chooser&&!PRIVATE_DEMO_SHORTCUTS.some(([key])=>key===scenario)&&<span className="sw-demo-current-service">{sample.label}</span>}
    </div>
    {chooser&&<div id="sw-demo-catalog" className="sw-demo-catalog">
      <label>Search fictional service examples<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search electrical, notary, pet grooming…"/></label>
      <label>Choose a service<select aria-label="Choose a fictional service" value="" onChange={e=>select(e.target.value)}><option value="" disabled>{results.length?("Select "+results.length+" matching service"+(results.length===1?"":"s")):"No matching service examples"}</option>{[...groups].map(([label,rows])=><optgroup key={label} label={label}>{rows.map(row=><option key={row.key} value={row.key}>{row.label}</option>)}</optgroup>)}</select></label>
      <small>Frontend catalog examples only; live category, provider and fulfillment are not verified.</small>
    </div>}
    <div ref={history} className="sw-demo-transcript" role="log" aria-live="polite" aria-label="Fictional sample conversation">
      {bubble("Hi! What can I help you with today?","Concierge","welcome")}
      {bubble(sample.initial,"You","initial")}
      {sample.questions.slice(0,answered+1).map((row,index)=><React.Fragment key={row.id}>{bubble(row.question,"Concierge","q-"+row.id)}{index<answered&&bubble(sampleAnswer(row,choices),"You","a-"+row.id)}</React.Fragment>)}
      {done&&bubble(sample.savedProvider?"I found a compatible saved provider in this fictional example: "+sample.savedProvider+". Would you like to use them or find someone new?":"There is no compatible saved provider in this fictional example. Would you like to explore the Marketplace or view a no-availability outcome?","Concierge","provider")}
      {providerChoice&&bubble(providerChoice==="saved"?"Use "+sample.savedProvider:providerChoice==="marketplace"?"Find someone new (Marketplace)":"View an example with no availability","You","provider-choice")}
      {providerChoice&&bubble("Review your fictional "+sample.label+" request for "+(providerChoice==="saved"?sample.savedProvider:providerChoice==="marketplace"?"Marketplace":"no-availability example")+". Nothing is submitted. Confirm below to simulate the outcome.","Concierge","review")}
      {outcome&&bubble(outcome==="saved"?fictionalSavedOutcome(sample.savedProvider):PRIVATE_DEMO_OUTCOMES[outcome],"Concierge","result")}
    </div>
    <footer className="sw-demo-composer">
      {!done?<>{step.options.length>0&&<div className="sw-demo-options" role="group" aria-label="Choose a fictional answer">{step.options.map(answer=><button type="button" key={answer} aria-pressed={sampleAnswer(step,choices)===answer} onClick={()=>setChoices(v=>({...v,[step.id]:answer}))}>{answer}</button>)}</div>}
      <label>Fictional sample answer<input aria-label="Fictional sample answer" value={sampleAnswer(step,choices)} readOnly/></label><button type="button" className="sw-demo-send-button" onClick={()=>setAnswered(n=>Math.min(n+1,sample.questions.length))}>Send sample <ArrowUp size={17}/></button><button type="button" className="sw-demo-skip" onClick={()=>setAnswered(sample.questions.length)}>Fill all sample answers</button></>:<><div className="sw-demo-stage"><ClipboardList size={16}/> {outcome?"Demo outcome shown":providerChoice?"Review sample request":"Choose a fictional provider route"}</div>
      {!providerChoice?<div className="sw-demo-outcomes"><button type="button" onClick={()=>setProviderChoice("marketplace")}>Find someone new (Marketplace)</button>{sample.savedProvider&&<button type="button" onClick={()=>setProviderChoice("saved")}>Use {sample.savedProvider}</button>}<button type="button" onClick={()=>setProviderChoice("noMatch")}>View no availability</button></div>:!outcome?<><button className="sw-demo-confirm" type="button" onClick={()=>setOutcome(providerChoice)}>{providerChoice==="saved"?"Simulate saved provider request":providerChoice==="marketplace"?"Simulate Marketplace route":"Simulate no availability"}</button><button type="button" className="sw-demo-skip" onClick={()=>setProviderChoice("")}>Change support option</button></>:<><button type="button" className="sw-demo-skip" onClick={()=>{setOutcome("");setProviderChoice("")}}>Change support option</button><button type="button" onClick={reset} className="sw-demo-skip"><CheckCircle2 size={15}/> Start again</button></>}</>}
      {sample.warning&&scenario!=="ride"&&<p className="sw-demo-safety">{sample.warning}</p>}
      <p>Fictional answers only. No request, ride booking, dispatch, charge or messages sent. Live availability and paid ride booking are not available here.</p>
    </footer>
   </section>;
}
