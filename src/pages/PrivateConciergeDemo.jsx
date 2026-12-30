import React,{useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,ArrowUp,CheckCircle2,ClipboardList,RotateCcw,ShieldCheck} from "lucide-react";
import "./PrivateConciergeDemo.css";

// Fictional presentation examples only. The parent Onboarding Lab verifies founder access.
// No provider lookup, location access, real inputs, API calls, storage, payments or sends.
const examples=Object.freeze({
  ride:{label:"Taxi / ride",initial:"I need a ride.",questions:[
    ["Where to?","Example Office · 200 Demo Avenue"],
    ["Where are you coming from?","Example Home · 100 Demo Street"],
    ["When do you need the ride?","Today at 3:00 PM (sample)"],
    ["What phone number can the provider reach you at?","(202) 555-0147"],
    ["Any other details?","Two riders and one small bag."]
  ]},
  hvac:{label:"HVAC",initial:"I need someone to look at my AC.",questions:[
    ["What issue are you having?","The AC is running but not cooling."],
    ["Where do you need service?","Example Home · 100 Demo Street"],
    ["When would you like someone to come?","Today, if available (sample)"],
    ["What phone number can the provider reach you at?","(202) 555-0147"],
    ["Anything else they should know?","Outdoor unit is accessible."]
  ]},
  plumbing:{label:"Plumbing",initial:"I need a plumber.",questions:[
    ["What plumbing issue do you need help with?","The kitchen sink is leaking."],
    ["Where do you need service?","Example Home · 100 Demo Street"],
    ["When would you like someone to come?","Tomorrow morning (sample)"],
    ["What phone number can the provider reach you at?","(202) 555-0147"],
    ["Anything else they should know?","Water is turned off under the sink."]
  ]}
});
const outcomes=Object.freeze({
  marketplace:"Demo result: We would route your request to eligible Marketplace providers. Keep Notifications on for updates; an email update could be sent once connected, if enabled. No actual provider match, notification or email occurred.",
  noMatch:"Demo result: No available provider in the example area. In the intended workflow, we would let you know in Notifications if nobody can help. No real availability check, notification or email occurred."
});

export default function PrivateConciergeDemo(){
  const [scenario,setScenario]=useState("ride"),[answered,setAnswered]=useState(0),[outcome,setOutcome]=useState("");
  const history=useRef(null);
  const sample=examples[scenario],done=answered===sample.questions.length;
  function select(key){setScenario(key);setAnswered(0);setOutcome("");}
  function reset(){setAnswered(0);setOutcome("");}
  useEffect(()=>{const transcript=history.current;if(transcript)transcript.scrollTop=transcript.scrollHeight},[scenario,answered,outcome]);
  const bubble=(text,who,key)=> <div key={key} data-speaker={who} className={"sw-demo-bubble "+(who==="You"?"sw-demo-from-user":"sw-demo-from-concierge")}><span className="sw-demo-speaker">{who}</span><span>{text}</span></div>;
  return <section className="sw-demo-conversation" aria-label="Private Concierge conversation demo">
    <header className="sw-demo-chat-head">
      <Link to="/private?tab=onboarding-lab" aria-label="Back to Private Onboarding Lab"><ArrowLeft size={18}/></Link>
      <img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/>
      <div><h1>Concierge Demo</h1><small>Service discovery assistant</small></div>
      <button type="button" onClick={reset} aria-label="Reset sample conversation"><RotateCcw size={18}/></button>
    </header>
    <div className="sw-demo-chat-warning"><ShieldCheck size={14}/> FOUNDER PRIVATE · SIMULATION ONLY</div>
    <nav className="sw-demo-scenarios" aria-label="Fictional service examples">{Object.entries(examples).map(([key,row])=><button key={key} type="button" aria-pressed={scenario===key} onClick={()=>select(key)}>{row.label}</button>)}</nav>
    <div ref={history} className="sw-demo-transcript" role="log" aria-live="polite" aria-label="Fictional sample conversation">
      {bubble("Hi! What can I help you with today?","Concierge","welcome")}
      {bubble(sample.initial,"You","initial")}
      {sample.questions.slice(0,answered+1).map(([question,answer],index)=><React.Fragment key={index}>{bubble(question,"Concierge","q-"+index)}{index<answered&&bubble(answer,"You","a-"+index)}</React.Fragment>)}
      {done&&bubble("I've got the sample details. Let's review the support options.","Concierge","review")}
      {outcome&&bubble(outcomes[outcome],"Concierge","result")}
    </div>
    <footer className="sw-demo-composer">
      {!done?<><label>Fictional sample answer<input aria-label="Fictional sample answer" value={sample.questions[answered][1]} readOnly/></label><button type="button" className="sw-demo-send-button" onClick={()=>setAnswered(n=>Math.min(n+1,sample.questions.length))}>Send sample <ArrowUp size={17}/></button><button type="button" className="sw-demo-skip" onClick={()=>setAnswered(sample.questions.length)}>Fill all sample answers</button></>:<><div className="sw-demo-stage"><ClipboardList size={16}/> {outcome?"Demo outcome shown":"Review sample request"}</div><div className="sw-demo-outcomes"><button type="button" aria-pressed={outcome==="marketplace"} onClick={()=>setOutcome("marketplace")}>Simulate Marketplace route</button><button type="button" aria-pressed={outcome==="noMatch"} onClick={()=>setOutcome("noMatch")}>Simulate no availability</button></div>{outcome&&<button type="button" onClick={reset} className="sw-demo-skip"><CheckCircle2 size={15}/> Start again</button>}</>}
      <p>Fictional answers only. No request, ride booking, dispatch, charge or messages sent. Live availability and paid ride booking are not available here.</p>
    </footer>
   </section>;
}
