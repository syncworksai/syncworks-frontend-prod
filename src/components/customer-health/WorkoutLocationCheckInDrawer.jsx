// src/components/customer-health/WorkoutLocationCheckInDrawer.jsx
import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../auth/AuthContext";
import { buildWorkoutLocationGroups, savedWorkoutLocationPage } from "./workoutLocationPicker.mjs";
import "./workoutLocationPicker.css";

import {
  readHealthCoachingContext,
  readSavedGyms,
  writeHealthCoachingContext,
  writeSavedGyms,
} from "./healthCoachingContext";

const QUICK_LOCATIONS = [
  {
    id: "home",
    name: "Home",
    type: "home",
    equipment: ["Bodyweight", "Floor space"],
    description: "Use your saved home equipment and available floor space.",
  },
  {
    id: "bodyweight",
    name: "Floor / Bodyweight",
    type: "bodyweight",
    equipment: ["Bodyweight", "Floor space"],
    description: "No machines required. Build around bodyweight and mobility.",
  },
  {
    id: "hotel",
    name: "Hotel Gym",
    type: "hotel",
    equipment: ["Dumbbells", "Cardio machine", "Cable station"],
    description: "Use a compact travel-friendly workout.",
  },
  {
    id: "outdoors",
    name: "Outdoors",
    type: "outdoors",
    equipment: ["Bodyweight", "Open space"],
    description: "Use walking, running, bodyweight, and portable equipment.",
  },
];

const EQUIPMENT_GROUPS = [
  {
    id: "free-weights",
    label: "Free Weights",
    items: [
      "Dumbbells",
      "Barbells",
      "Weight plates",
      "Kettlebells",
      "EZ curl bar",
      "Trap bar",
      "Adjustable bench",
      "Flat bench",
      "Squat rack",
      "Power rack",
      "Smith machine",
    ],
  },
  {
    id: "cables",
    label: "Cables",
    items: [
      "Cable station",
      "Functional trainer",
      "Lat pulldown",
      "Seated cable row",
      "Cable crossover",
      "Rope attachment",
      "Straight bar attachment",
      "Ankle straps",
    ],
  },
  {
    id: "machines",
    label: "Strength Machines",
    items: [
      "Chest press",
      "Shoulder press",
      "Leg press",
      "Hack squat",
      "Leg extension",
      "Leg curl",
      "Calf raise",
      "Pec deck",
      "Assisted pull-up",
      "Back extension",
      "Ab machine",
      "Hip abductor/adductor",
    ],
  },
  {
    id: "cardio",
    label: "Cardio",
    items: [
      "Treadmill",
      "Elliptical",
      "Stationary bike",
      "Spin bike",
      "Rowing machine",
      "Stair climber",
      "Ski erg",
      "Air bike",
      "Indoor track",
    ],
  },
  {
    id: "mobility",
    label: "Mobility & Recovery",
    items: [
      "Stretching table",
      "Exercise mats",
      "Foam rollers",
      "Resistance bands",
      "Mini bands",
      "Yoga blocks",
      "Massage gun",
      "Mobility sticks",
    ],
  },
  {
    id: "functional",
    label: "Functional Training",
    items: [
      "Pull-up bar",
      "Dip station",
      "Battle ropes",
      "Sled",
      "Plyo boxes",
      "Medicine balls",
      "TRX / suspension trainer",
      "Sandbags",
      "Open turf",
    ],
  },
];

function normalizeEquipment(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function LocationPill({ location, active, onClick }) {
  const name = location?.name || "Training Location";
  return (
    <button type="button" className="sw-location-pill" aria-pressed={active}
      title={name} onClick={onClick}>
      <span className="sw-location-pill-name">{name}</span>
      <span className="sw-location-pill-indicator" aria-hidden="true">{active ? "✓" : ""}</span>
    </button>
  );
}

function locationDescription(location) {
  return location?.description || location?.notes || "Use this location's saved equipment.";
}

function LocationSummary({ location, onDetails }) {
  const equipment = normalizeEquipment(location?.equipment);
  if (!location) return <div className="sw-location-summary" aria-live="polite">Choose a location to review its equipment.</div>;
  return (
    <div className="sw-location-summary" aria-live="polite">
      <div className="sw-location-summary-copy">
        <strong title={location.name}>{location.name}</strong>
        <small title={equipment.join(", ") || "Equipment not set"}>
          {equipment.length ? `${equipment.length} equipment items · ${equipment.join(", ")}` : "Equipment not set"}
        </small>
      </div>
      <button type="button" className="sw-location-secondary" onClick={onDetails}>Details</button>
    </div>
  );
}

function LocationDetails({ location }) {
  const equipment = normalizeEquipment(location?.equipment);
  return (
    <div className="sw-location-details-card">
      <h3>{location.name}</h3>
      <p>{locationDescription(location)}</p>
      {location?.notes && location.notes !== locationDescription(location) && <p>{location.notes}</p>}
      {location?.dumbbell_max_lb && <p>Max dumbbell weight: {location.dumbbell_max_lb} lb</p>}
      <h4>Available equipment</h4>
      <div className="sw-location-equipment-list">
        {(equipment.length ? equipment : ["Equipment not set"]).map((item, index) => <span key={`${item}-${index}`}>{item}</span>)}
      </div>
    </div>
  );
}

function EquipmentChecklist({ selected, onToggle }) {
  return (
    <div className="space-y-3">
      {EQUIPMENT_GROUPS.map((group) => (
        <details
          key={group.id}
          open={group.id === "free-weights" || group.id === "machines"}
          className="overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/25"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-black text-white">{group.label}</span>
            <span className="rounded-full border border-lime-300/20 bg-lime-300/[0.06] px-2 py-1 text-[9px] font-black text-lime-200">
              {group.items.filter((item) => selected.includes(item)).length} selected
            </span>
          </summary>

          <div className="grid gap-2 border-t border-white/8 p-3 sm:grid-cols-2">
            {group.items.map((item) => {
              const active = selected.includes(item);

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => onToggle(item)}
                  aria-pressed={active}
                  className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-lime-300/50 bg-lime-300/[0.10] text-lime-100"
                      : "border-white/10 bg-white/[0.025] text-slate-300"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-black ${
                      active
                        ? "border-lime-300 bg-lime-300 text-black"
                        : "border-white/20 text-transparent"
                    }`}
                  >
                    {active ? "✓" : ""}
                  </span>
                  <span className="text-xs font-bold">{item}</span>
                </button>
              );
            })}
          </div>
        </details>
      ))}
    </div>
  );
}

export default function WorkoutLocationCheckInDrawer(props){
  const {user}=useAuth();
  const owner=String(user?.id || user?.email || "");
  return owner ? <OwnedWorkoutLocationCheckInDrawer key={owner} {...props} owner={owner}/> : null;
}
function OwnedWorkoutLocationCheckInDrawer({
  owner,
  open,
  workout,
  onClose,
  onConfirm,
}) {
  const [savedGyms, setSavedGyms] = useState(() => readSavedGyms(owner));
  const [selectedId, setSelectedId] = useState("");
  const [showAddGym, setShowAddGym] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [savedPage, setSavedPage] = useState(0);
  const [gymName, setGymName] = useState("");
  const [selectedEquipment, setSelectedEquipment] = useState([]);
  const [dumbbellMax, setDumbbellMax] = useState("");
  const [notes, setNotes] = useState("");

  const { allLocations, quickLocations, customLocations } = useMemo(
    () => buildWorkoutLocationGroups(savedGyms, QUICK_LOCATIONS),
    [savedGyms]
  );
  const saved = savedWorkoutLocationPage(customLocations, savedPage);

  if (!open) return null;

  const selected = allLocations.find(
    (location) => String(location?.id || "") === selectedId
  );

  function chooseLocation(location) {
    setSelectedId(String(location?.id || ""));
    setShowDetails(false);
  }

  function backToLocations() {
    setShowAddGym(false);
    setShowDetails(false);
  }

  function toggleEquipment(item) {
    setSelectedEquipment((previous) =>
      previous.includes(item)
        ? previous.filter((entry) => entry !== item)
        : [...previous, item]
    );
  }

  function addGym() {
    const cleanName = gymName.trim();
    if (!cleanName) return;

    const gym = {
      id: `gym-${Date.now()}`,
      name: cleanName,
      type: "gym",
      active: true,
      equipment: selectedEquipment,
      dumbbell_max_lb: dumbbellMax.trim(),
      notes:
        notes.trim() ||
        (dumbbellMax.trim()
          ? `Dumbbells up to ${dumbbellMax.trim()} lb`
          : ""),
      created_at: new Date().toISOString(),
      last_used_at: "",
    };

    const next = [...savedGyms, gym];
    setSavedGyms(next);
    writeSavedGyms(next,owner);
    setSelectedId(gym.id);
    setSavedPage(savedWorkoutLocationPage([...customLocations, gym], Infinity).page);
    setShowAddGym(false);
    setGymName("");
    setSelectedEquipment([]);
    setDumbbellMax("");
    setNotes("");
  }

  function continueWorkout() {
    if (!selected) return;

    const now = new Date().toISOString();
    const location = {
      ...selected,
      equipment: normalizeEquipment(selected.equipment),
      selected_at: now,
      last_used_at: now,
    };

    const nextGyms = savedGyms.map((gym) =>
      gym?.id === location.id ? { ...gym, last_used_at: now } : gym
    );

    writeSavedGyms(nextGyms,owner);

    const context = readHealthCoachingContext(owner);
    writeHealthCoachingContext({
      ...context,
      current_location: {
        location_id: location.id,
        location_name: location.name,
        location_type: location.type || "gym",
        selected_at: now,
        equipment_override: location.equipment,
      },
      daily_state: {
        ...context.daily_state,
        workout_location_id: location.id,
        next_best_action: "Complete pre-workout readiness check",
      },
    },owner);

    onConfirm?.(location);
  }

  const setupMode = showAddGym;
  const detailMode = !setupMode && showDetails && Boolean(selected);

  return createPortal(
    <div className="syncfit-location-check sw-location-picker" role="presentation">
      <div aria-hidden="true" onClick={onClose} className="sw-location-backdrop" />
      <section className={`sw-location-panel${setupMode ? " sw-location-panel-setup" : ""}`}
        role="dialog" aria-modal="true" aria-labelledby="sw-location-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            if (setupMode || detailMode) backToLocations();
            else onClose?.();
          }
        }}>
        <header className="sw-location-header">
          <div className="sw-location-header-copy">
            <div className="sw-location-eyebrow">Workout location check-in</div>
            <h2 id="sw-location-title">{setupMode ? "Build your gym" : detailMode ? "Location details" : "Where are you training?"}</h2>
            {setupMode ? <p>Select the equipment available here.</p> : detailMode ? <p>Review your location and equipment.</p> : <p title={`SYNC will adapt ${workout?.workout_name || "today's workout"} to available equipment.`}>SYNC will adapt {workout?.workout_name || "today's workout"} to available equipment.</p>}
          </div>
          <button type="button" className="sw-location-close"
            aria-label={setupMode || detailMode ? "Back to locations" : "Close workout location"}
            onClick={setupMode || detailMode ? backToLocations : onClose}>
            {setupMode || detailMode ? "←" : "×"}
          </button>
        </header>

        {setupMode ? (
          <main className="sw-location-secondary-body sw-location-builder">
            <label className="sw-location-input-label">Gym name
              <input value={gymName} onChange={(event) => setGymName(event.target.value)}
                placeholder="YMCA, Planet Fitness, Home Gym..." />
            </label>
            <EquipmentChecklist selected={selectedEquipment} onToggle={toggleEquipment} />
            <label className="sw-location-input-label">Max dumbbell weight (lb)
              <input value={dumbbellMax} onChange={(event) => setDumbbellMax(event.target.value)}
                inputMode="decimal" placeholder="Optional" />
            </label>
            <label className="sw-location-input-label">Notes
              <input value={notes} onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional notes" />
            </label>
          </main>
        ) : detailMode ? (
          <main className="sw-location-secondary-body">
            <LocationDetails location={selected} />
          </main>
        ) : (
          <main className="sw-location-main">
            {customLocations.length > 0 && (
              <div className="sw-location-group" role="group" aria-label="Saved gyms">
                <div className="sw-location-group-head">
                  <span>Saved gyms <small>({customLocations.length})</small></span>
                  {saved.pageCount > 1 && (
                    <div className="sw-location-pagination">
                      <button type="button" aria-label="Previous saved gyms"
                        disabled={saved.page === 0} onClick={() => setSavedPage(saved.page - 1)}>‹</button>
                      <span aria-live="polite">{saved.page + 1}/{saved.pageCount}</span>
                      <button type="button" aria-label="Next saved gyms"
                        disabled={saved.page + 1 >= saved.pageCount} onClick={() => setSavedPage(saved.page + 1)}>›</button>
                    </div>
                  )}
                </div>
                <div className="sw-location-grid">
                  {saved.items.map((location, index) => (
                    <LocationPill key={`${location.id}-${index}`} location={location}
                      active={selectedId === String(location.id)} onClick={() => chooseLocation(location)} />
                  ))}
                </div>
              </div>
            )}

            <div className="sw-location-group" role="group" aria-label="Quick locations">
              <div className="sw-location-group-head"><span>Quick locations</span></div>
              <div className="sw-location-grid">
                {quickLocations.map((location) => (
                  <LocationPill key={location.id} location={location}
                    active={selectedId === String(location.id)} onClick={() => chooseLocation(location)} />
                ))}
              </div>
            </div>

            <LocationSummary location={selected} onDetails={() => setShowDetails(true)} />
            <button type="button" className="sw-location-build" onClick={() => setShowAddGym(true)}>
              <span aria-hidden="true">+</span> Build and Save a Gym
            </button>
          </main>
        )}

        <footer className="sw-location-footer">
          {setupMode ? (
            <>
              <button type="button" className="sw-location-primary" onClick={addGym}
                disabled={!gymName.trim()}>Save and Select Gym</button>
              <small>{selectedEquipment.length} equipment items selected</small>
            </>
          ) : (
            <>
              <button type="button" className="sw-location-primary" disabled={!selected}
                onClick={continueWorkout}>Adapt and Continue</button>
              <small>Change locations any workout without losing progress.</small>
            </>
          )}
        </footer>
      </section>
    </div>,
    document.body
  );
}
