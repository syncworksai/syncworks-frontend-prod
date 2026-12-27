import React,{useMemo,useState} from "react";
import {createPortal} from "react-dom";
import {HEALTH_EXERCISE_CATALOG} from "./healthExerciseCatalog";

export default function OpenWorkoutStartDrawer({onClose,onStart,onResume,status,message,canResume}) {
  const [query,setQuery]=useState("");
  const text=query.trim();
  const results=useMemo(()=>HEALTH_EXERCISE_CATALOG.filter(e=>[e.name,e.equipment,...(e.primary_muscles||[])].filter(Boolean).join(" ").toLowerCase().includes(text.toLowerCase())).slice(0,30),[text]);
  const busy=status==="checking";
  return createPortal(<div className="fixed inset-0 z-[2147482000] flex items-end justify-center bg-black/85 p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:items-center" role="presentation">
    <button type="button" onClick={onClose} aria-label="Close open workout" className="absolute inset-0"/>
    <section role="dialog" aria-modal="true" aria-label="Start an open workout" className="relative flex w-full max-w-lg max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col overflow-hidden rounded-2xl border border-[#805b49]/60 bg-black text-white">
      <header className="shrink-0 border-b border-white/10 p-4"><div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Your workout, your way</h2><button type="button" onClick={onClose} className="min-h-11 px-3 text-sm">Close</button></div><p className="text-sm text-slate-300">Choose the first movement. Add sets or change exercises as you go. Your scheduled plan stays unchanged. Warm up and stop if a movement causes pain.</p></header>
      <main className="min-h-0 flex-1 overflow-y-auto p-4">
        {message && <div role="status" className="mb-3 rounded-xl border border-[#805b49]/60 p-3 text-sm text-amber-100">{message}{canResume&&<button type="button" onClick={onResume} className="mt-2 block min-h-11 w-full rounded-lg bg-[#c58f77] px-3 font-bold text-black">Resume saved workout</button>}</div>}
        {!canResume && <><label className="block text-sm font-bold">First exercise<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search or enter exercise name" maxLength={80} className="mt-2 min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base"/></label><div className="mt-3 grid gap-2">{results.map(e=><button key={e.id} type="button" disabled={busy} onClick={()=>onStart(e)} className="min-h-11 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left disabled:opacity-50"><strong>{e.name}</strong>{e.equipment && <small className="block text-slate-300">{e.equipment}</small>}</button>)}</div>{text && !results.some(e=>e.name.toLowerCase()===text.toLowerCase())&&<button type="button" disabled={busy} onClick={()=>onStart({name:text})} className="mt-3 min-h-11 w-full rounded-xl border border-[#805b49] px-3 text-sm">Choose “{text}” as a custom movement</button>}</>}
      </main>
    </section>
  </div>,document.body);
}
