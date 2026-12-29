import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,Plus,Play,CalendarDays,Search} from "lucide-react";
import "./workoutStudioPhone.css";

function countSets(workout){return (Array.isArray(workout?.exercises)?workout.exercises:[]).reduce((n,e)=>{const sets=Number(String(e?.sets??"").replace(/[^\d.-]/g,""));return n+(Number.isFinite(sets)?Math.max(0,sets):0)},0)}
const titleOf=(row,kind)=>kind==="upcoming"?(row.workout_name||row.name||"Scheduled workout"):(row.name||"Untitled workout");
const exercisesOf=row=>Array.isArray(row?.exercises)?row.exercises:[];
function PlanFields({value,onChange}){
 return <div className="sw-workout-phone-schedule-fields">
  <label>Date<input type="date" aria-label="Workout date" value={value.ymd} onChange={event=>onChange({ymd:event.target.value})}/></label>
  <label>Time<input type="time" aria-label="Workout time" value={value.time} onChange={event=>onChange({time:event.target.value})}/></label>
  <label className="sw-workout-phone-plan-control">Training control<select aria-label="Training control" value={value.plan_control} onChange={event=>onChange({plan_control:event.target.value})}><option value="locked">Locked</option><option value="coach_assist">Coach assist</option><option value="adaptive">Adaptive</option></select></label>
 </div>;
}
function Detail({row,kind,today,onBack,onStart,onToday,onDuplicate,onEdit,onRemove,onSchedule,onScheduleTomorrow,onReschedule,draft,onChange,formatDate,controlLabel}){
 const [schedule,setSchedule]=useState(false),[confirmRemove,setConfirmRemove]=useState(false);
 const isUpcoming=kind==="upcoming";
 const exercises=exercisesOf(row);
 const removeLabel=isUpcoming?"Remove scheduled session":"Delete workout";
 return <div className="sw-workout-phone-detail" aria-label="Selected workout details">
  <button className="sw-workout-phone-back" type="button" onClick={onBack}><ChevronLeft size={18}/>Back to {isUpcoming?"upcoming":"saved workouts"}</button>
  <section className="sw-workout-phone-detail-card">
   <span className="sw-workout-phone-tag">{isUpcoming?"Scheduled":today?"Today":row.status||"Saved"}</span>
   <h3>{titleOf(row,kind)}</h3>
   <p>{isUpcoming?[formatDate(row.ymd),row.time||"Anytime",controlLabel(row.plan_control)].join(" · "):[row.focus||"Workout",exercises.length+" exercises",countSets(row)+" sets",(row.duration||"30")+" min"].join(" · ")}</p>
   <button type="button" className="sw-workout-phone-primary sw-workout-phone-full" onClick={()=>onStart(row)}><Play size={17}/>Start Workout Now</button>
  </section>
  <section className="sw-workout-phone-detail-card">
   <h4>{isUpcoming?"Manage scheduled session":"Quick actions"}</h4>
   <div className="sw-workout-phone-action-grid">
    {!isUpcoming&&<button type="button" onClick={()=>onToday(row)}>Add Today</button>}
    <button type="button" aria-expanded={schedule} onClick={()=>{setSchedule(v=>!v);setConfirmRemove(false)}}>{isUpcoming?"Reschedule":"Schedule"}</button>
    {!isUpcoming&&<><button type="button" onClick={()=>onDuplicate(row)}>Duplicate</button><button type="button" onClick={()=>onEdit(row.id)}>Edit in Studio</button></>}
    <button type="button" className="sw-workout-phone-danger" aria-expanded={confirmRemove} onClick={()=>{setConfirmRemove(true);setSchedule(false)}}>{removeLabel}</button>
   </div>
   {confirmRemove&&<div className="sw-workout-phone-inset" role="group" aria-label="Confirm removal"><p>{isUpcoming?"Remove only this scheduled session?":"Delete this saved workout template?"}</p><div className="sw-workout-phone-action-grid"><button type="button" onClick={()=>setConfirmRemove(false)}>Cancel</button><button type="button" className="sw-workout-phone-danger" onClick={()=>{onRemove(row.id);onBack();}}>{isUpcoming?"Confirm remove":"Confirm delete"}</button></div></div>}
   {schedule&&<div className="sw-workout-phone-inset" aria-label={isUpcoming?"Reschedule session":"Schedule workout"}>
    <PlanFields value={draft} onChange={onChange}/>
    <div className="sw-workout-phone-action-grid">
     {isUpcoming?<button type="button" className="sw-workout-phone-primary" disabled={!draft.ymd||!draft.time} onClick={()=>{onReschedule(row);setSchedule(false)}}>Save Changes</button>:<>
      <button type="button" disabled={!draft.time} onClick={()=>{onScheduleTomorrow(row);setSchedule(false)}}>Schedule Tomorrow</button>
      <button type="button" className="sw-workout-phone-primary" disabled={!draft.ymd||!draft.time} onClick={()=>{onSchedule(row);setSchedule(false)}}>Schedule Selected</button></>}
     <button type="button" onClick={()=>setSchedule(false)}>Cancel</button>
    </div>
   </div>}
  </section>
  {exercises.length>0&&<section className="sw-workout-phone-detail-card"><h4>Exercises</h4><ul className="sw-workout-phone-exercises">{exercises.map((exercise,index)=><li key={exercise.id||index}><span>{exercise.name||"Exercise"}</span><small>{[exercise.sets?exercise.sets+" sets":"",exercise.reps?exercise.reps+" reps":""].filter(Boolean).join(" · ")}</small></li>)}</ul></section>}
 </div>;
}
export default function WorkoutStudioPhone({workouts=[],upcomingSessions=[],todayWorkoutId,onBuild,onOpenStudio,onEdit,onStartWorkout,onStartScheduledWorkout,onToday,onDuplicate,onDelete,onRemoveScheduled,onSchedule,onScheduleTomorrow,onReschedule,getScheduleDraft,updateScheduleDraft,getSessionEdit,updateSessionEdit,formatDate,controlLabel}){
 const [tab,setTab]=useState("saved"),[selected,setSelected]=useState(null);
 const [query,setQuery]=useState(""),[page,setPage]=useState(0),[capacity,setCapacity]=useState(1),[fallback,setFallback]=useState(false);
 const contentRef=useRef(null),capacityRef=useRef(1);
 const rows=tab==="saved"?(Array.isArray(workouts)?workouts:[]):upcomingSessions;
 const picked=selected!==null?rows.find(row=>String(row.id)===selected):null;
 const needle=query.trim().toLocaleLowerCase();
 const filtered=needle?rows.filter(row=>[titleOf(row,tab),row.focus,row.status,row.ymd,row.time,...exercisesOf(row).map(exercise=>exercise.name)].filter(Boolean).join(" ").toLocaleLowerCase().includes(needle)):rows;
 const pageCount=Math.max(1,Math.ceil(filtered.length/capacity)),safePage=Math.min(page,pageCount-1);
 const first=safePage*capacity,last=Math.min(first+capacity,filtered.length),visibleRows=filtered.slice(first,last);
 useEffect(()=>{if(selected!==null&&!picked)setSelected(null)},[selected,picked]);
 useEffect(()=>{setPage(current=>Math.min(current,pageCount-1));},[pageCount]);
 useLayoutEffect(()=>{
  if(picked)return;
  const el=contentRef.current;if(!el)return;
  const measure=()=>{
   const style=getComputedStyle(el),rowHeight=parseFloat(style.getPropertyValue("--workout-phone-row-height"))||72,gap=parseFloat(style.getPropertyValue("--workout-phone-row-gap"))||8;
   const available=el.clientHeight-(parseFloat(style.paddingTop)||0)-(parseFloat(style.paddingBottom)||0);
   const limit=Math.floor((Math.max(0,available)+gap)/(rowHeight+gap));
   const viewport=window.visualViewport;
   const accessibleFallback=limit<1||(viewport?.scale??1)>1.2||(viewport&&innerHeight-viewport.height>120)||parseFloat(getComputedStyle(document.documentElement).fontSize)>22;
   const nextCapacity=accessibleFallback?1:Math.max(1,limit);
   if(capacityRef.current!==nextCapacity){
    const previous=capacityRef.current;capacityRef.current=nextCapacity;
    setPage(current=>Math.floor(current*previous/nextCapacity));setCapacity(nextCapacity);
   }
   setFallback(accessibleFallback);
  };
  measure();const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;observer?.observe(el);window.addEventListener("resize",measure);window.visualViewport?.addEventListener("resize",measure);
  return()=>{observer?.disconnect();window.removeEventListener("resize",measure);window.visualViewport?.removeEventListener("resize",measure)};
 },[!!picked]);
 const switchTab=value=>{setSelected(null);setQuery("");setPage(0);setTab(value);};
 const changeQuery=value=>{setQuery(value);setPage(0);};
 return <div className="sw-workout-phone-library" data-workout-studio-phone="true">
  <div className="sw-workout-phone-toolbar">
   <div className="sw-workout-phone-tabs" role="group" aria-label="Workout library views">
    <button type="button" aria-pressed={tab==="saved"} onClick={()=>switchTab("saved")}>Saved <span>{workouts.length}</span></button>
    <button type="button" aria-pressed={tab==="upcoming"} onClick={()=>switchTab("upcoming")}>Upcoming <span>{upcomingSessions.length}</span></button>
   </div>
   <button type="button" className="sw-workout-phone-build" onClick={onBuild}><Plus size={18}/>Build New</button>
  </div>
  {!picked&&<div className="sw-workout-phone-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label={tab==="saved"?"Search saved workouts":"Search upcoming workouts"} placeholder={tab==="saved"?"Search workouts":"Search upcoming"} value={query} onChange={event=>changeQuery(event.target.value)}/>{query&&<button type="button" onClick={()=>changeQuery("")} aria-label="Clear workout search">Clear</button>}</div>}
  <main ref={contentRef} className="sw-workout-phone-content" data-workout-list-view={picked?"detail":"list"} data-workout-list-fallback={!picked&&fallback?"true":"false"} aria-label={picked?"Workout detail content":"Workout list"}>
   {picked?<Detail key={tab+":"+picked.id} row={picked} kind={tab} today={todayWorkoutId===picked.id} onBack={()=>setSelected(null)} onStart={tab==="saved"?onStartWorkout:onStartScheduledWorkout} onToday={onToday} onDuplicate={onDuplicate} onEdit={onEdit} onRemove={tab==="saved"?onDelete:onRemoveScheduled} onSchedule={onSchedule} onScheduleTomorrow={onScheduleTomorrow} onReschedule={onReschedule} draft={tab==="saved"?getScheduleDraft(picked.id):getSessionEdit(picked)} onChange={patch=>tab==="saved"?updateScheduleDraft(picked.id,patch):updateSessionEdit(picked,patch)} formatDate={formatDate} controlLabel={controlLabel}/>:filtered.length?<ul className="sw-workout-phone-list" data-page-capacity={capacity} data-filtered-count={filtered.length}>{visibleRows.map(row=><li key={String(row.id)} className="sw-workout-phone-row"><button type="button" className="sw-workout-phone-row-main" aria-label={"View "+titleOf(row,tab)} onClick={()=>setSelected(String(row.id))}><div className="sw-workout-phone-row-copy"><strong>{titleOf(row,tab)}</strong><small>{tab==="saved"?[exercisesOf(row).length+" exercises",countSets(row)+" sets",(row.duration||"30")+" min"].join(" · "):[formatDate(row.ymd),row.time||"Anytime",exercisesOf(row).length+" exercises"].join(" · ")}</small>{tab==="saved"&&todayWorkoutId===row.id&&<span className="sw-workout-phone-row-today">Today</span>}</div><ChevronRight size={16} aria-hidden="true"/></button><button type="button" className="sw-workout-phone-primary sw-workout-phone-row-start" aria-label={"Start "+titleOf(row,tab)} onClick={()=>tab==="saved"?onStartWorkout(row):onStartScheduledWorkout(row)}><Play size={14}/>Start</button></li>)}</ul>:<div className="sw-workout-phone-empty"><CalendarDays size={26}/><strong>{needle?"No matching workouts":tab==="saved"?"No saved workouts yet":"No upcoming workouts scheduled"}</strong><p>{needle?"Try another search.":tab==="saved"?"Build a workout or open the studio for training templates.":"Open a saved workout and choose Schedule."}</p>{needle?<button type="button" onClick={()=>changeQuery("")}>Clear search</button>:tab==="upcoming"&&<button type="button" onClick={()=>switchTab("saved")}>View saved workouts</button>}</div>}
  </main>
  {!picked&&<nav className="sw-workout-phone-pagination" aria-label="Workout pages"><button type="button" aria-label="Previous workout page" disabled={safePage===0} onClick={()=>setPage(current=>Math.max(0,Math.min(current,pageCount-1)-1))}><ChevronLeft size={16}/>Prev</button><span aria-live="polite" aria-label="Workout page range" data-page-index={safePage} data-page-count={pageCount}>{filtered.length?first+1+"–"+last+" of "+filtered.length:"0 workouts"}</span><button type="button" aria-label="Next workout page" disabled={safePage>=pageCount-1} onClick={()=>setPage(current=>Math.min(pageCount-1,current+1))}>Next<ChevronRight size={16}/></button></nav>}
  <footer className="sw-workout-phone-footer"><button type="button" onClick={onOpenStudio}>Workout Studio & templates <ChevronRight size={17}/></button></footer>
 </div>;
}
