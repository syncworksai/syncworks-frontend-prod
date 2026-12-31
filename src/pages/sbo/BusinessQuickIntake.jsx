import React,{useEffect,useMemo,useRef,useState} from "react";
import {useNavigate,useSearchParams} from "react-router-dom";
import {CheckCircle2,ChevronDown,ChevronRight,ClipboardList,Clock3,MapPin,UserRound,X,Paperclip,FileText,CalendarDays,Users,Wallet} from "lucide-react";
import api from "../../api/client";
import {useAuth} from "../../auth/AuthContext";
import "./BusinessQuickIntake.css";
import WorkspaceDrawer from "../../components/shell/WorkspaceDrawer";
import "../../styles/BusinessWorkspaceTheme.css";
import {useBusinessWorkspaceTheme} from "../../hooks/useBusinessWorkspaceTheme";
import PlaceSearchField from "../../components/PlaceSearchField";

const EMPTY={customer_name:"",phone:"",email:"",service_address:"",service_label:"",description:"",urgency:"STANDARD",scheduled_start:"",estimated_duration_minutes:60,assigned_member_id:"",required_skills:[]};
const field="sw-intake-field";
const asList=(x)=>Array.isArray(x)?x:(x?.results||x?.customers||x?.assignees||[]);
const errText=e=>{const d=e?.response?.data;return(typeof d?.detail==="string"&&d.detail)||Object.values(d||{}).flat().find(x=>typeof x==="string")||e?.message||"Unable to save ticket.";};
const catalogRate=s=>s?.unit_price!==null&&s?.unit_price!==undefined&&String(s.unit_price).trim()!==""&&Number.isFinite(Number(s.unit_price))&&Number(s.unit_price)>=0?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(s.unit_price)):null;
export default function BusinessQuickIntake(props){
 const [params]=useSearchParams(),{activeBusinessId}=useAuth();
 const supportId=params.get("support_business"),businessId=String(activeBusinessId||"");
 return <IntakeDrawer key={supportId?"support:"+supportId:"business:"+businessId} {...props} supportId={supportId} businessId={businessId}/>;
}
function IntakeDrawer({onDismiss,onCreated,supportId,businessId}){
 const nav=useNavigate();
 const {themeProps}=useBusinessWorkspaceTheme();
 const supportMode=Boolean(supportId);
 const base=supportMode?`/platform/businesses/${encodeURIComponent(supportId)}/assist`:"/business";
 const [form,setForm]=useState(EMPTY),[customers,setCustomers]=useState([]),[staff,setStaff]=useState([]),[services,setServices]=useState([]),[partners,setPartners]=useState([]),[partnerId,setPartnerId]=useState("");
 const [search,setSearch]=useState(""),[addressQuery,setAddressQuery]=useState(""),[serviceQuery,setServiceQuery]=useState("");
 const [attachments,setAttachments]=useState([]),[uploadWarning,setUploadWarning]=useState(""),[category,setCategory]=useState(""),[catalogSearch,setCatalogSearch]=useState("");
 const [slots,setSlots]=useState([]),[slotsBusy,setSlotsBusy]=useState(false),[slotsMessage,setSlotsMessage]=useState(""),[scheduleAuto,setScheduleAuto]=useState(false);
 const [panel,setPanel]=useState(null),[saving,setSaving]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(null),[mode,setMode]=useState("queue"),[pickedCatalog,setPickedCatalog]=useState(null),[uncertain,setUncertain]=useState(false);
 const savingRef=useRef(false),createdRef=useRef(false);
 const close=()=>{if(savingRef.current)return;if(onDismiss)onDismiss();else nav(supportMode?"/platform":"/sbo");};
 const reset=()=>{createdRef.current=false;setPanel(null);setSuccess(null);setError("");setUncertain(false);setForm(EMPTY);setMode("queue");setPartnerId("");setPickedCatalog(null);setSearch("");setAddressQuery("");setServiceQuery("");setAttachments([]);setUploadWarning("");setSlots([]);setSlotsMessage("");setScheduleAuto(false);};
 const ready=Boolean((supportMode||businessId)&&[form.customer_name,form.phone,form.email].some(x=>String(x||"").trim())&&form.service_label.trim());
 const routeLabel=mode==="partner"?"Subcontractor":mode==="tech"?"Technician":"Dispatch queue";
 const rate=catalogRate(pickedCatalog);
 const onBack=()=>{if(savingRef.current)return;if(!success&&!uncertain&&JSON.stringify(form)!==JSON.stringify(EMPTY)&&!window.confirm("Close this unsaved request?"))return;close();};
 const closePanel=()=>{if(savingRef.current)return;if(panel==="success"&&success){close();return;}setPanel(null);};
 const set=(key,val)=>setForm(f=>({...f,[key]:val}));
 const opts=useMemo(()=>supportMode?{}:{headers:{"X-Business-Id":businessId}},[supportMode,businessId]);
 useEffect(()=>{
  if(!supportMode&&!businessId)return;
  let active=true;
  const load=(url,setter,options=opts)=>api.get(url,options).then(r=>{if(active)setter(asList(r.data));}).catch(()=>{});
  load(supportMode?`${base}/customers/`:"/business-customers/",setCustomers);
  if(!supportMode){
    load("/tickets/assignees/",setStaff);
    load("/service-catalog/",setServices,{...opts,params:{item_type:"SERVICE",active_only:true}});
    load("/business-partners/",setPartners);
  }
  return()=>{active=false;};
 },[businessId,base,supportMode]);
 useEffect(()=>{
  if(supportMode||!businessId||!search.trim())return;
  let active=true;const timer=setTimeout(()=>api.get("/business-customers/",{...opts,params:{search:search.trim()}}).then(r=>{if(active)setCustomers(asList(r.data));}).catch(()=>{}),220);
  return()=>{active=false;clearTimeout(timer);};
 },[search,businessId,supportMode]);
 const matched=useMemo(()=>customers.filter(c=>[c.name,c.phone,c.email].join(" ").toLowerCase().includes(search.toLowerCase())).slice(0,6),[customers,search]);
 const addresses=useMemo(()=>[...new Set(customers.map(c=>c.service_address).filter(Boolean))].filter(a=>a.toLowerCase().includes(addressQuery.toLowerCase())).slice(0,7),[customers,addressQuery]);
 const quickServices=useMemo(()=>[...services.filter(s=>s.is_active!==false&&s.is_featured),...services.filter(s=>s.is_active!==false&&!s.is_featured)].slice(0,6),[services]);
 const categories=useMemo(()=>[...new Set(services.map(s=>s.service_category||"General").filter(Boolean))].sort(),[services]);
 const catalogServices=useMemo(()=>services.filter(s=>(!category || (s.service_category||"General")===category) && String([s.name,s.service_category,s.description].join(" ")).toLowerCase().includes(catalogSearch.toLowerCase())),[services,category,catalogSearch]);
 const toLocalInput=(value)=>{const d=new Date(value);if(!Number.isFinite(d.getTime()))return "";const p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;};
 const getSlots=async({urgency=form.urgency,technician=form.assigned_member_id,duration=form.estimated_duration_minutes}={})=>{
   if(supportMode)return;
   setSlotsBusy(true);setSlotsMessage("");
   try{
     const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Chicago";
     const res=await api.get("/business/quick-intake/slots/",{...opts,params:{priority:urgency,duration,technician_id:mode==="tech"?technician||undefined:undefined,timezone:zone}});
     const next=res.data?.suggestions||[];
     setSlots(next);
     setSlotsMessage(next.length?"Suggested openings based on scheduled work. Travel routing may change the time.":"No open work-window suggestions found. Set a custom time or leave unscheduled.");
   }catch(e){setSlots([]);setSlotsMessage(e?.response?.data?.detail||"Availability suggestions unavailable; enter a time manually.");}
   finally{setSlotsBusy(false);}
 };
 useEffect(()=>{if(panel==="schedule"&&!form.scheduled_start&&!supportMode)getSlots();},[panel]);
 const pickCustomer=c=>{setForm(f=>({...f,customer_name:c.name||"",phone:c.phone||"",email:c.email||"",service_address:c.service_address||""}));setAddressQuery(c.service_address||"");setSearch("");setPanel(null);};
 const pickService=s=>{setPickedCatalog(s.id?s:null);setForm(f=>({...f,service_label:s.name||"",required_skills:Array.isArray(s.required_skills)?s.required_skills:[],estimated_duration_minutes:Number(s.estimated_duration_minutes||f.estimated_duration_minutes)}));setServiceQuery(s.name||"");setPanel(null);};
 const chooseAddress=a=>{set("service_address",a);setAddressQuery(a);setPanel(null);};
 const save=async(e)=>{
  e?.preventDefault?.();if(e?.currentTarget?.form&&!e.currentTarget.form.reportValidity())return;if(savingRef.current||createdRef.current||uncertain)return;setError("");setSuccess(null);
  if(!supportMode&&!businessId){setError("Select a business first.");return;}
  if(![form.customer_name,form.phone,form.email].some(x=>String(x||"").trim())){setError("Enter the caller's name, phone, or email.");return;}
  if(!form.service_label.trim()){setError("Select a service or enter a custom service.");setPanel("service");return;}
  if(attachments.some(f=>f.size>10*1024*1024)){setError("Each attachment must be 10 MB or smaller.");setPanel("attachments");return;}
  if(mode==="tech"&&!form.assigned_member_id){setError("Select a technician or leave the request in dispatch.");setPanel("assignment");return;}
  if(mode==="partner"&&!partnerId){setError("Select an active subcontractor before offering this ticket.");setPanel("assignment");return;}
  savingRef.current=true;setSaving(true);
  try{
   const body={...form,assigned_member_id:mode==="tech"&&form.assigned_member_id?Number(form.assigned_member_id):null,scheduled_start:form.scheduled_start?new Date(form.scheduled_start).toISOString():null,estimated_duration_minutes:Number(form.estimated_duration_minutes||60)};
   const r=await api.post(`${base}/quick-intake/`,body,opts);
   if(!r.data?.ticket_id){setUncertain(true);setError("Request result could not be verified. Check Jobs before creating another.");return;}
   createdRef.current=true;onCreated?.(r.data);
   let failedFiles=[];
   for(const file of attachments){
    try{
      const upload=new FormData();upload.append("ticket",String(r.data.ticket_id));upload.append("file",file);
      await api.post("/ticket-attachments/",upload,{...opts,headers:{...(opts.headers||{}),"Content-Type":"multipart/form-data"}});
    }catch{failedFiles.push(file.name);}
   }
   setUploadWarning(failedFiles.length?`Ticket created, but these files were not uploaded: ${failedFiles.join(", ")}. You can retry from the ticket's Attachments tab.`:"");
   if(mode==="partner"&&partnerId&&!supportMode){
     try{
       const offer=await api.post("/partner-work-tickets/",{
         relationship:Number(partnerId),source_ticket:Number(r.data.ticket_id),
         title:form.service_label,scope:form.description,
         scheduled_at:body.scheduled_start,
         share_customer_contact:false
       },opts);
       setSuccess({...r.data,partner_offer_id:offer.data.id,partner_status:offer.data.status});
     }catch(offerError){
       setSuccess({...r.data,partner_offer_error:errText(offerError)});
     }
   }else setSuccess(r.data);
   setPanel("success");
  }catch(e){const status=e?.response?.status;if(!status||status>=500){setUncertain(true);setError("The result could not be verified. Check Jobs before creating another request.");}else setError(errText(e));}finally{savingRef.current=false;setSaving(false);}
 };
 const modal=(title,children)=><WorkspaceDrawer label={title} variant="sheet" data-intake-picker="true" {...themeProps} onDismiss={closePanel}><section className="sw-intake-panel"><header><h2>{title}</h2><button type="button" onClick={closePanel} aria-label="Close panel"><X size={18}/></button></header><div className="sw-intake-picker-body">{children}</div></section></WorkspaceDrawer>;
 return <WorkspaceDrawer label="New business request" data-intake-drawer="true" data-flow-size="wide" {...themeProps} onDismiss={onBack}>
  <div className="sw-intake-root" {...themeProps}>
  <form onSubmit={e=>e.preventDefault()} className="sw-intake-form">
   <header className="sw-intake-header"><div><small>SYNCWORKS · BUSINESS INTAKE</small><h1>New request</h1><p>Customer → service → routing</p></div><button type="button" disabled={saving} onClick={onBack} aria-label="Close new request" className="sw-intake-close"><X size={20}/></button></header>
   {supportMode&&<p className="sw-intake-notice">Founder-assisted intake. No customer invitation is sent.</p>}
   {error&&<div role="alert" className="sw-intake-error">{error}</div>}
   <div className="sw-intake-fields">
    <section className="sw-intake-card"><h2><UserRound size={17}/> Customer</h2>
     <label>Find saved customer<input className={field} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, number or email" autoComplete="off"/></label>
     {search.trim()&&matched.length>0&&<div className="sw-intake-results">{matched.map(c=><button key={c.id} type="button" onClick={()=>pickCustomer(c)}>{c.name||c.phone||c.email} · {c.phone||c.email||""}<ChevronRight size={15}/></button>)}</div>}
     <div className="sw-intake-cols"><label>Customer<input className={field} value={form.customer_name} onChange={e=>set("customer_name",e.target.value)} placeholder="Caller name"/></label><label>Phone<input className={field} type="tel" value={form.phone} onChange={e=>set("phone",e.target.value)} placeholder="(555) 555-5555"/></label></div>
     <label>Email<input className={field} type="email" value={form.email} onChange={e=>set("email",e.target.value)} placeholder="Optional"/></label>
    </section>
    <section className="sw-intake-card"><h2><ClipboardList size={17}/> Service</h2>
     <div className="sw-intake-place"><PlaceSearchField compact label="Service address" value={form.service_address} onChange={value=>{set("service_address",value);setAddressQuery(value)}} onSelect={place=>chooseAddress(place.formatted_address||[place.address_line1,place.city,place.state,place.postal_code].filter(Boolean).join(", "))} placeholder="Street address or place name"/><button type="button" aria-label="Saved service addresses" onClick={()=>setPanel("address")} className="sw-intake-saved-address"><MapPin size={15}/> Saved addresses</button></div>
     <button type="button" onClick={()=>{setCategory("");setCatalogSearch("");setPanel("service")}} className="sw-intake-service"><span><small>Service requested</small><strong>{form.service_label||"Choose a service"}</strong>{rate&&<small>Catalog rate: {rate} · not an invoice</small>}</span><ChevronDown size={18}/></button>
     <div className="sw-intake-cols"><button type="button" onClick={()=>setPanel("notes")} className="sw-intake-mini"><FileText size={17}/><span>Notes{form.description?" · added":""}</span></button><button type="button" onClick={()=>setPanel("attachments")} className="sw-intake-mini"><Paperclip size={17}/><span>Attachments{attachments.length?(" · "+attachments.length):""}</span></button></div>
    </section>
    <section className="sw-intake-card"><h2><Clock3 size={17}/> Routing</h2>
     <div className="sw-intake-cols"><label>Priority<select aria-label="Priority" className={field} value={form.urgency} onChange={e=>{set("urgency",e.target.value);setSlots([]);set("scheduled_start","")}}>{[["EMERGENCY","Emergency · today"],["URGENT","Next day"],["STANDARD","Next available"],["FLEXIBLE","Flexible / anytime"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Estimated job time<select aria-label="Estimated job time" className={field} value={form.estimated_duration_minutes} onChange={e=>{set("estimated_duration_minutes",Number(e.target.value));setSlots([]);set("scheduled_start","")}}>{[...new Set([30,45,60,90,120,180,240,Number(form.estimated_duration_minutes)])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n} min</option>)}</select></label></div>
     <div className="sw-intake-route-actions"><button type="button" onClick={()=>setPanel("schedule")} className="sw-intake-mini"><CalendarDays size={17}/><span>{form.scheduled_start?new Date(form.scheduled_start).toLocaleString([],{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"Schedule · optional"}</span></button><button type="button" onClick={()=>setPanel("assignment")} className="sw-intake-mini"><Users size={17}/><span>{routeLabel}</span></button><button type="button" aria-label="Billing & payment options" onClick={()=>setPanel("billing")} className="sw-intake-mini sw-intake-billing"><Wallet size={17}/><span>Billing</span></button></div>
    </section>
   </div>
   <footer className="sw-intake-sticky-footer"><div className="sw-intake-route-summary"><strong>{form.service_label||"Select service"} · {routeLabel}</strong><small>{supportMode?"No customer invitation is sent.":"Saves customer to CRM; invitations may queue when eligible."} No funds collected here.</small></div>
     <div className="sw-intake-cols"><button type="button" onClick={onBack} disabled={saving}>Cancel</button><button type="button" onClick={save} data-flow-primary="true" disabled={!ready||saving||!!success||uncertain}>{saving?"Creating…":mode==="partner"?"Create & offer request":"Create request"}</button></div>
     {uncertain&&<button type="button" onClick={()=>nav("/tickets")}>Check Jobs before retrying</button>}
   </footer>
  </form>
  {panel==="billing"&&modal("Billing & payments",<><p>{rate?"Configured service rate: "+rate+".":"No catalog rate selected."} Pricing shown here is informational and is not a quote or invoice.</p><p>After the request is saved, open its ticket to add catalog items, review an estimate or invoice, and use the existing permitted payment options. No payment, fee or invoice is created by this intake form.</p><button type="button" className="sw-intake-primary-button" onClick={()=>setPanel(null)}>Back to request</button></>)}
  {panel==="address"&&modal("Find service address",<><PlaceSearchField label="Search full service address" value={addressQuery} onChange={value=>setAddressQuery(value)} onSelect={place=>{const address=place.formatted_address||[place.address_line1,place.city,place.state,place.postal_code].filter(Boolean).join(", ");chooseAddress(address);}} placeholder="Street address, city, state and ZIP"/>{addresses.map(a=><button key={a} onClick={()=>chooseAddress(a)} className="sw-intake-option w-full rounded-xl p-3 text-left text-sm">{a}</button>)}<button onClick={()=>chooseAddress(addressQuery)} className="w-full rounded-xl border border-cyan-400/40 p-3 text-left text-xs">Use typed address: {addressQuery||"Enter above"}</button><p className="text-xs text-slate-400">Select a verified result from Calendar address search, a previously saved customer address, or enter a full address manually (street, city, state and ZIP).</p></>)}
  {panel==="service"&&modal("Choose a service",<>
    <p className="text-xs text-slate-300">Choose a configured service, or search the full catalog.</p>
    <div className="grid grid-cols-2 gap-2">{quickServices.map(s=><button key={s.id} onClick={()=>pickService(s)} className="sw-intake-option rounded-xl p-3 text-left text-xs"><strong>{s.name}</strong><span className="mt-1 block text-slate-400">{s.service_category||"General"}{catalogRate(s)?" · "+catalogRate(s):""}</span></button>)}</div>
    {!quickServices.length&&<p className="text-xs text-slate-400">No Quick Services configured yet.</p>}
    <button onClick={()=>{setCategory("");setCatalogSearch("");setPanel("catalog")}} className="w-full rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-3 text-left text-sm font-semibold text-cyan-100">Browse full Catalog →</button>
    <button onClick={()=>pickService({name:"General Service Request",required_skills:[]})} className="w-full rounded-xl border border-white/15 p-3 text-left text-sm">General Service Request · add details later</button><button onClick={()=>setPanel("customService")} className="w-full rounded-xl border border-white/15 p-3 text-left text-sm">Other / custom service</button>
  </>)}
  {panel==="catalog"&&modal("Service Catalog",<>
    <input autoFocus className={field} value={catalogSearch} onChange={e=>setCatalogSearch(e.target.value)} placeholder="Search all services"/>
    <div className="flex flex-wrap gap-2"><button onClick={()=>setCategory("")} className="rounded-lg border border-cyan-400/30 px-3 py-1.5 text-xs">All</button>{categories.map(name=><button key={name} onClick={()=>setCategory(name)} className={`rounded-lg border px-3 py-1.5 text-xs ${category===name?"border-cyan-300 bg-cyan-500/20":"border-white/15"}`}>{name}</button>)}</div>
    {catalogServices.map(s=><button key={s.id} onClick={()=>pickService(s)} className="sw-intake-option w-full rounded-xl p-3 text-left"><strong className="block text-sm">{s.name}</strong><span className="text-[11px] text-slate-400">{s.service_category||"General"} · {s.estimated_duration_minutes||60} min{catalogRate(s)?" · "+catalogRate(s):""}</span></button>)}
    {!catalogServices.length&&<p className="text-xs text-slate-400">No matching services in this business catalog.</p>}
    <button onClick={()=>setPanel("customService")} className="w-full rounded-xl border border-cyan-400/25 p-3 text-sm">Other / General request</button>
    <button onClick={()=>{if(window.confirm("Open Business Catalog? Unsaved request details will be lost."))nav("/sbo/catalog")}} className="w-full rounded-xl border border-white/10 p-3 text-xs text-slate-300">Manage Catalog in Business Settings</button>
  </>)}
  {panel==="customService"&&modal("Other / General request",<><input className={field} autoFocus value={serviceQuery} onChange={e=>setServiceQuery(e.target.value)} placeholder="Describe the service, e.g. Door repair"/><button disabled={!serviceQuery.trim()} onClick={()=>pickService({name:serviceQuery.trim(),required_skills:[]})} className="w-full rounded-xl border border-cyan-400/40 bg-cyan-500/15 p-3 disabled:opacity-40">Use custom service</button></>)}
  {panel==="attachments"&&modal("Photos & Attachments",<>
    <label className="block rounded-xl border border-dashed border-cyan-400/40 p-4 text-sm">Add images or PDFs
      <input type="file" multiple accept="image/*,application/pdf" className="mt-2 block w-full text-xs" onChange={e=>{const files=Array.from(e.target.files||[]);setAttachments(prev=>[...prev,...files].slice(0,8));e.target.value="";}}/>
    </label><p className="text-xs text-slate-400">Up to 8 files, 10 MB each. Files upload after the ticket is saved.</p>
    {attachments.map((f,i)=><div key={i} className="flex items-center justify-between rounded-xl border border-white/15 p-2 text-xs"><span className="min-w-0 truncate">{f.name}</span><button onClick={()=>setAttachments(v=>v.filter((_,index)=>index!==i))} className="ml-2 text-rose-200">Remove</button></div>)}
    <button onClick={()=>setPanel(null)} className="w-full rounded-xl bg-cyan-500/20 p-3 text-sm">Done</button>
  </>)}
  {panel==="notes"&&modal("Problem & access details",<><label className="text-xs text-slate-300">Detailed job description<textarea autoFocus className={field} rows={7} value={form.description} onChange={e=>set("description",e.target.value)} placeholder="What is happening? What should the technician bring? Access instructions?"/></label><button onClick={()=>setPanel(null)} className="w-full rounded-xl bg-cyan-500/20 p-3 text-sm text-cyan-100">Save details</button></>)}
  {panel==="schedule"&&modal("Scheduling",<>
   <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3 text-xs">
    <p className="font-semibold text-cyan-100">Suggested schedule · {form.urgency.toLowerCase()} priority</p>
    <p className="mt-1 text-slate-300">Next hour for same-day work when available; urgent next-day, standard or flexible next opening. Selecting a technician checks their saved appointments and work hours.</p>
    <button type="button" onClick={()=>getSlots()} disabled={slotsBusy||supportMode} className="mt-2 rounded-lg border border-cyan-400/40 px-3 py-2 text-cyan-100 disabled:opacity-50">{slotsBusy?"Checking…":"Find next available slot"}</button>
    {slotsMessage&&<p role="status" className="mt-2 text-slate-300">{slotsMessage}</p>}
    {slots.length>0&&<div className="mt-2 flex flex-wrap gap-2">{slots.slice(0,4).map(slot=><button type="button" key={slot.start} onClick={()=>{set("scheduled_start",toLocalInput(slot.start));setScheduleAuto(true)}} className="rounded-lg border border-cyan-300/30 px-3 py-2 text-xs hover:bg-cyan-500/20">{new Date(slot.start).toLocaleString([],{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</button>)}</div>}
   </div>
   <label className="block text-xs text-slate-200">Expected start
     <input type="datetime-local" value={form.scheduled_start} onChange={e=>{set("scheduled_start",e.target.value);setScheduleAuto(false)}} className="sw-intake-datetime mt-2 w-full rounded-xl border border-cyan-300/30 bg-[#102540] p-3 text-base text-white [color-scheme:dark]" style={{colorScheme:"dark"}}/>
   </label>
   <label className="block text-xs">Estimated duration (minutes)<input type="number" min="15" max="1440" value={form.estimated_duration_minutes} onChange={e=>set("estimated_duration_minutes",e.target.value)} className={field}/></label>
   <p className="text-xs text-slate-400">Suggested times are not confirmed reservations. Dispatch can change the schedule later.</p>
   <button type="button" onClick={()=>{set("scheduled_start","");setScheduleAuto(false);setPanel(null)}}>Leave unscheduled</button><button type="button" onClick={()=>setPanel(null)} className="sw-intake-primary-button">Apply schedule</button>
  </>)}
  {panel==="assignment"&&modal("Assignment",<><label className="flex gap-2 rounded-xl border border-white/15 p-3 text-sm"><input type="radio" checked={mode==="queue"} onChange={()=>setMode("queue")}/>Leave in dispatch queue</label>{!supportMode&&<label className="flex gap-2 rounded-xl border border-white/15 p-3 text-sm"><input type="radio" checked={mode==="tech"} onChange={()=>setMode("tech")}/>Assign an internal technician</label>}{!supportMode&&<label className="flex gap-2 rounded-xl border border-white/15 p-3 text-sm"><input type="radio" checked={mode==="partner"} onChange={()=>setMode("partner")}/>Offer to subcontractor</label>}{mode==="partner"&&!supportMode&&<><select className={field} value={partnerId} onChange={e=>setPartnerId(e.target.value)}><option value="">Choose active subcontractor</option>{partners.filter(p=>p.status==="ACTIVE"&&String(p.hiring_business)===businessId).map(p=><option key={p.id} value={p.id}>{p.partner_business_card?.name||"Partner business"}</option>)}</select><p className="text-xs text-slate-300">The subcontractor receives an offered work record in their Partner Hub and may accept or decline. No customer contact information is shared by default.</p></>}{mode==="tech"&&!supportMode&&<select className={field} value={form.assigned_member_id} onChange={e=>{set("assigned_member_id",e.target.value);setSlots([]);set("scheduled_start","")}}><option value="">Choose a technician</option>{staff.filter(m=>["TECHNICIAN","TECH"].includes(String(m.role||"").toUpperCase())).map(m=><option key={m.user_id||m.id} value={m.user_id||m.id}>{m.user_name||m.name||m.user_email||"Employee"}</option>)}</select>}<p className="text-xs text-slate-400">Only active subcontractors from Partner Hub appear here. Manage invitations in Partner Hub; declined offers return to dispatch.</p><button onClick={()=>setPanel(null)} className="w-full rounded-xl bg-cyan-500/20 p-3">Apply assignment</button></>)}
  {panel==="success"&&success&&modal("Ticket created",<div role="status" className="space-y-3 text-sm"><CheckCircle2 className="text-emerald-300"/><strong>Ticket #{success.ticket_id} created</strong>{uploadWarning&&<p className="text-amber-200">{uploadWarning}</p>}<p className="text-slate-300">{success.customer_created?"Customer added to CRM":"Existing customer matched"}. {success.customer_connection_status==="connected"?"Already connected to a verified SyncWorks account.":success.customer_connection_status==="invitation_queued"?"Customer invitation queued to the supplied email (delivery not yet confirmed).":"Add an email address later to invite this customer to SyncWorks."}</p>{success.partner_offer_id&&<p className="text-cyan-200">Subcontractor offer #{success.partner_offer_id} created · {success.partner_status||"OFFERED"}. The partner can accept or decline in Partner Hub.</p>}{success.partner_offer_error&&<p className="text-amber-200">Ticket saved, but subcontractor offer failed: {success.partner_offer_error}. Assign it from Partner Hub.</p>}<div className="flex gap-2"><button onClick={()=>nav(`/tickets/${success.ticket_id}`)} className="flex-1 rounded-xl bg-cyan-500/20 p-3">Open ticket</button><button onClick={reset} className="flex-1 rounded-xl border border-white/20 p-3">Another call</button><button onClick={()=>nav("/sbo/dispatch")} className="flex-1 rounded-xl border border-white/20 p-3">Dispatch board</button></div></div>)}
 </div></WorkspaceDrawer>;
}
