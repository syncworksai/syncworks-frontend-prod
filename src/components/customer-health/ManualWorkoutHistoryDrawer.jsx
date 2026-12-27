import React,{useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {localWorkoutDate,parseManualWorkout,manualSetLabel} from "./healthManualHistory.mjs";

export default function ManualWorkoutHistoryDrawer({onClose,onSave}) {
 const [date,setDate]=useState(localWorkoutDate),[rows,setRows]=useState(""),[duration,setDuration]=useState(""),[notes,setNotes]=useState(""),[review,setReview]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[saved,setSaved]=useState(false);
 const busyRef=useRef(false);
 const parsed=useMemo(()=>parseManualWorkout({date,rows,duration,notes}),[date,rows,duration,notes]);
 const signature=parsed.payload?JSON.stringify(parsed.payload):"";
 const sameReview=Boolean(review&&signature===review.signature);
 function reviewEntry(){setMessage("");if(parsed.errors.length){setMessage(parsed.errors.join(" "));return;}setReview({signature,payload:parsed.payload});}
 async function submit(){
  if(!sameReview||busyRef.current||saved)return;
  busyRef.current=true;setBusy(true);setMessage("");
  try{const result=await onSave(review.payload);if(!result?.saved)throw new Error("No confirmed history receipt.");setSaved(true);setMessage(result.replayed?"This exact workout was already saved. No duplicate added.":"Workout saved and verified in History. Unknown elapsed/rest time stayed unknown.");}
  catch(error){setMessage(error?.response?.data?.detail||error?.message||"Unable to verify history. Retry this same entry after checking History.");}
  finally{busyRef.current=false;setBusy(false);}
 }
 const count=review?.payload?.exercises?.reduce((n,e)=>n+e.sets.length,0)||0;
 return createPortal(<div className="syncfit-manual-history-layer fixed inset-0 z-[2147482000] flex items-end justify-center bg-black/85 p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:items-center">
 <button type="button" aria-label="Close past workout log" onClick={()=>!busy&&onClose()} className="absolute inset-0"/>
 <section role="dialog" aria-modal="true" aria-label="Log past workout" className="relative flex max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#805b49]/60 bg-[#0b0908] text-white">
 <header className="shrink-0 border-b border-white/10 p-4"><div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Log past workout</h2><button type="button" onClick={onClose} disabled={busy} className="min-h-11 px-3 text-sm">{saved?"History":"Close"}</button></div><p className="text-sm text-slate-300">Record only sets you actually performed. No live timer, no change to your active workout or schedule.</p></header>
 <main className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
 {message&&<div role="status" className="rounded-xl border border-[#805b49] p-3 text-sm">{message}</div>}
 {!saved&&<><label className="block text-sm font-bold">Actual workout date<input type="date" value={date} max={localWorkoutDate()} onChange={e=>setDate(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base" disabled={busy}/></label><label className="block text-sm font-bold">Elapsed minutes, only if known<input type="number" inputMode="numeric" min="1" max="720" value={duration} onChange={e=>setDuration(e.target.value)} placeholder="Leave blank when unknown" className="mt-2 min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base" disabled={busy}/></label>
 <label className="block text-sm font-bold">Actual sets, one line each<textarea value={rows} onChange={e=>setRows(e.target.value)} rows={7} placeholder={"Exercise | reps | load | lb/kg | reps basis | load basis | working/warmup\nCable row | 10 | 50 | lb | total | total | working"} className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 p-3 text-base font-mono" disabled={busy}/></label>
 <p className="text-xs text-slate-300">Seven fields. Reps basis: total or each side. Load basis: total, per hand, per side, unspecified, or bodyweight (load 0, unit none). Mark warmup separately from working. Nothing inferred.</p>
 <label className="block text-sm font-bold">Notes (optional)<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={2000} rows={2} className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 p-2 text-base" disabled={busy}/></label>
 {sameReview&&<section className="rounded-xl border border-[#805b49] p-3"><h3 className="font-bold">Review {count} actual sets · {review.payload.date}</h3><p className="text-xs text-slate-300">{review.payload.duration_minutes==null?"Elapsed time not recorded":review.payload.duration_minutes+" elapsed minutes"}. Completion clock, active time and rests not recorded.</p>{review.payload.exercises.map(e=><div key={e.name} className="mt-3 text-sm"><strong>{e.name}</strong>{e.sets.map((s,i)=><div key={i} className="mt-1 text-xs">{manualSetLabel(s)}</div>)}</div>)}</section>}</>}
 </main>
 <footer className="shrink-0 border-t border-white/10 p-3">{saved?<button type="button" onClick={onClose} className="min-h-11 w-full rounded-xl bg-[#c58f77] px-3 font-bold text-black">View History</button>:sameReview?<button type="button" onClick={submit} disabled={busy} className="min-h-11 w-full rounded-xl bg-[#c58f77] px-3 font-bold text-black disabled:opacity-50">{busy?"Verifying save…":"Confirm & save reviewed workout"}</button>:<button type="button" onClick={reviewEntry} disabled={busy} className="min-h-11 w-full rounded-xl bg-[#c58f77] px-3 font-bold text-black">Review actual sets</button>}</footer>
 </section></div>,document.body);
}
