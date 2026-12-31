// src/components/customer-health/MetricDrawers.jsx
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { compareRecordedMeasurements } from "./progressCheckins.mjs";
import { deleteHealthWorkoutSession } from "../../api/customerHealth";
import HealthDrawer from "./HealthDrawer";
import { prettyDate, safeNumber, todayYmd, uid } from "./healthStorage";

function Field({ label, value, onChange, type = "text", placeholder = "" }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs font-semibold text-slate-400">{label}</div>
      <input
        type={type}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-white outline-none"
      />
    </label>
  );
}

function measurementSummary(measurements = {}) {
  return [
    measurements.waist ? `Waist ${measurements.waist}` : "",
    measurements.chest ? `Chest ${measurements.chest}` : "",
    measurements.hips ? `Hips ${measurements.hips}` : "",
    measurements.left_arm ? `L arm ${measurements.left_arm}` : "",
    measurements.right_arm ? `R arm ${measurements.right_arm}` : "",
    measurements.left_thigh ? `L thigh ${measurements.left_thigh}` : "",
    measurements.right_thigh ? `R thigh ${measurements.right_thigh}` : "",
  ].filter(Boolean).join(" | ");
}

export function NutritionDrawer({ open, onClose, snapshot, setSnapshot }) {
  return (
    <HealthDrawer open={open} onClose={onClose} title="Calories & Nutrition" subtitle="Calories, protein, water, and meal notes.">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Calories consumed" value={snapshot.calories} onChange={(v) => setSnapshot((p) => ({ ...p, calories: v }))} type="number" />
          <Field label="Calorie target" value={snapshot.calorie_goal} onChange={(v) => setSnapshot((p) => ({ ...p, calorie_goal: v }))} type="number" />
          <Field label="Protein today" value={snapshot.protein_today} onChange={(v) => setSnapshot((p) => ({ ...p, protein_today: v }))} type="number" />
          <Field label="Protein goal" value={snapshot.protein_goal} onChange={(v) => setSnapshot((p) => ({ ...p, protein_goal: v }))} type="number" />
          <Field label="Water today" value={snapshot.water} onChange={(v) => setSnapshot((p) => ({ ...p, water: v }))} type="number" placeholder="oz" />
          <Field label="Water goal" value={snapshot.water_goal} onChange={(v) => setSnapshot((p) => ({ ...p, water_goal: v }))} type="number" placeholder="oz" />
        </div>

        <label className="block">
          <div className="mb-1 text-xs font-semibold text-slate-400">Meal notes</div>
          <textarea
            value={snapshot.meal_notes || ""}
            onChange={(e) => setSnapshot((p) => ({ ...p, meal_notes: e.target.value }))}
            rows={4}
            placeholder="What did you eat today? Any misses? Any wins?"
            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          />
        </label>

        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-100">
          Simple rule: protein first, calories second, consistency always. The app can later use this data to adjust workout recovery and weekly recommendations.
        </div>
      </div>
    </HealthDrawer>
  );
}

export function StepsDrawer({ open, onClose, snapshot, setSnapshot }) {
  return (
    <HealthDrawer open={open} onClose={onClose} title="Steps & Activity" subtitle="Manual activity tracking now, device sync later.">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Steps today" value={snapshot.steps} onChange={(v) => setSnapshot((p) => ({ ...p, steps: v }))} type="number" />
          <Field label="Step goal" value={snapshot.step_goal} onChange={(v) => setSnapshot((p) => ({ ...p, step_goal: v }))} type="number" />
          <Field label="Active minutes" value={snapshot.active_minutes || ""} onChange={(v) => setSnapshot((p) => ({ ...p, active_minutes: v }))} type="number" />
          <Field label="Calories burned" value={snapshot.calories_burned || ""} onChange={(v) => setSnapshot((p) => ({ ...p, calories_burned: v }))} type="number" />
        </div>

        <label className="block">
          <div className="mb-1 text-xs font-semibold text-slate-400">Activity notes</div>
          <textarea
            value={snapshot.activity_notes || ""}
            onChange={(e) => setSnapshot((p) => ({ ...p, activity_notes: e.target.value }))}
            rows={4}
            placeholder="Walk, run, game, practice, cardio, recovery..."
            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          />
        </label>
      </div>
    </HealthDrawer>
  );
}

export function ProgressDrawer({ open, onClose, snapshot, setSnapshot, progressLogs, setProgressLogs, history, setHistory }) {
  const [tab,setTab]=useState("measure");
  const navigate=useNavigate();
  const trends=tab==="trends"?compareRecordedMeasurements(progressLogs):[];
  const [saveNotice,setSaveNotice]=useState("");
  const removalLock=useRef(false);
  const [removing,setRemoving]=useState(false);
  const [removalNotice,setRemovalNotice]=useState("");
  const identity = row => String((row.session || row).id || (row.session || row).session_id || (row.session || row).client_session_id || "");
  async function removeWorkout(item) {
    const id=identity(item);
    if(removalLock.current || !id || !window.confirm("Permanently remove this workout from your history?")) return;
    removalLock.current=true; setRemoving(true); setRemovalNotice("Removing workout…");
    try {
      const receipt=await deleteHealthWorkoutSession(id);
      if(!receipt?.deleted || String(receipt.session_id)!==id) throw new Error("Unverified deletion");
      setHistory(prev=>prev.filter(row=>identity(row)!==id));
      setRemovalNotice("Workout removal confirmed by cloud.");
    } catch(error) { setRemovalNotice("Workout removal not confirmed. Your record has been retained."); }
    finally { removalLock.current=false; setRemoving(false); }
  }
  useEffect(()=>{if(open){setTab("measure");setSaveNotice("");}},[open]);
  function addProgressLog() {
    const measurements = {
      waist: snapshot.waist || "",
      chest: snapshot.chest || "",
      hips: snapshot.hips || "",
      left_arm: snapshot.left_arm || "",
      right_arm: snapshot.right_arm || "",
      left_thigh: snapshot.left_thigh || "",
      right_thigh: snapshot.right_thigh || "",
      units: "in",
    };

    const log = {
      id: uid("progress"),
      type: "progress",
      date: todayYmd(),
      ymd: todayYmd(),
      weight: snapshot.weight,
      steps: snapshot.steps,
      calories: snapshot.calories,
      protein_today: snapshot.protein_today,
      readiness: snapshot.readiness,
      workout: snapshot.workout,
      measurements,
      note: snapshot.notes || "",
      created_at: new Date().toISOString(),
    };

    setProgressLogs((prev) => [log, ...prev].slice(0, 100));
    setSaveNotice("Progress entry added to history.");
  }

  return (
    <HealthDrawer viewport open={open} onClose={onClose} title="Progress & Measurements" subtitle="Track your training and body metrics." navigation={<div className="syncfit-fuel-tabs syncfit-progress-tabs">{[["measure","Measurements"],["history","History"],["trends","Trends"]].map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>} footer={tab==="measure"?<><p role="status" className="text-xs text-[#e2b5a0]">{saveNotice}</p><button type="button" className="syncfit-save-measure" onClick={addProgressLog}>Save progress & measurements</button></>:null}>
      <div key={tab} className="syncfit-progress-content syncfit-measurement-form space-y-4">
        {tab==="measure" && <>
        <div className="rounded-2xl border border-[#805b49] bg-[#c58f7708] p-4">
          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-[#e2b5a0]">Progress check-in</div>
          <p className="mt-1 text-xs leading-5 text-[#d7c5ba]">Measure under consistent conditions and use the same tape placement.</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Weight (lb)" value={snapshot.weight} onChange={(v) => setSnapshot((p) => ({ ...p, weight: v }))} type="number" />
          <Field label="Readiness" value={snapshot.readiness} onChange={(v) => setSnapshot((p) => ({ ...p, readiness: v }))} />
        </div>

        <div>
          <div className="mb-3 text-[10px] font-black uppercase tracking-[0.16em] text-[#e2b5a0]">Body measurements · inches</div>
          <div className="syncfit-body-measurements grid grid-cols-2 gap-2 lg:grid-cols-3">
            <Field label="Waist" value={snapshot.waist} onChange={(v) => setSnapshot((p) => ({ ...p, waist: v }))} type="number" placeholder="in" />
            <Field label="Chest" value={snapshot.chest} onChange={(v) => setSnapshot((p) => ({ ...p, chest: v }))} type="number" placeholder="in" />
            <Field label="Hips" value={snapshot.hips} onChange={(v) => setSnapshot((p) => ({ ...p, hips: v }))} type="number" placeholder="in" />
            <Field label="Left arm" value={snapshot.left_arm} onChange={(v) => setSnapshot((p) => ({ ...p, left_arm: v }))} type="number" placeholder="in" />
            <Field label="Right arm" value={snapshot.right_arm} onChange={(v) => setSnapshot((p) => ({ ...p, right_arm: v }))} type="number" placeholder="in" />
            <Field label="Left thigh" value={snapshot.left_thigh} onChange={(v) => setSnapshot((p) => ({ ...p, left_thigh: v }))} type="number" placeholder="in" />
            <Field label="Right thigh" value={snapshot.right_thigh} onChange={(v) => setSnapshot((p) => ({ ...p, right_thigh: v }))} type="number" placeholder="in" />
          </div>
        </div>

        </>}
        {tab==="trends" && <section className="syncfit-checkin-trends" aria-label="Recorded progress trends">
          <p className="text-xs text-[#d7c5ba]">From your first recorded value to the latest. No estimated measurements.</p>
          <div className="grid grid-cols-2 gap-2">
            {trends.map(row=><div key={row.id} className="rounded-xl border border-[#805b49] bg-[#110e0c] p-2">
              <strong className="block text-xs text-[#e2b5a0]">{row.label}</strong>
              <span className="block text-sm text-white">{row.latest?row.latest.value+" "+row.unit:"Not recorded"}</span>
              <small className="block text-[#d7c5ba]">{row.change===null?(row.count?"One record":"No records"):("From "+row.first.value+" "+row.unit+" · "+(row.change>0?"+":"")+row.change+" "+row.unit)}</small>
            </div>)}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {[[ "weight","Weekly weigh-in"],["measurements","Monthly measurements"]].map(([id,label])=><button key={id} type="button" className="min-h-11 rounded-full border border-[#805b49] text-xs text-[#e2b5a0] bg-[#c58f7709]" onClick={()=>{onClose();navigate("/calendar",{state:{syncfitCheckin:id}})}}>{label}</button>)}
          </div>
          <p className="text-xs text-[#d7c5ba]">Choose a reminder to review its date, time and recurrence in your calendar. Nothing is scheduled until you save.</p>
        </section>}
        {tab==="history" && <>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-sm font-black text-white">Progress Entries</div>
            <div className="mt-3 space-y-3">
              {progressLogs.filter(log => log.type === "progress" || (!log.type && (log.measurements || log.weight))).slice(0, 8).map((log) => {
                const measurements = measurementSummary(log.measurements);
                return (
                  <div key={log.id} className="rounded-2xl border border-white/10 bg-[#100d0b] p-3">
                    <div className="text-sm font-black text-white">{prettyDate(log.date || log.ymd)}</div>
                    <div className="mt-1 text-xs leading-5 text-[#d7c5ba]">
                      Weight: {log.weight || "-"} | Steps: {safeNumber(log.steps).toLocaleString()} | Protein: {safeNumber(log.protein_today).toLocaleString()}g
                    </div>
                    {measurements ? <div className="mt-1 text-xs leading-5 text-[#e2b5a0]">{measurements} in</div> : null}
                    <button
                      type="button"
                      onClick={() => setProgressLogs((prev) => prev.filter((x) => x.id !== log.id))}
                      className="mt-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-2 py-1 text-[11px] font-black text-rose-100"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
              {!progressLogs.some(log => log.type === "progress" || (!log.type && (log.measurements || log.weight))) ? <div className="text-sm text-[#b9a99e]">No progress logs yet.</div> : null}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-sm font-black text-white">Workout History</div>
            <p role="status" className="text-xs text-[#e2b5a0]">{removalNotice}</p>
            <div className="mt-3 space-y-3">
              {[...history].sort((a,b) => {
                const stamp = row => Date.parse(row.completed_at || row.session?.finished_at || row.finished_at || row.session?.completed_at || row.date || row.ymd || "") || 0;
                return stamp(b)-stamp(a);
              }).slice(0, 8).map((item,index) => {
                const session = item.session || item;
                const exercises = Array.isArray(session.exercises) ? session.exercises : [];
                const logs = exercises.flatMap(exercise => Array.isArray(exercise.set_logs) ? exercise.set_logs : []);
                const date = item.completed_at || session.finished_at || session.completed_at || session.date || item.date || session.ymd || item.ymd;
                const parsed = date ? new Date(date.length === 10 ? date + "T12:00:00" : date) : null;
                const dateLabel = parsed && Number.isFinite(parsed.getTime()) ? parsed.toLocaleString(undefined, {month:"short",day:"numeric",year:"numeric", ...(date.length > 10 ? {hour:"numeric",minute:"2-digit"} : {})}) : "Date unavailable";
                const status = session.status === "completed" ? "Completed session" : session.status === "partial" ? "Partial session" : session.status === "active" ? "Unfinished session" : "Legacy record";
                const volume = session.total_volume ?? session.total_set_volume ?? session.completion_meta?.total_volume;
                return <details key={item.id || session.id || index} className="rounded-2xl border border-[#805b49] bg-[#171310] p-3">
                  <summary className="cursor-pointer text-white">
                    <span className="block text-xs text-[#e2b5a0]">{dateLabel} · {status}</span>
                    <span className="block mt-1 font-bold">{session.workout_name || item.workout_name || session.name || "Workout"}</span>
                    <span className="mt-2 grid grid-cols-3 gap-2 text-xs text-[#e6d7cd]">
                      <span>Sets: {session.completed_sets ?? (exercises.length ? logs.length : "—")}</span>
                      <span>Volume: {volume ?? "—"}</span>
                      <span>Active: {session.active_seconds != null ? Math.floor(session.active_seconds/60)+":"+String(Math.floor(session.active_seconds%60)).padStart(2,"0") : "—"}</span>
                    </span>
                    <span className="block mt-2 text-xs text-[#e2b5a0]">{session.server_saved_at ? "Server save recorded" : "Cloud save not verified here"}</span>
                  </summary>
                  <div className="mt-3 space-y-2">
                    {exercises.filter(exercise => exercise.set_logs?.length).map((exercise,i) => <div key={exercise.id || i} className="rounded-xl border border-white/10 p-2">
                      <div className="text-sm font-bold text-white">{exercise.substitute_name || exercise.name || "Exercise"}</div>
                      {exercise.set_logs.map((log,j)=><div key={log.id || j} className="text-xs text-[#e6d7cd] mt-1">Set {j+1}: {log.actual_weight ?? log.weight ?? "—"} {log.weight_unit || exercise.weight_unit || ""} × {log.actual_reps ?? log.reps ?? "—"} · {log.effort_label || log.perceived_difficulty || (log.rpe != null ? "RPE "+log.rpe : "Effort not logged")}</div>)}
                    </div>)}
                    {!logs.length && <p className="text-xs text-[#d7c5ba]">No individual set details available in this record.</p>}
                    <button type="button" disabled={removing || !identity(item)} onClick={() => removeWorkout(item)} className="text-xs text-rose-200 underline">Remove record</button>
                  </div>
                </details>;
              })}
              {!history.length ? <div className="text-sm text-[#b9a99e]">No completed workouts yet.</div> : null}
            </div>
          </div>
        </div>
        </>}
      </div>
    </HealthDrawer>
  );
}
