import React,{useEffect,useState} from "react";
import api,{getToken} from "../../api/client";

export default function TaskPlanningEditor({task,onClose,onSaved}){
  const [token]=useState(()=>getToken());
  const meta=task.raw?.metadata||{};
  const [areas,setAreas]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [plan,setPlan]=useState({area:meta.planning_area||"",minutes:meta.planning_minutes||"",deadline:meta.planning_deadline||"",priority:meta.task_priority||"NORMAL",mode:meta.planning_mode||"focus",flexible:meta.planning_flexible===true,dependencies_complete:meta.planning_dependencies_complete===true});
  const change=(k,v)=>setPlan(p=>({...p,[k]:v}));
  useEffect(()=>{
    let active=true;
    api.get("/sync-ai/assistant/scheduling-preferences/").then(r=>{
      if(!active||token!==getToken())return;
      if(!r.data?.configured){setError("Save Sydney scheduling preferences first.");return;}
      setAreas(Object.keys(r.data.preferences.weights));
    }).catch(()=>{if(active)setError("Scheduling preferences unavailable.");});
    const check=()=>{if(token!==getToken()){setAreas(null);onClose();}};
    window.addEventListener("storage",check);window.addEventListener("focus",check);
    const timer=setInterval(check,500);
    return()=>{active=false;clearInterval(timer);window.removeEventListener("storage",check);window.removeEventListener("focus",check);};
  },[]);
  async function save(e){
    e.preventDefault();
    if(busy||!token||token!==getToken()||!areas?.includes(plan.area))return;
    const minutes=Number(plan.minutes);
    if(!Number.isInteger(minutes)||minutes<1||minutes>1440||!/(Z|[+-]\d{2}:\d{2})$/.test(plan.deadline)||!Number.isFinite(Date.parse(plan.deadline))){setError("Enter a duration and a deadline including timezone (ISO format).");return;}
    setBusy(true);setError("");
    try{
      const r=await api.put("/sync-ai/assistant/tasks/"+task.remoteId+"/planning/",{plan:{...plan,minutes},updated_at:task.raw.updated_at});
      if(token===getToken())onSaved(r.data);
    }catch(e){if(token===getToken())setError(e?.response?.status===409?"Task changed or scheduling preferences are missing. Reload and retry.":"Planning details could not be saved.");}
    finally{setBusy(false);}
  }
  const field="rounded-lg border border-current/25 bg-transparent p-2 text-inherit";
  return <form onSubmit={save} className="w-full space-y-3 rounded-xl border border-white/15 p-3 text-sm">
    <h3 className="font-semibold">Sydney planning details</h3><p>These details support a read-only preview. Saving does not move the task or authorize paid AI.</p>
    <fieldset disabled={busy||!areas} className="grid gap-2">
      <label className="grid gap-1">Responsibility<select required className={field} value={plan.area} onChange={e=>change("area",e.target.value)}><option value="">Choose category</option>{areas?.map(a=><option key={a}>{a}</option>)}</select></label>
      <label className="grid gap-1">Duration (minutes)<input required type="number" min="1" max="1440" className={field} value={plan.minutes} onChange={e=>change("minutes",e.target.value)}/></label>
      <label className="grid gap-1">Deadline with timezone<input required className={field} placeholder="2026-12-10T17:00:00-06:00" value={plan.deadline} onChange={e=>change("deadline",e.target.value)}/></label>
      <label className="grid gap-1">Priority<select className={field} value={plan.priority} onChange={e=>change("priority",e.target.value)}>{["LOW","NORMAL","HIGH","URGENT"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="grid gap-1">Work type<select className={field} value={plan.mode} onChange={e=>change("mode",e.target.value)}>{["focus","intermittent","mixed"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label><input type="checkbox" checked={plan.flexible} onChange={e=>change("flexible",e.target.checked)}/> Eligible for flexible scheduling proposals</label>
      <label><input type="checkbox" checked={plan.dependencies_complete} onChange={e=>change("dependencies_complete",e.target.checked)}/> I confirm prerequisites are complete</label>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    <div className="flex gap-2"><button type="submit" disabled={busy||!areas} className={field}>{busy?"Saving…":"Save planning details"}</button><button type="button" disabled={busy} className={field} onClick={onClose}>Cancel</button></div>
  </form>;
}
