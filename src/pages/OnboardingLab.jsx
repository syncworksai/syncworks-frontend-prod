import React,{useEffect,useRef,useState} from "react";
import { Link, useNavigate } from "react-router-dom";
import {ArrowLeft,CheckCircle2,RotateCcw,ShieldCheck,Sparkles,Home,CalendarDays,ClipboardCheck,ListChecks,Users,BriefcaseBusiness,Dumbbell,Wallet,CloudSun,Bell,Settings,NotebookText,Activity,Megaphone,Mail,Plus,FileText,X,Menu,ChevronRight,KeyRound,FolderOpen,Wrench,Receipt} from "lucide-react";
import {useAuth} from "../auth/AuthContext";
import api,{getToken} from "../api/client";
import {freshLab,labNext,labSteps,SAMPLE_PERSON,verifiedLabAccess,BLANK_DASHBOARDS,tenantDemoWeek} from "./onboardingLabModel.mjs";
import "./OnboardingLab.css";
import PrivateConciergeDemo from "./PrivateConciergeDemo";
import PrivateAdvanceRideDemo from "./PrivateAdvanceRideDemo";
import PrivateCoverageDemo from "./PrivateCoverageDemo";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import {useAnchoredPhoneDrawer} from "../components/shell/useAnchoredPhoneDrawer";

// Reuse measured phone chrome without changing the shared nav or role demo dialogs.
function LabShell({children,preview,conciergeDemo=false}){
 const ref=useRef(null),phone=useCustomerPhoneMode();
 useAnchoredPhoneDrawer(ref,phone);
 return <main ref={ref} className="sw-onboard-lab" data-lab-shell="true" data-lab-phone={phone?"true":undefined} data-onboarding-lab={preview?"true":undefined} data-concierge-demo-shell={conciergeDemo?"true":undefined}>{children}</main>;
}

// Founder proof is the existing server-authorized immutable account pilot.
// No registration, identity update, provider call, chat, email or invite occurs in this component.
export default function OnboardingLab({preview="lab"}){
 const {user,isAuthed}=useAuth(),owner=String(user?.id||"");
 const [proof,setProof]=useState({owner:"",status:"checking"}),[retry,setRetry]=useState(0),verifiedToken=useRef(null);
 useEffect(()=>{let alive=true;const controller=new AbortController(),token=getToken();verifiedToken.current=null;setProof({owner,status:"checking"});if(!isAuthed||!owner||!token){setProof({owner,status:"denied"});return()=>{alive=false;controller.abort()}};api.get("/sync-ai/freelance/pilot/access/",{signal:controller.signal,timeout:10000,expectedAuthToken:token}).then(({data})=>{if(!alive)return;const allowed=verifiedLabAccess(data,owner,getToken()===token,isAuthed);if(allowed)verifiedToken.current=token;setProof({owner,status:allowed?"ready":"denied"});}).catch(e=>{if(alive)setProof({owner,status:[401,403].includes(e?.response?.status)?"denied":"unavailable"})});return()=>{alive=false;controller.abort();verifiedToken.current=null}},[owner,isAuthed,retry]);
 useEffect(()=>{const recheck=()=>{if(document.visibilityState!=="hidden")setRetry(n=>n+1)};window.addEventListener("storage",recheck);return()=>window.removeEventListener("storage",recheck)},[]);
 const allowed=isAuthed&&proof.owner===owner&&proof.status==="ready"&&verifiedToken.current&&verifiedToken.current===getToken();
 if(!allowed)return <LabShell><div className="sw-lab-panel"><h1>Private Onboarding Lab</h1><p role="status">{proof.status==="checking"?"Verifying founder access…":proof.status==="unavailable"?"Founder access could not be verified.":"This preview is not available for this account."}</p>{proof.status==="unavailable"&&<button type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button>}<Link to="/customer">Return Home</Link></div></LabShell>;
 if(preview==="concierge-demo")return <LabShell conciergeDemo><PrivateConciergeDemo key={owner}/></LabShell>;
 if(preview==="coverage-demo")return <LabShell conciergeDemo><PrivateCoverageDemo key={owner}/></LabShell>;
 if(preview==="advance-ride-demo")return <PrivateSignupWorkspace key={owner}/>;
 return preview==="lab"?<LabPreview key={owner}/>:<BlankDashboard key={owner+preview} role={preview}/>;
}
function PrivateSignupWorkspace(){
 const [mode,setMode]=useState("workspace"),[role,setRole]=useState(""),[plan,setPlan]=useState(""),[coverage,setCoverage]=useState(null),[entry,setEntry]=useState(""),[version,setVersion]=useState(0),[guidedState,setGuidedState]=useState(null);
 const restart=()=>{setRole("");setPlan("");setCoverage(null);setGuidedState(null);setEntry("");setMode("workspace");setVersion(x=>x+1)};
 const begin=next=>{setRole(next);setPlan("");setCoverage(null);setGuidedState(null);setMode("guided")};
 if(mode==="guided")return <LabPreview key={role+version} initialRole={role} startingState={guidedState} onExit={restart} onCompleted={receipt=>{setGuidedState(receipt);if(role==="business")setMode("business-setup");else{setEntry("customer");setMode("workspace")}}}/>;
 if(mode==="business-setup")return <LabShell conciergeDemo><section className="sw-signup-embedded" aria-label="Fictional business setup"><header className="sw-lab-head"><button onClick={restart}><ArrowLeft size={16}/> Exit signup</button><span>Business setup · DEMO</span></header><div className="sw-signup-content"><div className="sw-lab-panel"><h1>Business services & plan</h1><p>Choose a fictional plan for the Example HVAC service. No account, checkout or subscription is created.</p><div className="sw-lab-field"><small>Sample service</small><strong>HVAC · air conditioning</strong></div><div className="sw-lab-choices">{[["LEADS_ONLY","Leads-only · sample"],["FULL_METERED","Full Business with metered fee · sample"],["FULL_FLAT","Full Business flat · sample"]].map(([key,label])=><button key={key} aria-pressed={plan===key} onClick={()=>setPlan(key)}>{label}</button>)}</div></div></div><footer className="sw-lab-actions"><button onClick={()=>setMode("guided")}>Back</button><button disabled={!plan} onClick={()=>setMode("coverage")}>Continue to coverage</button></footer></section></LabShell>;
 if(mode==="coverage")return <LabShell conciergeDemo><PrivateCoverageDemo onExit={restart} onComplete={receipt=>{setCoverage(receipt);setEntry("business");setMode("workspace")}}/></LabShell>;
 return <LabShell conciergeDemo><PrivateAdvanceRideDemo key={version+entry} entryRole={entry} signupPlan={plan} signupCoverage={coverage} onSignup={begin} onRestart={restart}/></LabShell>;
}
function LabPreview({initialRole="",startingState=null,onExit,onCompleted}={}){
 const embedded=!!onCompleted;
 const [state,setState]=useState(()=>startingState?{...startingState,finished:false}:{...freshLab(),role:initialRole});
 const steps=labSteps(state.role),step=steps[state.step];
 const set=(key,value)=>setState(old=>({...old,[key]:value}));
 const setBusiness=(key,value)=>setState(old=>({...old,business:{...old.business,[key]:value}}));
 const reset=()=>embedded?onExit():setState(freshLab());
 const move=index=>setState(old=>({...old,step:index,finished:false}));
 const next=()=>setState(labNext);
 const field=(label,value)=><div className="sw-lab-field"><small>{label}</small><strong>{value||"Not entered"}</strong></div>;
 const choice=(label,value,onClick)=><button type="button" aria-pressed={value} onClick={onClick}>{label}</button>;
 return <LabShell preview={!embedded} conciergeDemo={embedded}>
 <div className={embedded?"sw-signup-embedded":"sw-lab-existing"}>
   <header className="sw-lab-head">{embedded?<button type="button" onClick={onExit}><ArrowLeft size={16}/> Exit signup</button>:<Link to="/private"><ArrowLeft size={16}/> Private</Link>}<button type="button" onClick={reset}><RotateCcw size={16}/> Reset</button></header>
   <section className="sw-lab-panel">
    <div className="sw-lab-badge"><ShieldCheck size={16}/> Founder preview · fiction only</div><h1>{embedded?(state.role==="business"?"Business signup · Demo":"Customer signup · Demo"):"Onboarding Lab"}</h1>
    {!embedded&&<><p>Practice the guided Personal and Business signup without creating a real account. All answers are sample data. Nothing is saved, sent or charged.</p><PreviewLinks/></>}
    {!state.role?<div className="sw-lab-choices"><button type="button" onClick={()=>set("role","personal")}>Preview Personal signup</button><button type="button" onClick={()=>set("role","business")}>Preview Business signup</button></div>:state.finished?<div role="status" className="sw-lab-result"><CheckCircle2 size={30}/><h2>{state.role==="business"?"Sample account & company ready":"Sample account ready"}</h2><p>Preview finished. No account, business, verification email, connection or subscription was created.</p>{embedded?<button type="button" onClick={()=>onCompleted(state)}>{state.role==="business"?"Continue to business setup":"Open Customer workspace"}</button>:<><button type="button" onClick={reset}>Run again</button><Link to="/private">Return to Private</Link></>}</div>:<>
      <div className="sw-lab-progress" aria-live="polite">{state.role==="business"?"Business":"Personal"} preview · Step {state.step+1} of {steps.length}</div>
      <div className="sw-lab-progress-line" aria-hidden="true"><span style={{width:((state.step+1)/steps.length*100)+"%"}}/></div>
      <div className="sw-lab-question"><Sparkles size={20}/><div><small>Sydney · Setup guide (simulated)</small><h2>{step.question}</h2><p>{embedded&&step.id==="location"?"This sample choice never requests device location. Real use is optional.":step.why}</p></div></div>
      <div className="sw-lab-answers" key={step.id}>
       {step.id==="email"&&field("Example email",SAMPLE_PERSON.email)}
       {step.id==="verify"&&<>{field("Simulated code","123456")}{choice(state.verified?"Verification simulated":"Simulate entering the code",state.verified,()=>set("verified",true))}</>}
       {step.id==="name"&&<>{field("First name",SAMPLE_PERSON.firstName)}{field("Last name",SAMPLE_PERSON.lastName)}</>}
       {step.id==="username"&&field("Username",SAMPLE_PERSON.username)}
       {step.id==="password"&&field("Sample password","•••••••• (no real password)")}
       {step.id==="accountReview"&&<>{field("Simulated verified email",state.verified?SAMPLE_PERSON.email:"Not verified")}{field("Name",SAMPLE_PERSON.firstName+" "+SAMPLE_PERSON.lastName)}{field("Username",SAMPLE_PERSON.username)}<button type="button" onClick={()=>move(2)}>Review sample name again</button></>}
       {step.id==="contact"&&<>{field("Verified contact",SAMPLE_PERSON.email)}{choice("Use example mobile number",state.phone,()=>set("phone",true))}{choice("Skip optional number",!state.phone,()=>set("phone",false))}</>}
       {step.id==="home"&&<>{choice("Use example Home",state.home,()=>set("home",true))}{choice("Skip Home",!state.home,()=>set("home",false))}{state.home&&field("Example Home",SAMPLE_PERSON.home)}</>}
       {step.id==="location"&&<>{choice("Simulate using current location",state.location,()=>set("location",true))}{choice("Skip current location",!state.location,()=>set("location",false))}{embedded&&<details><summary>How location works</summary><p>{step.why}</p></details>}</>}
       {step.id==="identityReview"&&<>{field("Contact",SAMPLE_PERSON.email)}{field("Mobile",state.phone?SAMPLE_PERSON.phone:"Not added")}{field("Home",state.home?SAMPLE_PERSON.home:"Not added")}{field("Current location",state.location?"Location checked (simulated)":"Not requested")}<button type="button" onClick={()=>move(6)}>Edit sample choices</button></>}
       {step.id==="business0"&&field("Business name",state.business.name)}
       {step.id==="business1"&&<>{choice("Use sample business email",!!state.business.business_email,()=>setBusiness("business_email","company@example.invalid"))}{choice("Use sample personal email",!state.business.business_email,()=>setBusiness("business_email",""))}</>}
       {step.id==="business2"&&<>{choice("Use optional sample phone",!!state.business.phone,()=>setBusiness("phone","555-0100"))}{choice("Skip for now",!state.business.phone,()=>setBusiness("phone",""))}</>}
       {step.id==="business3"&&<>{field("City / state",state.business.city+", "+state.business.state)}{field("Service ZIP",state.business.base_zip+" (sample)")}</>}
       {step.id==="business4"&&<>{choice("Yes, receive eligible requests",state.business.accepts_marketplace_tickets,()=>setBusiness("accepts_marketplace_tickets",true))}{choice("Not now",!state.business.accepts_marketplace_tickets,()=>setBusiness("accepts_marketplace_tickets",false))}</>}
       {step.id==="business5"&&<>{field("Business",state.business.name)}{field("Contact",state.business.business_email||SAMPLE_PERSON.email)}{field("Phone",state.business.phone||"Not added")}{field("Service area",state.business.city+", "+state.business.state+" "+state.business.base_zip)}{field("Marketplace",state.business.accepts_marketplace_tickets?"Allowed (simulated)":"Not now")}<button type="button" onClick={()=>move(PERSONAL_COUNT+4)}>Edit Marketplace answer</button><p>Real services, coverage and plan review come next. They will not be activated here.</p></>}
      </div>
      <footer className="sw-lab-actions"><button type="button" onClick={()=>state.step===0?reset():move(state.step-1)}>Back</button><button type="button" onClick={next} disabled={step.id==="verify"&&!state.verified}>{state.step===steps.length-1?"Finish preview":step.id==="accountReview"?"Simulate account creation":"Continue"}</button></footer>
    </>}
   </section>
 </div>
 </LabShell>;
}
const PERSONAL_COUNT=labSteps("personal").length;

function PreviewLinks(){return <nav className="sw-lab-preview-links" aria-label="Blank dashboard previews">{Object.entries(BLANK_DASHBOARDS).map(([role,d])=><Link key={role} to={"/private?tab=blank-"+role}>Blank {role==="personal"?"Personal":role==="business"?"Business":role==="tenant"?"Tenant":"Tenant invitation"} screen</Link>)}<Link to="/private?tab=concierge-demo">Concierge Demo</Link><Link to="/private?tab=advance-ride-demo">Interactive demo workspace</Link><Link to="/private?tab=coverage-demo">Business coverage demo</Link></nav>;}
const previewIcons={tasks:ListChecks,requests:ClipboardCheck,social:Users,business:BriefcaseBusiness,fitness:Dumbbell,finance:Wallet,calendar:CalendarDays,activity:Activity,growth:Megaphone,settings:Settings,statement:Receipt,lease:KeyRound,documents:FolderOpen,message:Mail};
function TenantSampleDetail({panel,dashboard,week,choose,sampleReceipt,setSampleReceipt}){
 const row=(label,value)=><div className="sw-demo-tenant-row" key={label}><small>{label}</small><strong>{value}</strong></div>;
 const group=(title,rows)=><section className="sw-demo-tenant-card"><h3>{title}</h3>{rows.map(([label,value])=>row(label,value))}</section>;
 const note=<p className="sw-demo-tenant-note">Fictional sample only. Nothing is saved, shared, sent or charged.</p>;
 const localReview=(label,receipt)=>sampleReceipt?<p role="status">{sampleReceipt}</p>:<button type="button" onClick={()=>setSampleReceipt(receipt)}>{label}</button>;
 if(panel==="Pay Rent"||panel==="Rent")return <>{group("Rent & balance",[["Sample monthly rent",dashboard.rent.amount],["Past due",dashboard.rent.pastDue],["Next due",dashboard.rent.dueDate],["Last payment",dashboard.rent.lastPayment]])}<p>Online payments are disabled in this demo. Contact management for verified payment instructions.</p><button type="button" disabled>Pay online · unavailable</button>{panel==="Pay Rent"&&localReview("Simulate payment review","Demo payment reviewed. No charge, receipt or balance change occurred.")}{note}</>;
 if(panel==="Statements")return <>{group("Current sample period",[["Rent charge",dashboard.rent.amount],["Fictional payment",dashboard.rent.lastPayment],["Remaining sample balance",dashboard.rent.pastDue]])}<p>The real statement lists posted transactions by month. Housing assistance is separate where applicable.</p>{note}</>;
 if(panel==="Lease")return <>{group("Home & lease",[["Property","Example Court"],["Unit","2B"],["Sample term","Month to month"],["Monthly rent",dashboard.rent.amount]])}<p>Actual lease details are visible only after the invitation connects the authorized account.</p>{note}</>;
 if(panel==="Documents")return <>{group("Shared documents",[["Example lease","Sample · view unavailable"],["Example statement","Sample · view unavailable"]])}<p>No signed agreement, private file, upload or real document is available from this demo.</p>{note}</>;
 if(panel==="Messages")return <>{group("Management messages",[["Inbox","No sample conversations"]])}<p>Live conversations are private to your assigned management company.</p>{localReview("Preview message routing","Demo message routing reviewed. No message was sent.")}{note}</>;
 if(panel==="Requests")return <>{group("Maintenance history",[["Sample issue",week?.requestTitle||"Kitchen sink repair"],["Status",week?.requestStatus||"Scheduled"]])}<button type="button" onClick={e=>choose("Create Request",e)}>Preview a new request</button>{note}</>;
 if(panel==="Create Request")return <>{group("Example maintenance form",[["Short title","Kitchen sink leaking"],["Priority","Routine"],["Description","Water dripping below sink"],["Permission to enter","Not granted in sample"]])}<p>The linked management company reviews and assigns live requests. Emergency repairs should use management's confirmed emergency contact.</p>{localReview("Simulate request routing","Demo routing reviewed. No maintenance request was created or sent.")}{note}</>;
 if(panel==="Settings"||panel==="More")return <>{group("Tenant preferences",[["Profile","Sample only"],["Notification preference","Sample only"],["Invitation link","Connected (fictional)"]])}<p>No real account, email, password or notification setting can change in this preview.</p>{panel==="More"&&["Statements","Lease","Documents","Requests","Settings"].map(label=><button key={label} type="button" onClick={e=>choose(label,e)}>{label}</button>)}{note}</>;
 return null;
}

function BlankDashboard({role}){
 const dashboard=BLANK_DASHBOARDS[role], [panel,setPanel]=useState(null),[sampleReceipt,setSampleReceipt]=useState(""), trigger=useRef(null), close=useRef(null), dialog=useRef(null), frame=useRef(null), navigate=useNavigate();
 const week=role==="tenant"?tenantDemoWeek():null;
 const choose=(label,event)=>{if(label!=="Demo screens"&&!(label==="This Week"&&week)&&!dashboard.details[label])return;if(!panel)trigger.current=event?.currentTarget||null;setSampleReceipt("");setPanel(label)};
 const dismiss=()=>{setPanel(null);setSampleReceipt("");requestAnimationFrame(()=>trigger.current?.focus())};
 // A true top-layer preview makes the underlying live account chrome inert.
 // It cannot accidentally use the founder's real navigation or alert controls.
 useEffect(()=>{const node=frame.current;if(!node)return;node.showModal();return()=>{if(node.open)node.close()}},[]);
 useEffect(()=>{if(!panel||!dialog.current)return;const node=dialog.current;node.showModal();close.current?.focus();return()=>{if(node.open)node.close()}},[panel]);
 const btn=(label,Icon=FileText)=> <button type="button" aria-label={label} onClick={e=>choose(label,e)}><Icon size={18} aria-hidden="true"/><span>{label}</span></button>;
 if(!dashboard)return null;
 return <dialog ref={frame} className="sw-onboard-lab sw-blank-preview sw-blank-frame" data-blank-role={role} aria-label={role+" dashboard Demo Mode"} aria-describedby="sw-blank-demo-description" onCancel={e=>{e.preventDefault();if(!panel)navigate("/private?tab=onboarding-lab")}}>
  <header className="sw-blank-mode-bar">
   <Link to="/private?tab=onboarding-lab" aria-label="Exit Demo Mode to Private Onboarding Lab"><ArrowLeft size={20}/></Link>
   <span className="sw-blank-mode-pill"><ShieldCheck size={13}/> Demo Mode</span>
   <button type="button" aria-label="Choose demo screen" onClick={e=>choose("Demo screens",e)}><Menu size={20}/></button>
  </header>
  <p className="sw-blank-sr-only" id="sw-blank-demo-description">Founder simulation · layout approximation · no live data. No real actions can be taken.</p>
  <main className="sw-blank-screen">
   <header className="sw-blank-heading"><div><small>{dashboard.subtitle}</small><h1>{dashboard.title}</h1>{role==="tenant-invitation"&&<p>{dashboard.description}</p>}</div>
    {role==="personal"?btn("Weather",CloudSun):role==="tenant-invitation"?btn("Refresh",RotateCcw):btn("Settings",Settings)}
   </header>
   {role==="personal"&&<div className="sw-blank-quick"><span>Quick access</span>{btn("Settings",Settings)}{btn("Daily Brief",NotebookText)}{btn("Notifications",Bell)}</div>}
   {role==="business"&&<><section className="sw-blank-summary sw-blank-operations"><div><strong>Operations pulse</strong><p>Review calls, scheduling and team performance</p></div><div className="sw-blank-metrics">{dashboard.metrics.map(([label,value])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div></section><div className="sw-blank-summary sw-blank-team"><div><strong>Active tickets</strong><p>No active tickets yet.</p></div><div><strong>Team now</strong><p>No technicians assigned.</p></div></div></>}
   {role==="tenant"&&<section className="sw-blank-summary sw-blank-rent"><header><div><small>Rent & balance</small><strong className="sw-demo-rent-value">{dashboard.rent.amount}</strong></div><div><small>Next due date</small><strong>{dashboard.rent.dueDate}</strong></div></header><div className="sw-blank-rent-meta"><span>Past due <strong>{dashboard.rent.pastDue}</strong></span><span>Last payment <strong>{dashboard.rent.lastPayment}</strong></span></div><div className="sw-blank-tenant-actions">{btn("Pay Rent",Wallet)}{btn("Create Request",Wrench)}</div></section>}
   {week&&<button type="button" className="sw-blank-summary sw-blank-week" onClick={e=>choose("This Week",e)} aria-label="This Week: maintenance and rent"><header><strong><CalendarDays size={17}/> This Week</strong><ChevronRight size={16}/></header><div data-week-tone="maintenance"><span>{week.requestTitle} · {week.requestStatus}</span><small>{week.maintenanceDate}, {week.maintenanceTime}</small></div><div data-week-tone={week.rentDueThisWeek?"rent":undefined}><span>{week.rentSummary}</span>{week.rentDueThisWeek&&<strong>{dashboard.rent.amount}</strong>}</div></button>}
   {role==="tenant-invitation"?<section className="sw-blank-summary sw-blank-invite"><small>Secure connection required</small><h2>Connect your tenant account</h2><p>Use the invitation sent by your property management company. Sign in with the same email address that received it.</p>{btn("Accept Invitation",Mail)}</section>:<div className="sw-blank-grid">{dashboard.tiles.map(([label,hint,icon])=>{const Icon=previewIcons[icon]||FileText;return <button type="button" key={label} onClick={e=>choose(label,e)} data-icon-tone={icon}><span className="sw-blank-icon"><Icon size={21}/></span><strong>{label}</strong><small>{hint}</small></button>})}</div>}

   {role==="personal"&&<section className="sw-blank-summary sw-blank-calendar"><header><strong><CalendarDays size={17}/> Today's calendar</strong><button type="button" onClick={e=>choose("Today's calendar",e)}>Open calendar <ChevronRight size={15}/></button></header><p>No events scheduled today.</p></section>}
  </main>
  <nav className="sw-blank-dock" aria-label="Simulated role navigation">{dashboard.dock.map(label=>label==="Home"?<button type="button" key={label} aria-current="page" onClick={dismiss}><Home size={20}/><small>{label}</small></button>:label==="Back"?<Link key={label} to="/private?tab=onboarding-lab"><ArrowLeft size={20}/><small>{label}</small></Link>:<button type="button" key={label} onClick={e=>choose(label,e)}>{["Concierge","New Call","Create Request"].includes(label)?<img className="sw-blank-center-logo" src="/brands/syncworks new logo.jpg" alt=""/>:React.createElement(({Calendar:CalendarDays,Inbox:Mail,Apps:BriefcaseBusiness,Requests:ClipboardCheck,Messages:Mail,Rent:Wallet,More:Menu,Settings})[label]||FileText,{size:20})}<small>{label}</small></button>)}</nav>
  {panel&&<dialog ref={dialog} className="sw-blank-overlay sw-blank-detail" aria-label={panel} onCancel={e=>{e.preventDefault();e.stopPropagation();dismiss()}} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}><section className="sw-lab-panel"><header className="sw-lab-head"><h2>{panel}</h2><button type="button" ref={close} onClick={dismiss} aria-label="Close preview detail"><X size={18}/></button></header><div className="sw-blank-detail-body">{panel==="Demo screens"?<><p>These layouts are examples only. Nothing is connected to real records.</p><PreviewLinks/><Link to="/private?tab=onboarding-lab">Exit to Onboarding Lab</Link></>:panel==="This Week"&&week?<><p>Sample maintenance request: {week.requestTitle} · {week.requestStatus}.</p><p>Example service visit: {week.maintenanceDate}, {week.maintenanceTime}. Your linked management company coordinates the visit.</p><p>{week.rentSummary}{week.rentDueThisWeek?": "+dashboard.rent.amount+".":". Next sample due date: "+week.rentDate+"."}</p><p>No grace period or late fee is assumed. Live rent reminders use the verified lease and confirmed payment records.</p><p>Fictional schedule only. Nothing is booked, changed or sent.</p></>:role==="tenant"?<TenantSampleDetail panel={panel} dashboard={dashboard} week={week} choose={choose} sampleReceipt={sampleReceipt} setSampleReceipt={setSampleReceipt}/>:<><p>{dashboard.details[panel]}</p><p>Simulated only. Nothing is saved or sent.</p></>}</div><button type="button" onClick={dismiss}>Done</button></section></dialog>}
 </dialog>
}
