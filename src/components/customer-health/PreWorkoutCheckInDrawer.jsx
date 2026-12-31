import { createPortal } from "react-dom";
// src/components/customer-health/PreWorkoutCheckInDrawer.jsx
import React, { useEffect, useMemo, useState } from "react";
import { classifyWorkout } from "./healthTrainingClassification";
import { readinessBodyPage } from "./preWorkoutReadyPicker.mjs";
import "./preWorkoutReadyPicker.css";

const BODY_AREAS = [
  "Neck",
  "Shoulders",
  "Chest",
  "Upper Back",
  "Lower Back",
  "Elbows",
  "Wrists",
  "Core",
  "Hips",
  "Knees",
  "Ankles",
  "Quads",
  "Hamstrings",
  "Calves",
];

const SEVERITY_OPTIONS = ["Mild", "Moderate", "Severe"];

function toggleItem(values, value) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function ChoiceButton({ active, onClick, children }) {
  return (
    <button type="button" className="sw-ready-pill" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}

function ChoiceGroup({ title, options, value, onChange }) {
  return (
    <section className="sw-ready-choice-group" role="group" aria-label={title}>
      <div className="sw-ready-label-row"><div className="sw-ready-label">{title}</div>{value && !options.includes(value) && <small className="sw-ready-current">Current: {value}</small>}</div>
      <div className="sw-ready-grid">
        {options.map(item => <ChoiceButton key={item} active={value === item} onClick={() => onChange(item)}>{item}</ChoiceButton>)}
      </div>
    </section>
  );
}

function ReadyRow({ title, summary, action, onClick }) {
  return (
    <button type="button" className="sw-ready-row" onClick={onClick}>
      <span className="sw-ready-row-copy">
        <strong>{title}</strong>
        <small>{summary}</small>
      </span>
      <span className="sw-ready-row-action">{action} <span aria-hidden="true">›</span></span>
    </button>
  );
}

function controlLabel(value) {
  const labels = {
    locked: "Locked Plan",
    coach_assist: "Coach Assist",
    adaptive: "Adaptive",
  };

  return labels[value] || "Coach Assist";
}

function revisionReasonText({
  readiness,
  energy,
  soreAreas,
  painAreas,
  painSeverity,
}) {
  const reasons = [];

  if (readiness === "Low") {
    reasons.push("Readiness is low, so intensity and working volume may be reduced.");
  }

  if (energy === "Low") {
    reasons.push("Energy is low, so the session may use fewer demanding movements and longer rest.");
  }

  if (soreAreas.length) {
    reasons.push(
      `Soreness reported in ${soreAreas.join(", ")}, so repeated loading of those areas may be reduced.`
    );
  }

  if (painAreas.length) {
    reasons.push(
      `${painSeverity} pain reported in ${painAreas.join(", ")}, so painful patterns will be avoided.`
    );
  }

  return reasons;
}

export default function PreWorkoutCheckInDrawer({
  open,
  onClose,
  workout,
  snapshot,
  onConfirm,
}) {
  const [readiness, setReadiness] = useState(
    snapshot?.readiness || "Good"
  );
  const [energy, setEnergy] = useState("Good");
  const [soreAreas, setSoreAreas] = useState([]);
  const [painAreas, setPainAreas] = useState([]);
  const [painSeverity, setPainSeverity] = useState("None");
  const [avoidPainAreas, setAvoidPainAreas] = useState(true);
  const [adjustWorkout, setAdjustWorkout] = useState(true);
  const [view, setView] = useState("summary");
  const [bodyKind, setBodyKind] = useState("soreness");
  const [bodyPage, setBodyPage] = useState(0);
  const [planView, setPlanView] = useState("focus");

  useEffect(() => {
    if (!open) return;

    setReadiness(snapshot?.readiness || "Good");
    setEnergy("Good");
    setSoreAreas(
      Array.isArray(snapshot?.sore_areas)
        ? snapshot.sore_areas
        : []
    );
    setPainAreas(
      Array.isArray(snapshot?.preworkout_pain_areas)
        ? snapshot.preworkout_pain_areas
        : []
    );
    setPainSeverity(
      snapshot?.preworkout_pain_severity || "None"
    );
    setAvoidPainAreas(true);
    setAdjustWorkout(workout?.plan_control !== "locked");
    setView("summary");
    setBodyKind("soreness");
    setBodyPage(0);
    setPlanView("focus");
  }, [open, snapshot, workout]);

  const title =
    workout?.workout_name ||
    workout?.title ||
    workout?.name ||
    "Today's Workout";

  const exerciseCount = Array.isArray(workout?.exercises)
    ? workout.exercises.length
    : 0;

  const workoutClassification = useMemo(
    () => classifyWorkout(workout || {}),
    [workout]
  );

  const planControl = workout?.plan_control || "coach_assist";
  const painSelected = painAreas.length > 0;
  const canBegin = !painSelected || painSeverity !== "Severe";

  const effectiveAdjust =
    planControl === "locked"
      ? false
      : planControl === "adaptive"
      ? true
      : adjustWorkout;

  const revisionReasons = useMemo(
    () =>
      revisionReasonText({
        readiness,
        energy,
        soreAreas,
        painAreas,
        painSeverity,
      }),
    [readiness, energy, soreAreas, painAreas, painSeverity]
  );

  const aiRevisedPlan =
    effectiveAdjust && revisionReasons.length > 0;

  const coachSummary = useMemo(() => {
    if (planControl === "locked") {
      return "The saved workout will remain unchanged. SYNC will provide coaching cues only.";
    }

    if (aiRevisedPlan) {
      return "AI revised the plan using today's readiness, energy, soreness, and pain inputs.";
    }

    if (planControl === "adaptive") {
      return "The plan is adaptive, but no revision is needed from the inputs entered so far.";
    }

    return "The original workout remains in place. Suggested changes can still be made during the session.";
  }, [planControl, aiRevisedPlan]);

  if (!open || !workout) return null;

  function submit(overrides = {}) {
    if (!canBegin) return;
    onConfirm?.({
      readiness,
      energy,
      sore_areas: soreAreas,
      preworkout_pain_areas: painAreas,
      preworkout_pain_severity: painSelected
        ? painSeverity
        : "None",
      avoid_pain_areas: avoidPainAreas,
      adjust_workout: effectiveAdjust,
      plan_control: planControl,
      ai_revised_plan: aiRevisedPlan,
      ai_revision_reasons: revisionReasons,
      scientific_title:
        workoutClassification.scientific_title,
      training_category:
        workoutClassification.training_category,
      body_region: workoutClassification.body_region,
      movement_pattern:
        workoutClassification.movement_pattern,
      primary_muscles:
        workoutClassification.primary_muscles,
      secondary_muscles:
        workoutClassification.secondary_muscles,
      multiple_sessions_today: Boolean(
        snapshot?.multiple_sessions_today
      ),
      session_number: Math.max(
        1,
        Number(snapshot?.next_session_number || 1)
      ),
      available_minutes: Number(
        workout?.requested_duration_minutes ||
          workout?.duration_minutes ||
          snapshot?.available_minutes ||
          45
      ),
      ...overrides,
    });
  }

  const bodyOptions = readinessBodyPage(BODY_AREAS, bodyPage);
  const bodySummary = painSelected
    ? `${soreAreas.length} sore · ${painAreas.length} pain (${painSeverity})`
    : soreAreas.length ? `${soreAreas.length} sore · No pain` : "Optional · None selected";
  const bodyView = view === "body";
  const painSettingsView = view === "pain-settings";
  const planDetailView = view === "plan";
  const heading = painSettingsView ? "Pain check" : bodyView ? "Body check" : planDetailView ? "Plan details" : title;
  const backView = () => setView(painSettingsView ? "body" : "summary");

  function chooseBodyKind(kind) {
    setBodyKind(kind);
    setBodyPage(0);
  }

  function selectPainArea(item) {
    setPainAreas((previous) => toggleItem(previous, item));
    if (!painAreas.includes(item) && painSeverity === "None") {
      setPainSeverity("Mild");
    }
  }

  return createPortal(
    <div className="syncfit-precheck sw-ready-check" role="presentation">
      <div aria-hidden="true" onClick={onClose} className="sw-ready-backdrop" />

      <section className="syncfit-ready-panel sw-ready-panel" role="dialog" aria-modal="true"
        aria-labelledby="sw-ready-title" data-ready-view={view}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (view !== "summary") backView();
          else onClose?.();
        }}>
        <header className="sw-ready-header">
          <div className="sw-ready-header-copy">
            <div className="sw-ready-eyebrow">Ready check</div>
            <h2 id="sw-ready-title" title={heading}>{heading}</h2>
            {view === "summary" ? (
              <div className="sw-ready-meta">
                <span>{exerciseCount} exercises</span>
                <span>{controlLabel(planControl)}</span>
              </div>
            ) : <p title={title}>{title}</p>}
          </div>
          <button type="button" className="sw-ready-close"
            aria-label={view === "summary" ? "Close pre-workout check-in" : painSettingsView ? "Back to body check" : "Back to ready check"}
            onClick={view === "summary" ? onClose : backView}>{view === "summary" ? "×" : "←"}</button>
        </header>

        {view === "summary" ? (
          <main className="syncfit-ready-content sw-ready-main" aria-label="Readiness inputs">
            <ChoiceGroup title="Readiness" options={["Low", "Good", "Ready"]} value={readiness} onChange={setReadiness} />
            <ChoiceGroup title="Energy" options={["Low", "Good", "High"]} value={energy} onChange={setEnergy} />

            <ReadyRow title="Soreness or pain today?" summary={bodySummary} action="Check" onClick={() => setView("body")} />

            {planControl === "coach_assist" ? (
              <label className="sw-ready-check-row">
                <input type="checkbox" checked={adjustWorkout} onChange={event => setAdjustWorkout(event.target.checked)} />
                <span>Allow suggested adjustments</span>
              </label>
            ) : null}

            <ReadyRow title={aiRevisedPlan ? "AI revised plan" : "Plan status"}
              summary={`${workoutClassification.scientific_title} · ${aiRevisedPlan ? "Review changes" : "No revision needed"}`}
              action="View" onClick={() => {setPlanView("focus");setView("plan");}} />
          </main>
        ) : bodyView ? (
          <main className="syncfit-ready-content sw-ready-main sw-ready-body" aria-label="Body check input pages">
            <div className="sw-ready-body-tabs" role="group" aria-label="Body check type">
              <ChoiceButton active={bodyKind === "soreness"} onClick={() => chooseBodyKind("soreness")}>Soreness ({soreAreas.length})</ChoiceButton>
              <ChoiceButton active={bodyKind === "pain"} onClick={() => chooseBodyKind("pain")}>Pain ({painAreas.length})</ChoiceButton>
            </div>

            <section className="sw-ready-choice-group" role="group" aria-label={bodyKind === "soreness" ? "Normal soreness" : "Existing pain"}>
              <div className="sw-ready-page-head">
                <span className="sw-ready-label">{bodyKind === "soreness" ? "Normal soreness" : "Existing pain"}</span>
                <div className="sw-ready-pages">
                  <button type="button" aria-label="Previous body areas"
                    disabled={bodyOptions.page === 0} onClick={() => setBodyPage(bodyOptions.page - 1)}>‹</button>
                  <span aria-live="polite">{bodyOptions.page + 1}/{bodyOptions.pageCount}</span>
                  <button type="button" aria-label="Next body areas"
                    disabled={bodyOptions.page + 1 >= bodyOptions.pageCount} onClick={() => setBodyPage(bodyOptions.page + 1)}>›</button>
                </div>
              </div>

              <div className="sw-ready-grid sw-ready-body-grid">
                {bodyOptions.items.map(item => (
                  <ChoiceButton key={item} active={(bodyKind === "soreness" ? soreAreas : painAreas).includes(item)}
                    onClick={bodyKind === "soreness" ? () => setSoreAreas(previous => toggleItem(previous, item)) : () => selectPainArea(item)}>{item}</ChoiceButton>
                ))}
              </div>
            </section>

            {bodyKind === "pain" && painSelected ? (
              <ReadyRow title="Pain severity & protection" summary={`${painSeverity} · Train around: ${avoidPainAreas ? "On" : "Off"}`}
                action="Review" onClick={() => setView("pain-settings")} />
            ) : <p className="sw-ready-help">Tap any relevant areas. Changing pages or returning to the ready check keeps your selections.</p>}
          </main>
        ) : painSettingsView ? (
          <main className="syncfit-ready-content sw-ready-main sw-ready-pain" aria-label="Pain severity and protection">
            <section className="sw-ready-detail-card">
              <div className="sw-ready-label">Existing pain · {painAreas.length} selected</div>
              <p>{painAreas.join(", ")}</p>
            </section>
            <ChoiceGroup title="Pain severity" options={SEVERITY_OPTIONS} value={painSeverity} onChange={setPainSeverity} />
            <label className="sw-ready-check-row">
              <input type="checkbox" checked={avoidPainAreas} onChange={event => setAvoidPainAreas(event.target.checked)} />
              <span>Train around these areas</span>
            </label>
            <p className="sw-ready-help">Protect the painful area and use comfortable alternatives.</p>
          </main>
        ) : (
          <main className="syncfit-ready-content sw-ready-main sw-ready-plan" aria-label="Scientific focus and workout plan">
            <div className="sw-ready-plan-tabs" role="group" aria-label="Plan detail views">
              {[
                ["focus", "Focus"], ["inputs", "Your inputs"], ["changes", "Changes"]
              ].map(([key, label]) => <ChoiceButton key={key} active={planView === key} onClick={() => setPlanView(key)}>{label}</ChoiceButton>)}
            </div>

            <div className="sw-ready-plan-content">
              {planView === "focus" ? (
                <section className="sw-ready-detail-card">
                  <div className="sw-ready-label">Scientific focus</div>
                  <h3>{workoutClassification.scientific_title}</h3>
                  <p>{workoutClassification.body_region} · {workoutClassification.movement_pattern}</p>
                  {workoutClassification.primary_muscles?.length ? <p>Primary: {workoutClassification.primary_muscles.join(", ")}</p> : null}
                  <h4>{controlLabel(planControl)}</h4>
                  <p>{coachSummary}</p>
                  {planControl === "coach_assist" ? <p>SYNC may suggest safer or better options while keeping you in control.</p> : null}
                </section>
              ) : planView === "inputs" ? (
                <section className="sw-ready-detail-card">
                  <h3>Your inputs</h3>
                  <p>Readiness: {readiness}</p>
                  <p>Energy: {energy}</p>
                  <p>Soreness: {soreAreas.length ? soreAreas.join(", ") : "None"}</p>
                  <p>Pain: {painAreas.length ? `${painSeverity} — ${painAreas.join(", ")}` : "None"}</p>
                  <p>Suggested adjustments: {effectiveAdjust ? "Enabled" : "Off"}</p>
                </section>
              ) : (
                <section className="sw-ready-detail-card">
                  <h3>What changed and why</h3>
                  {aiRevisedPlan ? (
                    <>
                      {revisionReasons.map(reason => <p key={reason}>• {reason}</p>)}
                      <p>• SYNC may revise exercise choice, load, set count, or rest while preserving the workout's intended training focus.</p>
                    </>
                  ) : <p>No revision was triggered. The original workout remains scheduled.</p>}
                </section>
              )}
            </div>
          </main>
        )}

        <footer className="syncfit-ready-actions sw-ready-actions">
          {!canBegin ? <p className="sw-ready-warning" role="alert">Severe pain should not be pushed through. Continue only with an appropriate medically cleared plan.</p> : null}
          <div className="sw-ready-action-grid">
            <button type="button" className="sw-ready-quick-start"
              disabled={!canBegin || painSelected || soreAreas.length > 0}
              onClick={() =>
                submit({
                  readiness: "Ready",
                  energy: "Good",
                  sore_areas: [],
                  preworkout_pain_areas: [],
                  preworkout_pain_severity: "None",
                  adjust_workout: planControl === "adaptive",
                  ai_revised_plan: false,
                  ai_revision_reasons: [],
                  quick_start: true,
                })
              }>Feeling Good</button>
            <button type="button" className="sw-ready-primary" disabled={!canBegin} onClick={() => submit()}>
              {aiRevisedPlan ? "Start Revised Workout" : "Start Workout"}
            </button>
          </div>
        </footer>
      </section>
    </div>, document.body
  );
}
