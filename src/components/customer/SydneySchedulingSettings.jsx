import React, { useEffect, useRef, useState } from "react";
import api, { getToken } from "../../api/client";

const DAYS = [["mon","Monday"],["tue","Tuesday"],["wed","Wednesday"],["thu","Thursday"],["fri","Friday"],["sat","Saturday"],["sun","Sunday"]];
const MODES = [["focus","Deep focus"],["intermittent","Intermittent"],["mixed","Mixed activity"],["protected","Protected"]];
const endpoint = "/sync-ai/assistant/scheduling-preferences/";
const field = "min-w-0 rounded-lg border border-current/25 bg-transparent px-2 py-2 text-inherit";
const button = "rounded-lg border border-current/25 px-3 py-2 disabled:opacity-50";
const timeText = n => n === 1440 ? "24:00" : String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const parseTime = s => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? Number(s.slice(0,2))*60+Number(s.slice(3)) : s==="24:00"?1440:NaN;

function fromPreferences(p) {
  if (!p || !p.weights || !p.availability || !DAYS.every(([d])=>Array.isArray(p.availability[d]))) throw new Error("Invalid preference response");
  return {...p, categories:Object.entries(p.weights).map(([name,weight])=>({name,weight})),
    availability:Object.fromEntries(DAYS.map(([d])=>[d,p.availability[d].map(w=>({start:timeText(w.start),end:timeText(w.end),mode:w.mode}))]))};
}

function payload(draft) {
  const names=draft.categories.map(x=>x.name.trim());
  const weights=draft.categories.map(x=>x.weight===""?NaN:Number(x.weight));
  if (!names.length || names.some(n=>!n || n.length>64) || new Set(names).size!==names.length ||
      weights.some(w=>!Number.isInteger(w)||w<0||w>100) || weights.reduce((a,b)=>a+b,0)!==100) throw new Error("Use distinct categories and whole percentages totaling 100.");
  const availability=Object.fromEntries(DAYS.map(([d])=>{
    const windows=draft.availability[d].map(w=>({start:parseTime(w.start),end:parseTime(w.end),mode:w.mode})).sort((a,b)=>a.start-b.start);
    if(windows.some((w,i)=>!Number.isInteger(w.start)||!Number.isInteger(w.end)||w.start>=w.end||(i>0&&windows[i-1].end>w.start))) throw new Error("Check time ranges and overlaps for "+d+". Use HH:MM, with 24:00 for midnight at the end of a day.");
    return [d,windows];
  }));
  return {timezone:draft.timezone,weights:Object.fromEntries(names.map((n,i)=>[n,weights[i]])),availability,horizon:draft.horizon,auto_adjust_requested:draft.auto_adjust_requested};
}

export default function SydneySchedulingSettings() {
  const [draft,setDraft]=useState(null),[day,setDay]=useState("mon"),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[serverRevision,setServerRevision]=useState(null),[loadedToken,setLoadedToken]=useState("");
  const [guided,setGuided]=useState(false),[step,setStep]=useState(0),[selectedAreas,setSelectedAreas]=useState([]),[guideHorizon,setGuideHorizon]=useState("weekly");
  const [preview,setPreview]=useState(null),[previewBusy,setPreviewBusy]=useState(false),[previewError,setPreviewError]=useState("");
  const previewGeneration=useRef(0);
  const invalidatePreview=()=>{previewGeneration.current++;setPreview(null);setPreviewBusy(false);setPreviewError("");};
  const lifecycle=useRef(0);
  const saveLock=useRef(false);
  useEffect(()=>{
    let active=true;
    const generation=++lifecycle.current;
    const controller=new AbortController();
    saveLock.current=false;
    setSaving(false);
    const token=getToken();
    setLoadedToken("");setServerRevision(null);
    setLoading(true);setError("");setDraft(null);invalidatePreview();
    api.get(endpoint,{signal:controller.signal}).then(r=>{if(active&&generation===lifecycle.current&&token===getToken()){if(!Number.isInteger(r.data.revision)||r.data.revision<0)throw new Error("Missing revision");setDraft(fromPreferences(r.data.preferences));setServerRevision(r.data.revision);setLoadedToken(token);}}).catch(()=>{if(active)setError("Scheduling preferences are unavailable. Check the sandbox backend connection and retry.");}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;lifecycle.current++;previewGeneration.current++;controller.abort();};
  },[revision]);
  useEffect(()=>{
    if(!loadedToken)return;
    const verifySession=()=>{
      if(loadedToken!==getToken()){
        lifecycle.current++;
        invalidatePreview();
        saveLock.current=false;
        setDraft(null);setLoadedToken("");setServerRevision(null);setSaving(false);setGuided(false);setSelectedAreas([]);
        setError("Session changed. Reload preferences before continuing.");
      }
    };
    window.addEventListener("storage",verifySession);
    window.addEventListener("focus",verifySession);
    document.addEventListener("visibilitychange",verifySession);
    const timer=window.setInterval(verifySession,500);
    return ()=>{window.removeEventListener("storage",verifySession);window.removeEventListener("focus",verifySession);document.removeEventListener("visibilitychange",verifySession);window.clearInterval(timer);};
  },[loadedToken]);
  const change=(key,value)=>{invalidatePreview();setNotice("");setDraft(p=>({...p,[key]:value}));};
  const category=(i,key,value)=>change("categories",draft.categories.map((c,j)=>i===j?{...c,[key]:value}:c));
  const windows=rows=>change("availability",{...draft.availability,[day]:rows});
  async function save(e){
    e.preventDefault();if(guided||saving||saveLock.current||!draft)return;
    if(!loadedToken||loadedToken!==getToken()||serverRevision===null){setDraft(null);setError("Session changed. Reload preferences before saving.");return;}
    setError("");setNotice("");
    let body;try{body=payload(draft);}catch(err){setError(err.message);return;}
    const generation=lifecycle.current;
    invalidatePreview();saveLock.current=true;setSaving(true);
    try{const r=await api.put(endpoint,{preferences:body,revision:serverRevision});if(generation!==lifecycle.current)return;if(loadedToken!==getToken()){setDraft(null);setError("Session changed. Reload preferences.");return;}setDraft(fromPreferences(r.data.preferences));setServerRevision(r.data.revision);setNotice("Preferences saved. Automatic scheduling is not active in this build.");}
    catch(err){if(generation!==lifecycle.current)return;if(loadedToken!==getToken()){setDraft(null);setError("Session changed. Reload preferences.");}else if(err?.response?.status===409){setError("Preferences changed elsewhere. Reload before saving; unsaved edits will be discarded.");}else setError("Unable to save scheduling preferences. Your edits are retained; retry when connected.");}
    finally{if(generation===lifecycle.current){saveLock.current=false;setSaving(false);}}
  }
  if(loading)return <p role="status">Loading scheduling preferences…</p>;
  if(!draft)return <div className="space-y-3"><p role="alert">{error}</p><button className={button} onClick={()=>setRevision(v=>v+1)}>Retry</button></div>;
  const total=draft.categories.reduce((n,c)=>n+(Number(c.weight)||0),0);
  async function loadPreview(){
    if(previewBusy||saving||guided||!loadedToken||loadedToken!==getToken())return;
    const generation=++previewGeneration.current;
    setPreview(null);setPreviewError("");setPreviewBusy(true);
    try{
      const r=await api.get("/sync-ai/assistant/calendar-preview/");
      if(generation!==previewGeneration.current||loadedToken!==getToken())return;
      if(!r.data||!Array.isArray(r.data.proposed)||!Array.isArray(r.data.skipped))throw new Error("Invalid preview");
      setPreview(r.data);
    }catch(e){
      if(generation===previewGeneration.current&&loadedToken===getToken())setPreviewError(e?.response?.status===409?"Save your scheduling preferences first, or review invalid inputs.":"Preview unavailable. Please retry when the sandbox backend is connected.");
    }finally{if(generation===previewGeneration.current)setPreviewBusy(false);}
  }
  const previewReasons={planning_metadata_required:"Add explicit task planning details",area_not_allocated:"No time allocation for this category",no_slot_before_deadline:"No eligible window before deadline",not_authorized_or_dependencies_pending:"Flexibility or dependencies not confirmed",invalid_duration:"Invalid duration"};
  const previewStatuses={unsupported_horizon:"Weekly preview is currently supported. Daily and monthly planning are not yet available.",record_limit:"Too many calendar records for this preview.",recurrence_requires_review:"Recurring commitments need review before a safe preview can be generated.",commitment_duration_requires_review:"A commitment has an unknown or invalid duration."};
  const formatTime=value=>{try{return new Intl.DateTimeFormat(undefined,{timeZone:preview?.timezone||draft.timezone,weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(value));}catch{return "Time unavailable";}};
  const areas=["Work","Business","Family","Health and fitness","Personal development","Finances","Community and social","Rest"];
  function beginGuide(){
    setSelectedAreas(Array.from(new Set(draft.categories.map(c=>c.name.trim()).filter(Boolean))));setGuideHorizon(draft.horizon);setStep(0);setGuided(true);
  }
  function applyGuide(){
    if(!selectedAreas.length||selectedAreas.length>20)return;
    const n=selectedAreas.length;
    invalidatePreview();setDraft(p=>({...p,horizon:guideHorizon,categories:selectedAreas.map((name,i)=>({name,weight:Math.floor(100/n)+(i<100%n?1:0)}))}));
    setGuided(false);setSelectedAreas([]);setNotice("Starting allocation prepared. Review your percentages and daily windows, then save.");
  }
  return <form onSubmit={save} className="space-y-5">
    <section className="space-y-3 rounded-xl border border-current/20 p-3">
      <h3 className="font-semibold">Set up your routine with Sydney</h3>
      {!guided?<><p className="text-sm opacity-80">Answer a few structured questions or edit the settings directly. No AI usage is required.</p><button type="button" className={button} disabled={saving} onClick={beginGuide}>Start guided setup</button></>:<>
      <p className="text-xs opacity-80">Step {step+1} of 3 · Review and apply before saving</p>
      {step===0&&<><p className="font-medium">Which responsibilities should we balance?</p>{Array.from(new Set([...areas,...selectedAreas])).map(name=><label className="flex items-center gap-2 text-sm" key={name}><input type="checkbox" checked={selectedAreas.includes(name)} onChange={e=>setSelectedAreas(old=>e.target.checked?[...old,name]:old.filter(n=>n!==name))}/>{name}</label>)}</>}
      {step===1&&<><p className="font-medium">How often should Sydney balance your responsibilities?</p><select aria-label="Balancing period" className={field} value={guideHorizon} onChange={e=>setGuideHorizon(e.target.value)}>{["daily","weekly","monthly"].map(v=><option key={v}>{v}</option>)}</select><p className="text-xs opacity-80">Weekly is a useful starting point. Automatic execution is not active.</p></>}
      {step===2&&<><p className="font-medium">When are you available?</p><p className="text-sm">After applying the starting allocation, use the seven-day editor below to mark deep focus, intermittent work, mixed activity and protected time. Saturday and Sunday remain independent. Your existing time blocks will be preserved.</p><p className="text-xs opacity-80">No availability is assumed. Review your routine before saving.</p></>}
      <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={()=>{setGuided(false);setSelectedAreas([]);}}>Exit setup</button>{step>0&&<button type="button" className={button} onClick={()=>setStep(v=>v-1)}>Back</button>}{step<2?<button type="button" className={button} disabled={!selectedAreas.length||selectedAreas.length>20} onClick={()=>setStep(v=>v+1)}>Next</button>:<button type="button" className={button} onClick={applyGuide}>Prepare allocation</button>}</div>
      </>}
    </section>
    <p className="text-sm opacity-80">Configure your own routine and allocation. Saving preferences does not activate premium automation, move appointments or charge you.</p>
    <fieldset disabled={saving} className="space-y-4">
      <label className="grid gap-1 text-sm">Timezone<input required maxLength={64} className={field} value={draft.timezone} onChange={e=>change("timezone",e.target.value)}/></label>
      <label className="grid gap-1 text-sm">Balance across<select className={field} value={draft.horizon} onChange={e=>change("horizon",e.target.value)}>{["daily","weekly","monthly"].map(v=><option key={v} value={v}>{v}</option>)}</select></label>
      <section className="space-y-2"><h3 className="font-semibold">Responsibility allocation</h3>
        {draft.categories.map((c,i)=><div className="grid grid-cols-[minmax(0,1fr)_72px_auto] gap-2" key={i}><input aria-label={"Category "+(i+1)} className={field} maxLength={64} value={c.name} onChange={e=>category(i,"name",e.target.value)}/><input aria-label={"Percent for category "+(i+1)} className={field} type="number" min={0} max={100} step={1} value={c.weight} onChange={e=>category(i,"weight",e.target.value)}/><button type="button" className={button} disabled={draft.categories.length===1} onClick={()=>change("categories",draft.categories.filter((_,j)=>i!==j))}>Remove</button></div>)}
        <p role="status">Total: {total}% / 100%</p>
        <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={draft.categories.length>=20} onClick={()=>change("categories",[...draft.categories,{name:"",weight:0}])}>Add category</button><button type="button" className={button} onClick={()=>{const n=draft.categories.length;change("categories",draft.categories.map((c,i)=>({...c,weight:Math.floor(100/n)+(i<100%n?1:0)})));}}>Balance equally</button></div>
      </section>
      <section className="space-y-2"><h3 className="font-semibold">Weekly availability</h3>
        <div className="flex flex-wrap gap-2">{DAYS.map(([d,label])=><button key={d} type="button" aria-pressed={day===d} className={button+(day===d?" font-bold ring-1 ring-current":"")} onClick={()=>setDay(d)}>{label}</button>)}</div>
        <p className="text-xs opacity-80">Use 24-hour HH:MM. Split overnight blocks at midnight. Protected blocks cannot be used for flexible work.</p>
        {draft.availability[day].map((w,i)=><div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-current/20 p-2">
          {["start","end"].map(k=><label key={k} className="grid gap-1 text-xs">{k}<input className={field} maxLength={5} value={w[k]} onChange={e=>windows(draft.availability[day].map((v,j)=>j===i?{...v,[k]:e.target.value}:v))}/></label>)}
          <select aria-label="Availability type" className={field} value={w.mode} onChange={e=>windows(draft.availability[day].map((v,j)=>j===i?{...v,mode:e.target.value}:v))}>{MODES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
          <button className={button} type="button" onClick={()=>windows(draft.availability[day].filter((_,j)=>j!==i))}>Remove block</button>
        </div>)}
        <button type="button" className={button} disabled={draft.availability[day].length>=48} onClick={()=>windows([...draft.availability[day],{start:"09:00",end:"10:00",mode:"focus"}])}>Add time block</button>
      </section>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={draft.auto_adjust_requested} onChange={e=>change("auto_adjust_requested",e.target.checked)}/>Request automatic flexible-task adjustments when supported and authorized</label>
      <p className="text-xs opacity-80">Automation inactive in this sandbox build.</p>
    </fieldset>
    {error&&<div><p role="alert">{error}</p><button type="button" className={button} onClick={()=>setRevision(v=>v+1)}>Reload saved preferences</button></div>}{notice&&<p role="status">{notice}</p>}
    <button type="submit" className={button+" font-semibold"} disabled={guided||saving||total!==100}>{saving?"Saving…":"Save scheduling preferences"}</button>
    <section className="space-y-3 border-t border-current/20 pt-3">
      <h3 className="font-semibold">Sydney calendar preview</h3>
      <p className="text-sm opacity-80">Uses your saved preferences and calendar, not unsaved edits. Remaining-week deep-focus proposals only; existing weekly allocation totals are not yet included. No appointments or tasks are changed.</p>
      <button type="button" className={button} disabled={guided||saving||previewBusy} onClick={loadPreview}>{previewBusy?"Generating preview…":"Preview saved schedule"}</button>
      {previewError&&<p role="alert">{previewError}</p>}
      {preview&&<div className="space-y-2" role="status">
        {preview.status!=="preview"?<p>{previewStatuses[preview.status]||"Preview requires review."}</p>:<>
          <p className="font-medium">{preview.proposed.length} proposed · {preview.skipped.length} not placed</p>
          {!preview.proposed.length&&<p>No eligible tasks could be placed in the remaining focus windows.</p>}
          {preview.proposed.map(item=><div key={item.id} className="rounded-lg border border-current/20 p-2"><p className="font-medium break-words">{item.title}</p><p className="text-xs">{formatTime(item.start)} – {formatTime(item.end)}</p></div>)}
          {preview.window_warnings?.length>0&&<p>Some availability windows cross timezone transitions and were excluded.</p>}
        </>}
        {preview.skipped.map(item=><div key={item.id} className="text-sm"><strong className="break-words">{item.title}</strong><p className="opacity-80">{previewReasons[item.reason]||"Requires review"}</p></div>)}
      </div>}
    </section>
  </form>;
}
