// src/pages/CustomerHealth.jsx
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate,useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import {useBusinessWorkspaceTheme} from "../hooks/useBusinessWorkspaceTheme";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import {verifiedSarahAccess, SYNCFIT_SOPHIE_AVATAR, SYNCFIT_COACH_ACCESS, SYNCFIT_COACH_ACCESS_REQUEST, SYNCFIT_DOCK_OPEN} from "../components/customer-health/healthCoachDock.mjs";
import HealthAppHeader from "../components/customer-health/HealthAppHeader";
import { useAuth } from "../auth/AuthContext";

import {
  getCustomerHealthProfile,
  getHealthActiveWorkout,
  saveManualHealthWorkout,
  getHealthAiStatus,
  patchCustomerHealthProfile,
  redeemHealthAccessCode,
} from "../api/customerHealth";

import { buildHealthAchievements } from "../components/customer-health/healthAchievements";
import { loadCloudWorkoutHistory } from "../components/customer-health/healthWorkoutCloudSync";
import {
  buildExerciseMemoryFromHistory,
  readExerciseMemory,
  writeExerciseMemory,
} from "../components/customer-health/healthExerciseMemory";
import {
  countWorkoutsThisWeek,
  createNextWeekFromSnapshot,
  ensureCurrentHealthDay,
  ensureCurrentHealthWeek,
} from "../components/customer-health/healthDailyLifecycle";

import TodayPlanDrawer from "../components/customer-health/TodayPlanDrawer";
import HealthDashboard from "../components/customer-health/HealthDashboard";
import HealthProgressCharts from "../components/customer-health/HealthProgressCharts";
import HealthPremiumHome from "../components/customer-health/HealthPremiumHome";
import PlanTodayWorkoutDrawer from "../components/customer-health/PlanTodayWorkoutDrawer";
import PreWorkoutCheckInDrawer from "../components/customer-health/PreWorkoutCheckInDrawer";
import WorkoutLocationCheckInDrawer from "../components/customer-health/WorkoutLocationCheckInDrawer";
import WorkoutFocusLaunchDrawer from "../components/customer-health/WorkoutFocusLaunchDrawer";
import HealthProfileIntakeDrawer from "../components/customer-health/HealthProfileIntakeDrawer";
import HealthQuickLogDrawer from "../components/customer-health/HealthQuickLogDrawer";
import NutritionCoachDrawer from "../components/customer-health/NutritionCoachDrawer";
import NutritionDashboard from "../components/customer-health/NutritionDashboard";
import NutritionGoalsDrawer from "../components/customer-health/NutritionGoalsDrawer";
import SmartMealPlannerDrawer from "../components/customer-health/SmartMealPlannerDrawer";
import AICoachUpgradeDrawer from "../components/customer-health/AICoachUpgradeDrawer";
import HealthPlannerDrawer from "../components/customer-health/HealthPlannerDrawer";
import QuestionnaireDrawer from "../components/customer-health/QuestionnaireDrawer";
import WorkoutStudioDrawer from "../components/customer-health/WorkoutStudioDrawer";
import ExerciseLibraryDrawer from "../components/customer-health/ExerciseLibraryDrawer";
import AiCoachDrawer from "../components/customer-health/AiCoachDrawer";
import CoachChatDrawer from "../components/customer-health/CoachChatDrawer";
import ActiveWorkoutSessionDrawer from "../components/customer-health/ActiveWorkoutSessionDrawer";
import OpenWorkoutStartDrawer from "../components/customer-health/OpenWorkoutStartDrawer";
import ManualWorkoutHistoryDrawer from "../components/customer-health/ManualWorkoutHistoryDrawer";
import {matchesManualHistoryReceipt} from "../components/customer-health/healthManualHistory.mjs";
import {buildOpenWorkoutItem,decideOpenWorkoutLaunch} from "../components/customer-health/healthOpenWorkout.mjs";

import SyncWorksAffiliateStore from "../components/store/SyncWorksAffiliateStore";
import HealthReleaseUpdateModal, {
  HEALTH_RELEASE_UPDATE_ID,
} from "../components/customer-health/HealthReleaseUpdateModal";
import DailyHealthGoalsDrawer from "../components/customer-health/DailyHealthGoalsDrawer";
import {
  buildDailyMetricIntelligence,
  mergeDailyMetricEntry,
} from "../components/customer-health/healthDailyMetricIntelligence";
import "../components/customer-health/healthUiPolish.css";
import "../components/customer-health/healthObsidianElectric.css";
import "../components/customer-health/healthWorkoutMobileV2.css";
import "../components/customer-health/syncfit.css";
import {
  adaptWorkoutToAvailableEquipment,
  buildAdaptiveWorkout,
} from "../components/customer-health/healthAdaptiveWorkoutGenerator";
import { ensureHealthCoachingContext } from "../components/customer-health/healthCoachingContext";
import {
  backupHealthHistory,
  getHealthHistoryBackup,
  mergeHealthHistory,
} from "../components/customer-health/healthHistorySync";
import SleepPlannerDrawer from "../components/customer-health/SleepPlannerDrawer";
import WorkoutHistoryDrawer from "../components/customer-health/WorkoutHistoryDrawer";
import CardioActivityDrawer from "../components/customer-health/CardioActivityDrawer";
import HealthGoalCenterDrawer from "../components/customer-health/HealthGoalCenterDrawer";
import {
  speakCoachText,
  stopCoachVoice,
} from "../components/customer-health/healthCoachVoice";

import {
  NutritionDrawer,
  ProgressDrawer,
  StepsDrawer,
} from "../components/customer-health/MetricDrawers";

import {
  DevicesDrawer,
  SynopsisDrawer,
} from "../components/customer-health/SynopsisDeviceDrawers";

import {
  DEVICE_KEY,
  HEALTH_LOGO_URL,
  HISTORY_KEY,
  PROFILE_KEY,
  PROGRESS_KEY,
  SNAPSHOT_KEY,
  STRIPE_HEALTH_CHECKOUT_URL,
  WORKOUTS_KEY,
  buildStarterWeekPlan,
  defaultDevices,
  defaultProfile,
  defaultSnapshot,
  defaultWorkouts,
  todayYmd,
  uid,
} from "../components/customer-health/healthStorage";

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function isPlainObject(value) {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function hasObjectData(value) {
  return (
    isPlainObject(value) &&
    Object.keys(value).length > 0
  );
}

function hasArrayData(value) {
  return Array.isArray(value) && value.length > 0;
}

function getApiErrorMessage(
  error,
  fallback = "Something went wrong."
) {
  const data = error?.response?.data;

  if (
    typeof data?.detail === "string" &&
    data.detail.trim()
  ) {
    return data.detail.trim();
  }

  if (typeof data === "string" && data.trim()) {
    return data.trim();
  }

  if (data && typeof data === "object") {
    for (const value of Object.values(data)) {
      if (
        typeof value === "string" &&
        value.trim()
      ) {
        return value.trim();
      }

      if (
        Array.isArray(value) &&
        value.length
      ) {
        return String(value[0] || fallback);
      }
    }
  }

  if (
    typeof error?.message === "string" &&
    error.message.trim()
  ) {
    return error.message.trim();
  }

  return fallback;
}

function buildHomeSyncBriefing({
  profile = {},
  snapshot = {},
  workout = null,
}) {
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 18
      ? "Good afternoon"
      : "Good evening";

  const name = String(
    profile?.first_name ||
      profile?.name ||
      ""
  ).trim();

  const protein = Number(
    snapshot?.protein_today ||
      snapshot?.protein ||
      0
  );
  const proteinGoal = Number(
    snapshot?.protein_goal ||
      profile?.protein_goal ||
      136
  );
  const proteinRemaining = Math.max(
    0,
    proteinGoal - protein
  );

  const sleep = Number(
    snapshot?.last_sleep_hours ||
      snapshot?.sleep_hours ||
      0
  );

  const needs = [];
  if (!sleep) needs.push("sleep");

  if (proteinRemaining > 0) {
    needs.push(
      String(proteinRemaining) +
        " grams of protein"
    );
  }

  if (!Number(snapshot?.meals_logged_today || 0)) {
    needs.push("meals");
  }

  const workoutName =
    workout?.workout_name ||
    snapshot?.workout ||
    "";

  const sorenessNotes = String(
    snapshot?.readiness_notes || snapshot?.soreness_notes || ""
  ).trim();

  const sorenessAreas = Array.isArray(snapshot?.soreness_areas)
    ? snapshot.soreness_areas.join(", ")
    : String(snapshot?.soreness_areas || "").trim();

  const sorenessSentence =
    sorenessNotes || sorenessAreas
      ? " You reported soreness" +
        (sorenessAreas ? " in " + sorenessAreas : "") +
        ". I will review completed sessions before recommending another workout for the same area."
      : "";

  const workoutSentence =
    !snapshot?.workout_completed_today &&
    workoutName
      ? " Today's proposed workout is " +
        workoutName +
        ". We should confirm what it trains, why it was selected, your available time, and whether you plan multiple sessions before starting."
      : " What can I help you improve today?";

  const status =
    needs.length
      ? "Your plan is still recoverable, but we need to address " +
        needs.join(", ") +
        "."
      : "Your plan is on track.";

  return (
    greeting +
    (name ? ", " + name : "") +
    ". " +
    status +
    sorenessSentence +
    workoutSentence
  );
}

function findNextPlanned(weekPlan = []) {
  const safeWeekPlan = Array.isArray(weekPlan)
    ? weekPlan
    : [];

  const today = new Date();

  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  ).getTime();

  return [...safeWeekPlan]
    .filter((item) => item?.workout_name)
    .filter((item) => item?.status !== "Completed")
    .map((item) => ({
      ...item,
      sortTime: new Date(
        `${item.ymd || "2099-01-01"}T${
          item.time || "23:59"
        }:00`
      ).getTime(),
    }))
    .filter(
      (item) =>
        Number.isFinite(item.sortTime) &&
        item.sortTime >= startOfToday
    )
    .sort((a, b) => a.sortTime - b.sortTime)[0];
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function asYmd(date) {
  const yyyy = date.getFullYear();
  const mm = String(
    date.getMonth() + 1
  ).padStart(2, "0");
  const dd = String(
    date.getDate()
  ).padStart(2, "0");

  return `${yyyy}-${mm}-${dd}`;
}

function normalizeCoachWorkoutName(workout) {
  return (
    workout?.workout_name ||
    workout?.title ||
    workout?.name ||
    workout?.focus ||
    "Coach Planned Workout"
  );
}

function convertCoachWorkoutToPlannerItem(
  workout,
  index = 0
) {
  const now = new Date();
  const date = addDays(now, index);

  const names = [
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
  ];

  return {
    id:
      workout?.planner_id ||
      workout?.id ||
      uid("coach-plan"),

    ymd:
      workout?.ymd ||
      asYmd(date),

    day_label:
      workout?.day_label ||
      names[date.getDay()],

    workout_id:
      workout?.workout_id ||
      workout?.id ||
      "",

    workout_name:
      normalizeCoachWorkoutName(workout),

    time:
      workout?.time ||
      "06:00",

    status:
      workout?.status === "added_to_planner"
        ? "Planned"
        : workout?.status || "Planned",

    note:
      workout?.note ||
      workout?.focus ||
      "Built by SyncWorks AI Fitness Coach",

    source: "coach_chat",

    duration_minutes:
      workout?.duration_minutes ||
      "",

    exercises:
      Array.isArray(workout?.exercises)
        ? workout.exercises
        : [],

    added_to_planner_at:
      workout?.added_to_planner_at ||
      new Date().toISOString(),
  };
}

function normalizeWeekPlanForDashboard(weekPlan) {
  if (Array.isArray(weekPlan)) {
    return weekPlan;
  }

  if (isPlainObject(weekPlan)) {
    const possibleWorkouts =
      Array.isArray(weekPlan.workouts)
        ? weekPlan.workouts
        : Array.isArray(weekPlan.days)
        ? weekPlan.days
        : [];

    return possibleWorkouts.map(
      (workout, index) =>
        convertCoachWorkoutToPlannerItem(
          workout,
          index
        )
    );
  }

  return [];
}

function normalizeHealthSnapshot(nextSnapshot) {
  const safeSnapshot = nextSnapshot || {};

  return {
    ...safeSnapshot,
    week_plan:
      normalizeWeekPlanForDashboard(
        safeSnapshot.week_plan
      ),
  };
}

function SyncStatusPill({ status }) {
  const copy = {
    local: "Local save",
    loading: "Loading cloud",
    syncing: "Syncing",
    saved: "Cloud saved",
    error: "Sync failed",
  };

  const styles = {
    local:
      "border-slate-700 bg-slate-950 text-slate-300",

    loading:
      "border-cyan-500/25 bg-cyan-500/10 text-cyan-100",

    syncing:
      "border-amber-500/25 bg-amber-500/10 text-amber-100",

    saved:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-100",

    error:
      "border-rose-500/25 bg-rose-500/10 text-rose-100",
  };

  return (
    <span
      className={cx(
        "rounded-xl border px-3 py-2 text-xs font-black uppercase tracking-[0.12em]",
        styles[status] || styles.local
      )}
    >
      {copy[status] || "Local save"}
    </span>
  );
}

function HealthSignupScreen({
  onBack,
  onRedeem,
  redeeming,
  redeemError,
  redeemSuccess,
}) {
  const [accessCode, setAccessCode] =
    useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    const cleanCode = String(
      accessCode || ""
    )
      .trim()
      .toUpperCase();

    if (!cleanCode || redeeming) {
      return;
    }

    await onRedeem(cleanCode);
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[1.85rem] border border-cyan-400/25 bg-slate-950/70 p-5 shadow-[0_18px_70px_rgba(0,0,0,0.32)] md:p-7">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-emerald-500/14 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute right-1/4 top-1/3 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />

        <div className="relative">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <img
                  src={HEALTH_LOGO_URL}
                  alt="Health & Fitness"
                  className="h-16 w-16 rounded-2xl border border-emerald-400/25 object-cover"
                />

                <div>
                  <div className="text-[11px] font-black uppercase tracking-[0.22em] text-emerald-200">
                    SyncWorks Health
                  </div>

                  <h1 className="mt-1 text-3xl font-black tracking-tight text-white md:text-5xl">
                    Health & Fitness
                  </h1>
                </div>
              </div>

              <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-300 md:text-base">
                A daily-use health hub with an AI
                fitness coach, workout planning,
                goal tracking, progress logging,
                and a cleaner reason to come back
                every day.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-emerald-100">
                  30 days free
                </span>

                <span className="rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-cyan-100">
                  $2.99/month after
                </span>

                <span className="rounded-full border border-fuchsia-500/25 bg-fuchsia-500/10 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-fuchsia-100">
                  Cancel anytime
                </span>
              </div>
            </div>

            <div data-syncfit-enrollment-plan tabIndex={-1} className="w-full shrink-0 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5 lg:w-[360px]">
              <div className="text-sm font-black uppercase tracking-[0.16em] text-slate-400">
                Plan
              </div>

              <div className="mt-3 flex items-end gap-2">
                <div className="text-5xl font-black text-white">
                  $2.99
                </div>

                <div className="pb-2 text-sm font-semibold text-slate-400">
                  / month
                </div>
              </div>

              <div className="mt-2 text-sm text-emerald-200">
                First 30 days free.
              </div>

              <a
                href={STRIPE_HEALTH_CHECKOUT_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 text-sm font-black text-white shadow-[0_0_34px_rgba(16,185,129,0.24)] transition hover:brightness-110"
              >
                Start Free Trial
              </a>

              <form
                onSubmit={handleSubmit}
                className="mt-5 border-t border-white/10 pt-5"
              >
                <div className="text-xs font-black uppercase tracking-[0.15em] text-slate-400">
                  Have a fitness access code?
                </div>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Enter your Health & Fitness
                  access code to unlock this
                  module for your account.
                </p>

                <input
                  value={accessCode}
                  onChange={(event) =>
                    setAccessCode(
                      String(
                        event.target.value || ""
                      ).toUpperCase()
                    )
                  }
                  placeholder="Enter access code"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={64}
                  className="mt-3 h-11 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 text-sm font-bold uppercase text-white outline-none placeholder:text-slate-600 focus:border-cyan-400/60"
                />

                <button
                  type="submit"
                  disabled={
                    redeeming ||
                    !accessCode.trim()
                  }
                  className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/10 px-4 text-sm font-black text-cyan-100 transition hover:bg-cyan-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {redeeming
                    ? "Checking Code..."
                    : "Unlock Health & Fitness"}
                </button>

                {redeemError ? (
                  <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-5 text-rose-200">
                    {redeemError}
                  </div>
                ) : null}

                {redeemSuccess ? (
                  <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-200">
                    {redeemSuccess}
                  </div>
                ) : null}
              </form>

              <button
                type="button"
                onClick={onBack}
                className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] px-5 text-sm font-black text-slate-100 transition hover:bg-white/[0.08]"
              >
                Back to Dashboard
              </button>

              <div className="mt-4 text-xs leading-5 text-slate-500">
                After checkout or successful code
                redemption, access is stored on
                your SyncWorks account.
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
          <div className="text-sm font-black text-white">
            Daily-use home screen
          </div>

          <div className="mt-2 text-sm leading-6 text-slate-400">
            Quick sight of goals, progress,
            workout plan, next session, and daily
            coach guidance.
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
          <div className="text-sm font-black text-white">
            Workout planner + calendar
          </div>

          <div className="mt-2 text-sm leading-6 text-slate-400">
            Build a weekly workout plan and send
            sessions to calendar.
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
          <div className="text-sm font-black text-white">
            AI coach + partner tools
          </div>

          <div className="mt-2 text-sm leading-6 text-slate-400">
            Better motivation, better tracking,
            plus helpful partner recommendations
            like protein and step rewards.
          </div>
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
        Health guidance is fitness support, not
        medical diagnosis. Pain, injury, or
        medical limitations should be reviewed
        with a qualified professional.
      </div>
    </div>
  );
}

import { readOwnedHealthJson, writeOwnedHealthJson, readActiveWorkoutMarker, activeWorkoutStorageKey } from "../components/customer-health/healthOwnedRecovery.mjs";
import { getToken } from "../api/client";

export default function CustomerHealth() {
  const {user}=useAuth();
  const owner=String(user?.id || user?.email || "");
  return owner ? <OwnedCustomerHealth key={owner} owner={owner}/> : null;
}
function OwnedCustomerHealth({owner}) {
  const nav = useNavigate();
  const {theme:classicHealthTheme}=useBusinessWorkspaceTheme();
  const phoneMode=useCustomerPhoneMode();
  useEffect(()=>{
    if(!phoneMode)return;
    const themeColor=document.querySelector('meta[name="theme-color"]');
    if(!themeColor)return;
    const previous=themeColor.getAttribute("content");
    themeColor.setAttribute("content","#080808");
    return()=>{if(themeColor.getAttribute("content")!=="#080808")return;if(previous===null)themeColor.removeAttribute("content");else themeColor.setAttribute("content",previous);};
  },[phoneMode]);

  const {
    user,
    moduleAccess,
    entitlements,
    refreshEntitlements,
    isPlatformAdmin,
  } = useAuth();

  const resumeOwner = owner;
  const authToken = useRef(getToken()).current;
  const readJson = (key, fallback) => readOwnedHealthJson(window.localStorage,key,owner,fallback);
  const writeJson = (key, value) => writeOwnedHealthJson(window.localStorage,key,owner,value);
  const hasHealthAccess =
    !!isPlatformAdmin ||
    !!entitlements?.health_access ||
    !!moduleAccess?.health ||
    !!moduleAccess?.fitness ||
    !!moduleAccess?.customer_health ||
    !!moduleAccess?.customerHealth;

  const [adaptiveAccess, setAdaptiveAccess] = useState({owner:"",allowed:false,sarahAllowed:false,checked:false});
  const [drawer, setDrawer] = useState("");
  const [intakePlanRequest,setIntakePlanRequest]=useState(null);
  const [openWorkoutCheck,setOpenWorkoutCheck]=useState({status:"idle",message:"",resume:null});
  const openWorkoutAttempt=useRef(0);
  const openWorkoutBusy=useRef(false);
  useEffect(()=>{if(drawer!=="open-workout"){++openWorkoutAttempt.current;openWorkoutBusy.current=false;}},[drawer]);
  useEffect(() => {
    let cancelled = false;
    setAdaptiveAccess({owner:resumeOwner,allowed:false,sarahAllowed:false,checked:false});
    if (!resumeOwner || !hasHealthAccess || getToken()!==authToken) return;
    getHealthAiStatus().then(status => {
      if (!cancelled && getToken()===authToken) setAdaptiveAccess({owner:resumeOwner,allowed:status?.has_ai_access === true,sarahAllowed:verifiedSarahAccess(status,true),checked:true});
    }).catch(() => {
      if (!cancelled) setAdaptiveAccess({owner:resumeOwner,allowed:false,sarahAllowed:false,checked:true});
    });
    return () => { cancelled = true; };
  }, [resumeOwner,hasHealthAccess,drawer,authToken]);
  const coachAccessPending = Boolean(hasHealthAccess && resumeOwner && getToken()===authToken && (adaptiveAccess.owner!==resumeOwner || !adaptiveAccess.checked));
  const sarahAllowed = hasHealthAccess && adaptiveAccess.owner === resumeOwner && adaptiveAccess.sarahAllowed === true && getToken()===authToken;

  const [healthView, setHealthView] = useState("home");
  const [quickLogType, setQuickLogType] = useState("");
  useEffect(()=>{
    const publish=()=>window.dispatchEvent(new CustomEvent(SYNCFIT_COACH_ACCESS,{detail:{owner:resumeOwner,healthAccess:hasHealthAccess===true,sarahAllowed:sarahAllowed===true&&getToken()===authToken,coachAccessPending}}));
    const request=event=>{if(String(event.detail?.owner??"")===resumeOwner)publish();};
    publish();window.addEventListener(SYNCFIT_COACH_ACCESS_REQUEST,request);
    return()=>{window.removeEventListener(SYNCFIT_COACH_ACCESS_REQUEST,request);window.dispatchEvent(new CustomEvent(SYNCFIT_COACH_ACCESS,{detail:{owner:resumeOwner,healthAccess:false,sarahAllowed:false}}));};
  },[resumeOwner,hasHealthAccess,sarahAllowed,coachAccessPending,authToken]);
  const [syncStatus, setSyncStatus] =
    useState("local");
  const [workoutReceipt, setWorkoutReceipt] = useState(null);
  const [cloudLoaded, setCloudLoaded] =
    useState(false);
  const [celebration, setCelebration] =
    useState(null);

  const [
    releaseUpdateOpen,
    setReleaseUpdateOpen,
  ] = useState(false);
  useEffect(()=>{
    const open=event=>{
      if(String(event.detail?.owner??"")!==resumeOwner || getToken()!==authToken || drawer || quickLogType || releaseUpdateOpen)return;
      if(!hasHealthAccess){const plan=document.querySelector("[data-syncfit-enrollment-plan]");plan?.focus({preventScroll:true});plan?.scrollIntoView({block:"nearest",behavior:"auto"});return;}
      setDrawer("coach-chat");
    };
    window.addEventListener(SYNCFIT_DOCK_OPEN,open);
    return()=>window.removeEventListener(SYNCFIT_DOCK_OPEN,open);
  },[resumeOwner,authToken,hasHealthAccess,sarahAllowed,drawer,quickLogType,releaseUpdateOpen]);

  const [
    activePlannerItem,
    setActivePlannerItem,
  ] = useState(null);

  const [cardioSuggestedPlan, setCardioSuggestedPlan] =
    useState(null);

  const [
    nutritionDraft,
    setNutritionDraft,
  ] = useState(null);

  const [
    redeemingCode,
    setRedeemingCode,
  ] = useState(false);

  const [
    redeemError,
    setRedeemError,
  ] = useState("");

  const [
    redeemSuccess,
    setRedeemSuccess,
  ] = useState("");

  const skipNextCloudSaveRef =
    useRef(false);

  const achievedMilestoneIdsRef =
    useRef(new Set());

  const intakePromptedRef =
    useRef(false);

  const [profile, setProfile] = useState(
    () => ({
      ...defaultProfile(),
      ...(readJson(PROFILE_KEY, null) || {}),
    })
  );

  const [snapshot, setSnapshotBase] =
    useState(() => {
      const savedHistory =
        readJson(HISTORY_KEY, []);

      const initialSnapshot =
        normalizeHealthSnapshot({
          ...defaultSnapshot(),
          ...(readJson(
            SNAPSHOT_KEY,
            null
          ) || {}),
        });

      const lifecycle =
        ensureCurrentHealthDay({
          snapshot: initialSnapshot,
          history:
            Array.isArray(savedHistory)
              ? savedHistory
              : [],
        });

      return normalizeHealthSnapshot(
        lifecycle.snapshot
      );
    });

  function setSnapshot(nextValue) {
    if (typeof nextValue === "function") {
      setSnapshotBase((previous) =>
        normalizeHealthSnapshot(
          nextValue(previous)
        )
      );

      return;
    }

    setSnapshotBase(
      normalizeHealthSnapshot(nextValue)
    );
  }

  const [workouts, setWorkouts] = useState(
    () => {
      const saved =
        readJson(WORKOUTS_KEY, null);

      if (
        Array.isArray(saved) &&
        saved.length
      ) {
        return saved.map((workout) => ({
          ...workout,
          exercises:
            Array.isArray(
              workout.exercises
            )
              ? workout.exercises
              : [],
        }));
      }

      return defaultWorkouts();
    }
  );

  const [history, setHistory] = useState(
    () => {
      const saved =
        readJson(HISTORY_KEY, []);

      const backup =
        getHealthHistoryBackup(owner);

      const recovery =
        mergeHealthHistory({
          localHistory:
            Array.isArray(saved)
              ? saved
              : [],
          cloudHistory:
            Array.isArray(backup)
              ? backup
              : [],
        });

      return recovery.history;
    }
  );

  const [
    progressLogs,
    setProgressLogs,
  ] = useState(() => {
    const saved =
      readJson(PROGRESS_KEY, []);

    return Array.isArray(saved)
      ? saved
      : [];
  });

  const [devices, setDevices] = useState(
    () => {
      const saved =
        readJson(DEVICE_KEY, null);

      return (
        Array.isArray(saved) &&
        saved.length
      )
        ? saved
        : defaultDevices();
    }
  );

  useEffect(() => {
    ensureHealthCoachingContext(profile,owner);
  }, [profile,owner]);

  useEffect(() => {
    document.body.dataset.syncworksModule =
      "health";

    return () => {
      if (
        document.body.dataset.syncworksModule ===
        "health"
      ) {
        delete document.body.dataset.syncworksModule;
      }
    };
  }, []);

  useEffect(() => {
    if (
      !hasHealthAccess ||
      !cloudLoaded ||
      drawer ||
      !profile?.health_intake_completed_at
    ) {
      return;
    }

    const storageKey =
      `syncworks_health_release_seen_${HEALTH_RELEASE_UPDATE_ID}`;

    let alreadySeen = false;

    try {
      alreadySeen =
        window.localStorage.getItem(
          storageKey
        ) === "true";
    } catch {
      alreadySeen = false;
    }

    if (!alreadySeen) {
      const timer = window.setTimeout(
        () => setReleaseUpdateOpen(true),
        450
      );

      return () =>
        window.clearTimeout(timer);
    }
  }, [
    hasHealthAccess,
    cloudLoaded,
    drawer,
    profile?.health_intake_completed_at,
  ]);

  function dismissReleaseUpdate() {
    const storageKey =
      `syncworks_health_release_seen_${HEALTH_RELEASE_UPDATE_ID}`;

    try {
      window.localStorage.setItem(
        storageKey,
        "true"
      );
    } catch {
      // Keep dismissal functional even when storage is unavailable.
    }

    setReleaseUpdateOpen(false);
  }

  function openReleaseInsights() {
    dismissReleaseUpdate();
    setHealthView("insights");
  }

  useEffect(() => {
    if (
      !hasHealthAccess ||
      intakePromptedRef.current ||
      profile?.health_intake_completed_at
    ) {
      return;
    }

    const hasStartingProfile =
      Boolean(profile?.weight) ||
      Boolean(profile?.height_ft) ||
      Boolean(profile?.height_in) ||
      Boolean(profile?.injuries) ||
      Boolean(profile?.surgeries) ||
      Boolean(profile?.heart_conditions) ||
      Boolean(profile?.health_conditions);

    intakePromptedRef.current = true;

    if (!hasStartingProfile) {
      setDrawer("profile-intake");
    }
  }, [
    hasHealthAccess,
    profile?.health_intake_completed_at,
    profile?.weight,
    profile?.height_ft,
    profile?.height_in,
    profile?.injuries,
    profile?.surgeries,
    profile?.heart_conditions,
    profile?.health_conditions,
  ]);

  useEffect(() => {
    function runDailyLifecycle() {
      setSnapshotBase((previous) => {
        const lifecycle =
          ensureCurrentHealthDay({
            snapshot: previous,
            history,
          });

        const next =
          normalizeHealthSnapshot(
            lifecycle.snapshot
          );

        const dailyCountChanged =
          Number(
            previous.daily_workout_count ||
              0
          ) !==
          Number(
            next.daily_workout_count || 0
          );

        const dailyCompletionChanged =
          !!previous.workout_completed_today !==
          !!next.workout_completed_today;

        if (
          !lifecycle.changed &&
          !dailyCountChanged &&
          !dailyCompletionChanged
        ) {
          return previous;
        }

        return next;
      });
    }

    runDailyLifecycle();

    const timer =
      window.setInterval(
        runDailyLifecycle,
        60 * 1000
      );

    function handleVisibilityChange() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        runDailyLifecycle();
      }
    }

    window.addEventListener(
      "focus",
      runDailyLifecycle
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearInterval(timer);

      window.removeEventListener(
        "focus",
        runDailyLifecycle
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [history]);

  useEffect(() => {
    setSnapshot((previous) => {
      if (
        Array.isArray(
          previous.week_plan
        ) &&
        previous.week_plan.length
      ) {
        return previous;
      }

      const starterPlan =
        buildStarterWeekPlan(workouts);

      return {
        ...previous,

        week_plan:
          starterPlan,

        planned_workouts:
          starterPlan.filter(
            (item) =>
              item.workout_name
          ).length,
      };
    });
  }, [workouts]);

  useEffect(() => {
    setSnapshotBase((previous) => {
      const lifecycle =
        ensureCurrentHealthWeek({
          snapshot: previous,
          history,
          workouts,
          autoCreate: false,
        });

      if (!lifecycle.changed) {
        return previous;
      }

      return normalizeHealthSnapshot(
        lifecycle.snapshot
      );
    });
  }, [history, workouts]);

  const syncedSnapshot = useMemo(() => {
    const weekPlan =
      normalizeWeekPlanForDashboard(
        snapshot.week_plan
      );

    const nextSession =
      findNextPlanned(weekPlan);

    return {
      ...snapshot,

      week_plan:
        weekPlan,

      workout:
        snapshot.workout ||
        "",

      goal:
        profile.primary_goal ||
        snapshot.goal ||
        "General fitness",

      equipment:
        snapshot.equipment ||
        profile.preferred_equipment ||
        "Bodyweight",

      weekly_completed:
        countWorkoutsThisWeek(
          history
        ),

      progress_count:
        progressLogs.length,

      planned_workouts:
        weekPlan.filter(
          (item) =>
            item?.workout_name
        ).length,

      device_status:
        devices.some(
          (item) =>
            item.status ===
            "Selected for Sync"
        )
          ? "Device selected"
          : "Manual tracking active",

      next_session_note:
        nextSession
          ? `${
              nextSession.day_label
            } | ${
              nextSession.time ||
              "Anytime"
            } | ${
              nextSession.workout_name
            }`
          : "",

      updated_at:
        new Date().toISOString(),
    };
  }, [
    snapshot,
    profile,
    history,
    progressLogs.length,
    devices,
  ]);

  useEffect(() => {
    writeJson(PROFILE_KEY, profile);
  }, [profile]);

  useEffect(() => {
    writeJson(
      SNAPSHOT_KEY,
      syncedSnapshot
    );
  }, [syncedSnapshot]);

  useEffect(() => {
    writeJson(
      WORKOUTS_KEY,
      workouts
    );
  }, [workouts]);

  useEffect(() => {
    writeJson(
      HISTORY_KEY,
      history
    );
  }, [history]);

  useEffect(() => {
    writeJson(
      PROGRESS_KEY,
      progressLogs
    );
  }, [progressLogs]);

  useEffect(() => {
    writeJson(
      DEVICE_KEY,
      devices
    );
  }, [devices]);

  useEffect(() => {
    let mounted = true;

    async function loadCloudProfile() {
      if (!hasHealthAccess) {
        setCloudLoaded(false);
        setSyncStatus("local");
        return;
      }

      setSyncStatus("loading");

      try {
        const data =
          await getCustomerHealthProfile(authToken);

        const workoutHistoryResponse =
          await loadCloudWorkoutHistory(authToken).catch((error) => {
            console.warn(
              "Health workout history recovery endpoint unavailable.",
              error
            );
            return null;
          });

        if (!mounted || getToken() !== authToken) return;

        skipNextCloudSaveRef.current =
          true;

        const persistedLocalHistory =
          readJson(HISTORY_KEY, history);

        const backupHistory =
          getHealthHistoryBackup(owner);

        const localHistory =
          Array.isArray(persistedLocalHistory) &&
          persistedLocalHistory.length
            ? persistedLocalHistory
            : Array.isArray(history) &&
              history.length
            ? history
            : backupHistory;

        backupHealthHistory(localHistory,owner);

        const endpointHistory =
          Array.isArray(workoutHistoryResponse?.results)
            ? workoutHistoryResponse.results
            : [];

        const profileHistory =
          Array.isArray(data?.history_json)
            ? data.history_json
            : [];

        const historyMerge =
          mergeHealthHistory({
            localHistory,
            cloudHistory: [
              ...endpointHistory,
              ...profileHistory,
            ],
            deletedIds: data?.snapshot_json?._deleted_workout_ids,
          });

        const cloudHistory =
          historyMerge.history;

        if (
          hasObjectData(
            data?.profile_json
          )
        ) {
          setProfile((previous) => ({
            ...defaultProfile(),
            ...previous,
            ...data.profile_json,
          }));
        }

        if (
          hasObjectData(
            data?.snapshot_json
          )
        ) {
          setSnapshotBase(
            (previous) => {
              const mergedSnapshot =
                normalizeHealthSnapshot({
                  ...defaultSnapshot(),
                  ...previous,
                  ...data.snapshot_json,
                });

              const lifecycle =
                ensureCurrentHealthDay({
                  snapshot:
                    mergedSnapshot,

                  history:
                    cloudHistory,
                });

              return normalizeHealthSnapshot(
                lifecycle.snapshot
              );
            }
          );
        } else {
          setSnapshotBase(
            (previous) => {
              const lifecycle =
                ensureCurrentHealthDay({
                  snapshot: previous,
                  history: cloudHistory,
                });

              return normalizeHealthSnapshot(
                lifecycle.snapshot
              );
            }
          );
        }

        if (
          hasArrayData(
            data?.workouts_json
          )
        ) {
          setWorkouts(
            data.workouts_json.map(
              (workout) => ({
                ...workout,

                exercises:
                  Array.isArray(
                    workout.exercises
                  )
                    ? workout.exercises
                    : [],
              })
            )
          );
        }

        setHistory(previous=>mergeHealthHistory({localHistory:[...(Array.isArray(previous)?previous:[]),...localHistory],cloudHistory:[...endpointHistory,...profileHistory],deletedIds:data?.snapshot_json?._deleted_workout_ids}).history);

        const recoveredExerciseMemory =
          buildExerciseMemoryFromHistory(
            cloudHistory,
            readExerciseMemory(owner)
          );
        writeExerciseMemory(recoveredExerciseMemory,owner);

        // The history-state persistence effect writes the merged owner-scoped result.

        if (
          historyMerge.report.local_preserved
        ) {
          console.info(
            "Health history recovery preserved local workouts because cloud history was empty.",
            historyMerge.report
          );
        } else if (
          historyMerge.report.duplicates_merged > 0 ||
          historyMerge.report.final_count !==
            historyMerge.report.cloud_count
        ) {
          console.info(
            "Health history recovery merged local and cloud workouts.",
            historyMerge.report
          );
        }

        if (
          Array.isArray(
            data?.progress_json
          )
        ) {
          setProgressLogs(
            data.progress_json
          );
        }

        if (
          hasArrayData(
            data?.devices_json
          )
        ) {
          setDevices(
            data.devices_json
          );
        }

        setCloudLoaded(true);
        setSyncStatus("saved");
      } catch (error) {
        console.error(
          "Failed to load customer health cloud profile",
          error
        );

        if (!mounted) return;

        setCloudLoaded(false);
        setSyncStatus("error");
      }
    }

    loadCloudProfile();

    return () => {
      mounted = false;
    };
  }, [hasHealthAccess]);

  useEffect(() => {
    if (
      !hasHealthAccess ||
      !cloudLoaded
    ) {
      return undefined;
    }

    if (
      skipNextCloudSaveRef.current
    ) {
      skipNextCloudSaveRef.current =
        false;

      return undefined;
    }

    const timer =
      window.setTimeout(
        async () => {
          if (!authToken || getToken() !== authToken) return;
          setSyncStatus("syncing");

          try {
            await patchCustomerHealthProfile(
              {
                profile_json:
                  profile,

                snapshot_json:
                  syncedSnapshot,

                workouts_json:
                  workouts,

                history_json:
                  history,

                progress_json:
                  progressLogs,

                devices_json:
                  devices,
              }, authToken
            );

            setSyncStatus("saved");
          } catch (error) {
            console.error(
              "Failed to save customer health cloud profile",
              error
            );

            setSyncStatus("error");
          }
        },
        900
      );

    return () =>
      window.clearTimeout(timer);
  }, [
    hasHealthAccess,
    cloudLoaded,
    profile,
    syncedSnapshot,
    workouts,
    history,
    progressLogs,
    devices,
  ]);

  useEffect(() => {
    if (!hasHealthAccess) {
      return;
    }

    const achievements =
      buildHealthAchievements({
        profile,
        snapshot:
          syncedSnapshot,
        history,
        progressLogs,
      });

    for (
      const item of
      achievements.achieved
    ) {
      if (
        !achievedMilestoneIdsRef.current.has(
          item.id
        )
      ) {
        achievedMilestoneIdsRef.current.add(
          item.id
        );

        const seenKey =
          `sw_health_milestone_seen_${item.id}_${todayYmd()}`;

        const seenToday =
          localStorage.getItem(
            seenKey
          );

        if (!seenToday) {
          localStorage.setItem(
            seenKey,
            "1"
          );

          setCelebration({
            title:
              `${item.icon} ${item.label}`,

            subtitle:
              item.description,
          });

          break;
        }
      }
    }

    for (
      const item of
      achievements.achieved
    ) {
      achievedMilestoneIdsRef.current.add(
        item.id
      );
    }
  }, [
    hasHealthAccess,
    profile,
    syncedSnapshot,
    history,
    progressLogs,
  ]);

  async function handleRedeemHealthCode(
    code
  ) {
    const cleanCode = String(
      code || ""
    )
      .trim()
      .toUpperCase();

    setRedeemError("");
    setRedeemSuccess("");

    if (!cleanCode) {
      setRedeemError(
        "Enter a Health & Fitness access code."
      );
      return;
    }

    setRedeemingCode(true);

    try {
      const result =
        await redeemHealthAccessCode(
          cleanCode
        );

      setRedeemSuccess(
        result?.detail ||
          "Health & Fitness has been unlocked."
      );

      await refreshEntitlements();
    } catch (error) {
      setRedeemError(
        getApiErrorMessage(
          error,
          "Unable to redeem this access code."
        )
      );
    } finally {
      setRedeemingCode(false);
    }
  }

  function addExerciseFromLibrary(
    exercise
  ) {
    setWorkouts((previous) => {
      const targetId =
        snapshot.today_workout_id ||
        previous[0]?.id;

      if (!targetId) {
        return [
          {
            id:
              uid("w"),

            name:
              "Custom Workout",

            duration:
              "30",

            focus:
              exercise.group,

            status:
              "Planned",

            exercises: [
              {
                name:
                  exercise.name,

                sets:
                  "3",

                reps:
                  "10",

                weight:
                  "",

                rest:
                  "60 sec",

                notes:
                  `Focus: ${exercise.feel}`,

                difficulty:
                  "Medium",

                pain:
                  "0",
              },
            ],
          },
        ];
      }

      return previous.map(
        (workout) => {
          if (
            workout.id !== targetId
          ) {
            return workout;
          }

          return {
            ...workout,

            exercises: [
              ...(workout.exercises ||
                []),

              {
                name:
                  exercise.name,

                sets:
                  "3",

                reps:
                  "10",

                weight:
                  "",

                rest:
                  "60 sec",

                notes:
                  `Focus: ${exercise.feel}`,

                difficulty:
                  "Medium",

                pain:
                  "0",
              },
            ],
          };
        }
      );
    });

    setDrawer("workout");
  }

  function openQuestionnaireFromCoach() {
    setDrawer("questionnaire");
  }

  function getMealTotalsForDate(
    logs,
    ymd
  ) {
    return (
      Array.isArray(logs) ? logs : []
    )
      .filter(
        (item) =>
          item?.type === "meal" &&
          item?.ymd === ymd
      )
      .reduce(
        (totals, meal) => ({
          calories:
            totals.calories +
            Number(
              meal?.calories ??
                meal?.value ??
                0
            ),
          protein:
            totals.protein +
            Number(
              meal?.protein ??
                meal?.secondary ??
                0
            ),
          carbs:
            totals.carbs +
            Number(meal?.carbs || 0),
          fat:
            totals.fat +
            Number(meal?.fat || 0),
        }),
        {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
        }
      );
  }

  function syncTodayNutritionFromLogs(
    logs
  ) {
    const totals =
      getMealTotalsForDate(
        logs,
        todayYmd()
      );

    setSnapshot((previous) => ({
      ...previous,
      calories: totals.calories,
      protein_today: totals.protein,
      carbs_today: totals.carbs,
      fat_today: totals.fat,
      last_quick_log_at:
        new Date().toISOString(),
    }));
  }

  function handleNutritionMealSave(
    entry = {}
  ) {
    const ymd =
      entry?.ymd || todayYmd();

    const createdAt =
      new Date().toISOString();

    const mealEntry = {
      id:
        entry?.replace_id ||
        uid("health-meal"),
      type: "meal",
      ymd,
      value:
        Number(entry?.value || 0),
      secondary:
        Number(entry?.secondary || 0),
      note: entry?.note || "",
      description:
        entry?.note || "",
      calories:
        Number(entry?.value || 0),
      protein:
        Number(entry?.secondary || 0),
      carbs:
        Number(entry?.carbs || 0),
      fat:
        Number(entry?.fat || 0),
      estimate_items:
        Array.isArray(
          entry?.estimate_items
        )
          ? entry.estimate_items
          : [],
      estimate_confidence:
        entry?.estimate_confidence ||
        "",
      source:
        entry?.source ||
        "nutrition_manual",
      created_at: createdAt,
      updated_at: createdAt,
    };

    setProgressLogs((previous) => {
      const safePrevious =
        Array.isArray(previous)
          ? previous
          : [];

      const withoutEdited =
        entry?.replace_id
          ? safePrevious.filter(
              (item) =>
                item?.id !==
                entry.replace_id
            )
          : safePrevious;

      const nextLogs = [
        ...withoutEdited,
        mealEntry,
      ];

      syncTodayNutritionFromLogs(
        nextLogs
      );

      return nextLogs;
    });

    setNutritionDraft(null);
  }

  function handleDeleteNutritionMeal(
    meal
  ) {
    if (!meal?.id) return;

    setProgressLogs((previous) => {
      const nextLogs = (
        Array.isArray(previous)
          ? previous
          : []
      ).filter(
        (item) =>
          item?.id !== meal.id
      );

      syncTodayNutritionFromLogs(
        nextLogs
      );

      return nextLogs;
    });
  }

  function handleReuseNutritionMeal(
    meal
  ) {
    if (!meal) return;

    handleNutritionMealSave({
      ymd: todayYmd(),
      note:
        meal.description ||
        meal.note ||
        "Reused meal",
      value:
        meal.calories ??
        meal.value ??
        0,
      secondary:
        meal.protein ??
        meal.secondary ??
        0,
      carbs: meal.carbs || 0,
      fat: meal.fat || 0,
      estimate_items:
        meal.estimate_items || [],
      estimate_confidence:
        meal.estimate_confidence ||
        "reused",
      source:
        "nutrition_reused_meal",
    });
  }

  function openNutritionCoach(
    meal = null
  ) {
    setNutritionDraft(meal);
    setDrawer("nutrition-coach");
  }

  function handleQuickLogSave(entry = {}) {
    const type = String(entry?.type || "");
    const ymd = entry?.ymd || todayYmd();
    const isToday = ymd === todayYmd();
    const numericValue = Number(
      String(entry?.value ?? "").replace(/[^\d.-]/g, "")
    ) || 0;
    const secondaryValue = Number(
      String(entry?.secondary ?? "").replace(/[^\d.-]/g, "")
    ) || 0;
    const createdAt = new Date().toISOString();

    const logEntry = {
      id: uid(`health-${type || "log"}`),
      type,
      ymd,
      value: numericValue,
      secondary: secondaryValue,
      note: entry?.note || "",
      bmi: entry?.bmi || "",
      created_at: createdAt,
      source: "manual_quick_log",
    };

    if (type === "meal") {
      logEntry.description = entry?.note || "";
      logEntry.calories = numericValue;
      logEntry.protein = secondaryValue;
      logEntry.carbs = Number(entry?.carbs || 0);
      logEntry.fat = Number(entry?.fat || 0);
      logEntry.fiber = Number(entry?.fiber || 0);
      logEntry.sugar = Number(entry?.sugar || 0);
      logEntry.estimate_items = Array.isArray(
        entry?.estimate_items
      )
        ? entry.estimate_items
        : [];
      logEntry.estimate_confidence =
        entry?.estimate_confidence || "";
      logEntry.source =
        entry?.source || logEntry.source;
    }

    setProgressLogs((previous) => [
      ...(Array.isArray(previous) ? previous : []),
      logEntry,
    ]);

    if (type === "weight") {
      setProfile((previous) => ({
        ...previous,
        weight: numericValue || previous?.weight || "",
        bmi: entry?.bmi || previous?.bmi || "",
        bmi_source: entry?.bmi
          ? "calculated"
          : previous?.bmi_source || "",
        updated_at: createdAt,
      }));
    }

    if (isToday) {
      setSnapshot((previous) => {
        const next = {
          ...previous,
          last_quick_log_at: createdAt,
        };

        if (type === "weight") {
          next.weight = numericValue;
          next.bmi = entry?.bmi || previous?.bmi || "";
        }

        if (type === "steps") {
          next.steps = numericValue;
        }

        if (type === "water") {
          next.water =
            Number(previous?.water || 0) + numericValue;
        }

        if (type === "protein") {
          next.protein_today =
            Number(previous?.protein_today || 0) +
            numericValue;
        }

        if (type === "calories") {
          next.calories =
            Number(previous?.calories || 0) + numericValue;
        }

        if (type === "sleep") {
          next.last_sleep_hours = numericValue;
          next.sleep_hours = numericValue;
        }

        if (type === "readiness") {
          next.readiness = entry?.value || "Good";
          next.pain_score = secondaryValue;
        }

        if (type === "meal") {
          next.calories =
            Number(previous?.calories || 0) + numericValue;
          next.protein_today =
            Number(previous?.protein_today || 0) +
            secondaryValue;
          next.carbs_today =
            Number(previous?.carbs_today || 0) +
            Number(entry?.carbs || 0);
          next.fat_today =
            Number(previous?.fat_today || 0) +
            Number(entry?.fat || 0);
          next.fiber_today =
            Number(previous?.fiber_today || 0) +
            Number(entry?.fiber || 0);
          next.sugar_today =
            Number(previous?.sugar_today || 0) +
            Number(entry?.sugar || 0);
          next.last_meal_description =
            entry?.note || previous?.last_meal_description || "";
        }

        next.daily_history =
          mergeDailyMetricEntry(
            previous?.daily_history,
            logEntry,
            next
          );

        next.daily_metric_intelligence =
          buildDailyMetricIntelligence({
            snapshot: next,
          });

        next.last_daily_metric_update_at =
          createdAt;

        return next;
      });
    } else {
      setSnapshot((previous) => {
        const next = {
          ...previous,
          daily_history:
            mergeDailyMetricEntry(
              previous?.daily_history,
              logEntry,
              previous
            ),
          last_daily_metric_update_at:
            createdAt,
        };

        next.daily_metric_intelligence =
          buildDailyMetricIntelligence({
            snapshot: next,
          });

        return next;
      });
    }

    setQuickLogType("");
  }

  async function saveReportedPastWorkout(payload) {
    if(!hasHealthAccess||!resumeOwner||getToken()!==authToken)throw new Error("Sign back in before recording history.");
    const receipt=await saveManualHealthWorkout(payload,authToken);
    if(getToken()!==authToken)throw new Error("Signed-in account changed.");
    const record=receipt?.session;
    if(!receipt?.saved||!matchesManualHistoryReceipt(record,payload))throw new Error("The exact workout receipt could not be verified. Check History before retrying.");
    skipNextCloudSaveRef.current=true;
    setHistory(previous=>[record,...(Array.isArray(previous)?previous:[]).filter(row=>(row?.session?.id||row?.id)!==record.id)]);
    // A write receipt alone is not enough: verify a fresh dedicated History read before claiming saved and verified.
    let fresh;try{fresh=await loadCloudWorkoutHistory(authToken);}catch{throw new Error("The save receipt was received, but fresh History could not be verified. Do not submit again; reopen History. ");}
    if(getToken()!==authToken)throw new Error("Signed-in account changed.");
    const saved=(Array.isArray(fresh?.results)?fresh.results:[]).map(row=>row?.session||row).find(row=>row?.id===record.id);
    if(!saved?.server_saved_at||!matchesManualHistoryReceipt(saved,payload))throw new Error("The save receipt was received, but fresh History could not be verified. Do not submit again; reopen History.");
    skipNextCloudSaveRef.current=true;
    setHistory(previous=>mergeHealthHistory({localHistory:previous,cloudHistory:fresh.results}).history);
    return receipt;
  }

  function openOwnWorkout() {
    if(!hasHealthAccess || !resumeOwner || getToken()!==authToken)return;
    ++openWorkoutAttempt.current;openWorkoutBusy.current=false;
    setOpenWorkoutCheck({status:"idle",message:"",resume:null});setDrawer("open-workout");
  }
  function closeOwnWorkout() {
    ++openWorkoutAttempt.current;openWorkoutBusy.current=false;setDrawer("");
  }
  async function chooseOpenWorkout(exercise) {
    if(openWorkoutBusy.current||!hasHealthAccess||!resumeOwner||getToken()!==authToken)return;
    const now=new Date(),item=buildOpenWorkoutItem({exercise,id:uid("open-workout"),ymd:todayYmd(),time:now.toTimeString().slice(0,5),dayLabel:now.toLocaleDateString(undefined,{weekday:"short"})});
    if(!item)return;
    const attempt=++openWorkoutAttempt.current;openWorkoutBusy.current=true;
    setOpenWorkoutCheck({status:"checking",message:"Checking for an unfinished workout…",resume:null});
    try {
      const cloudResponse=await getHealthActiveWorkout(authToken);
      if(attempt!==openWorkoutAttempt.current||getToken()!==authToken)return;
      let localMarker=null;try{localMarker=readActiveWorkoutMarker(window.localStorage,resumeOwner);}catch{}
      const decision=decideOpenWorkoutLaunch({localMarker,cloudResponse});
      if(decision.kind==="conflict"){setOpenWorkoutCheck({status:"blocked",message:"Two unfinished workouts were found across this device and SYNC Cloud. Neither was changed. Resolve the existing workout before starting a new one.",resume:null});return;}
      if(decision.kind==="resume"){setOpenWorkoutCheck({status:"blocked",message:"You have an unfinished workout. Resume it first; nothing has been replaced.",resume:decision.plannerItem});return;}
      if(decision.kind!=="start"){setOpenWorkoutCheck({status:"blocked",message:"Unable to confirm the existing workout state. Try again before starting another.",resume:null});return;}
      setActivePlannerItem(item);setHealthView("home");setDrawer("active-workout");
    } catch {
      if(attempt===openWorkoutAttempt.current && getToken()===authToken)setOpenWorkoutCheck({status:"blocked",message:"Could not check SYNC Cloud. Your existing workout is unchanged. Try again when connected.",resume:null});
    } finally {if(attempt===openWorkoutAttempt.current)openWorkoutBusy.current=false;}
  }
  function resumeFromOpenWorkout() {
    if(!openWorkoutCheck.resume || getToken()!==authToken)return;
    ++openWorkoutAttempt.current;setActivePlannerItem(openWorkoutCheck.resume);setHealthView("home");setDrawer("active-workout");
  }

  function handleDashboardOpen(target) {
    if(target==="open-workout"){openOwnWorkout();return;}
    if (target === "quick-log") {
      setDrawer("");
      setQuickLogType("menu");
      return;
    }

    if (target === "nutrition-coach") {
      setQuickLogType("");
      setNutritionDraft(null);
      setDrawer("nutrition-coach");
      return;
    }

    if (target === "home") {
      setHealthView("home");
      setDrawer("");
      return;
    }

    if (target === "insights") {
      setHealthView("insights");
      setDrawer("");
      return;
    }

    const routeMap = {
      profile: "profile-intake",
      "profile-intake": "profile-intake",
      goals: "goal-center",
      "goal-center": "goal-center",
      questionnaire: "questionnaire",
      "my-workouts": "workout",
      "workout-history": "workout-history",
      history: "workout-history",
      "build-workout": "workout",
      "plan-today": "plan-today",
      "train-muscle": "library",
      "muscle-map": "library",
      "exercise-library": "library",
      library: "library",
      progress: "progress",
      planner: "planner",
      "coach-chat": "coach-chat",
      nutrition: "nutrition-dashboard",
      "nutrition-dashboard":
        "nutrition-dashboard",
      "nutrition-goals":
        "nutrition-goals",
      "meal-planner":
        "meal-planner",
      "ai-coach-upgrade":
        "ai-coach-upgrade",
      "nutrition-coach":
        "nutrition-coach",
      cardio: "cardio-player",
      "cardio-player": "cardio-player",
    };

    setDrawer(routeMap[target] || target || "");
  }

  const shortcutLocation=useLocation();
  const openedShortcut=useRef("");
  useEffect(()=>{
    if(!phoneMode||!hasHealthAccess||!resumeOwner||getToken()!==authToken)return;
    const focus=new URLSearchParams(shortcutLocation.search).get("focus");
    if(!["workout","nutrition"].includes(focus))return;
    const key=resumeOwner+":"+shortcutLocation.key+":"+focus;
    if(openedShortcut.current===key)return;
    openedShortcut.current=key;
    handleDashboardOpen(focus==="nutrition"?"nutrition":"my-workouts");
  },[phoneMode,hasHealthAccess,resumeOwner,authToken,shortcutLocation.key,shortcutLocation.search]);

  function resolveMissedWorkout(
    workout,
    action
  ) {
    if (!workout?.id || !action) return;

    const resolvedAt =
      new Date().toISOString();

    if (action === "today") {
      const todayItem = {
        ...workout,
        id: uid("moved-workout"),
        ymd: todayYmd(),
        day_label:
          new Date().toLocaleDateString(
            undefined,
            { weekday: "short" }
          ),
        time:
          new Date()
            .toTimeString()
            .slice(0, 5),
        status: "Planned",
        original_workout_id:
          workout.id,
        original_ymd:
          workout.ymd,
        moved_to_today_at:
          resolvedAt,
      };

      setSnapshot((previous) => ({
        ...previous,
        week_plan: [
          ...(
            Array.isArray(previous.week_plan)
              ? previous.week_plan.map((item) =>
                  item?.id === workout.id
                    ? {
                        ...item,
                        status: "Rescheduled",
                        rescheduled_at:
                          resolvedAt,
                        rescheduled_to:
                          todayItem.ymd,
                      }
                    : item
                )
              : []
          ),
          todayItem,
        ],
        last_workout_resolution: {
          action: "today",
          workout_id: workout.id,
          resolved_at: resolvedAt,
        },
        updated_at: resolvedAt,
      }));

      startPlannerWorkout(todayItem);
      return;
    }

    const statusByAction = {
      completed: "Completed",
      skipped: "Skipped",
      reschedule: "Rescheduled",
    };

    const nextStatus =
      statusByAction[action];

    if (!nextStatus) return;

    setSnapshot((previous) => {
      const adherenceEvent = {
        id: uid("workout-adherence"),
        workout_id: workout.id,
        workout_name:
          workout.workout_name ||
          workout.name ||
          "Workout",
        original_ymd:
          workout.ymd || "",
        action,
        status: nextStatus,
        created_at: resolvedAt,
        source:
          "missed_workout_resolution",
      };

      return {
        ...previous,
        week_plan:
          Array.isArray(previous.week_plan)
            ? previous.week_plan.map((item) =>
                item?.id === workout.id
                  ? {
                      ...item,
                      status: nextStatus,
                      resolved_at:
                        resolvedAt,
                      completed_at:
                        action === "completed"
                          ? resolvedAt
                          : item.completed_at,
                      skipped_at:
                        action === "skipped"
                          ? resolvedAt
                          : item.skipped_at,
                      rescheduled_at:
                        action === "reschedule"
                          ? resolvedAt
                          : item.rescheduled_at,
                    }
                  : item
              )
            : [],
        workout_adherence_log: [
          adherenceEvent,
          ...(
            Array.isArray(
              previous.workout_adherence_log
            )
              ? previous.workout_adherence_log
              : []
          ),
        ].slice(0, 100),
        skipped_workout_count:
          action === "skipped"
            ? Number(
                previous.skipped_workout_count ||
                0
              ) + 1
            : Number(
                previous.skipped_workout_count ||
                0
              ),
        last_workout_resolution:
          adherenceEvent,
        updated_at:
          resolvedAt,
      };
    });

    if (action === "reschedule") {
      setDrawer("planner");
    }
  }

  function buildCurrentWeek(mode = "adaptive") {
    setSnapshotBase((previous) => {
      const hasCurrentPlan =
        Array.isArray(previous.week_plan) &&
        previous.week_plan.length > 0;

      const hasArchivedPlan =
        Array.isArray(
          previous?.last_archived_week?.week_plan
        ) &&
        previous.last_archived_week.week_plan.length > 0;

      const sourceSnapshot =
        hasCurrentPlan || hasArchivedPlan
          ? previous
          : {
              ...previous,
              week_plan:
                buildStarterWeekPlan(workouts),
            };

      const result =
        createNextWeekFromSnapshot({
          snapshot: sourceSnapshot,
          history,
          workouts,
          mode,
        });

      return normalizeHealthSnapshot(
        result.snapshot
      );
    });

    setDrawer("planner");
  }

  function handleBuildAiWeeklyPlan(intakeProfile=profile) {
    // Completing onboarding supplies preferences; it is not calendar approval.
    setIntakePlanRequest({id:uid("review-plan"),profile:intakeProfile});
    setDrawer("");
    window.setTimeout(()=>setDrawer("coach-chat"),0);
    return true;
  }

  function handleBuildNextWeek() {
    buildCurrentWeek("adaptive");
  }

  function handleRepeatLastWeek() {
    buildCurrentWeek("repeat");
  }

  function resumeSavedWorkout() {
    try {
      const marker = readActiveWorkoutMarker(localStorage, resumeOwner);
      if (!marker) return;
      setActivePlannerItem(marker.plannerItem);
      setHealthView("home");
      setDrawer("active-workout");
    } catch {}
  }

  useEffect(() => {
    if (!hasHealthAccess || !resumeOwner) return;
    const resume = () => resumeSavedWorkout();
    window.addEventListener("syncfit:resume", resume);
    if (new URLSearchParams(window.location.search).get("resume") === "1") resume();
    return () => window.removeEventListener("syncfit:resume", resume);
  }, [hasHealthAccess, resumeOwner]);

  function startPlannerWorkout(
    plannerItem
  ) {
    if (!plannerItem) return;
    if(plannerItem.resume_existing_active_workout && plannerItem.source==="user_led_workout" && getToken()===authToken){setActivePlannerItem(plannerItem);setDrawer("active-workout");return;}

    const blockedStatuses = [
      "Completed",
      "Skipped",
      "Rescheduled",
    ];

    if (
      blockedStatuses.includes(
        String(plannerItem.status || "")
      )
    ) {
      return;
    }

    const currentPlannerItem = (
      Array.isArray(syncedSnapshot?.week_plan)
        ? syncedSnapshot.week_plan
        : []
    ).find(
      (item) => item?.id === plannerItem.id
    );

    if (
      currentPlannerItem &&
      blockedStatuses.includes(
        String(currentPlannerItem.status || "")
      )
    ) {
      return;
    }

    const mergedPlannerItem = {
      ...plannerItem,
      ...(currentPlannerItem || {}),
    };

    const hasEmbeddedExercises =
      Array.isArray(mergedPlannerItem.exercises) &&
      mergedPlannerItem.exercises.length > 0;

    const matchingWorkout = !hasEmbeddedExercises
      ? (Array.isArray(workouts) ? workouts : []).find((item) => {
          const itemName = String(item?.workout_name || item?.name || item?.title || "").trim().toLowerCase();
          const plannerName = String(mergedPlannerItem?.workout_name || mergedPlannerItem?.name || mergedPlannerItem?.title || "").trim().toLowerCase();
          return (
            (mergedPlannerItem?.workout_id && item?.id === mergedPlannerItem.workout_id) ||
            (plannerName && itemName === plannerName)
          );
        })
      : null;

    let resolvedPlannerItem = hasEmbeddedExercises
      ? mergedPlannerItem
      : matchingWorkout && Array.isArray(matchingWorkout.exercises) && matchingWorkout.exercises.length
      ? {
          ...matchingWorkout,
          ...mergedPlannerItem,
          exercises: matchingWorkout.exercises,
          workout_id: mergedPlannerItem.workout_id || matchingWorkout.id || "",
          source: mergedPlannerItem.source || matchingWorkout.source || "planned_workout",
        }
      : mergedPlannerItem;

    if (!Array.isArray(resolvedPlannerItem.exercises) || !resolvedPlannerItem.exercises.length) {
      const fallbackPlan = buildAdaptiveWorkout({
        history,
        snapshot: syncedSnapshot,
        profile,
        mode: "recommended",
      });

      if (Array.isArray(fallbackPlan?.exercises) && fallbackPlan.exercises.length) {
        resolvedPlannerItem = {
          ...resolvedPlannerItem,
          exercises: fallbackPlan.exercises,
          requested_focus: resolvedPlannerItem.requested_focus || fallbackPlan.focus || "",
          adaptive_focus: fallbackPlan.focus || resolvedPlannerItem.adaptive_focus || "",
          adaptive_reason: "Restored missing exercise details from your current Health plan context.",
          source: resolvedPlannerItem.source || "planner_rehydrated",
        };
      }
    }

    if (!Array.isArray(resolvedPlannerItem.exercises) || !resolvedPlannerItem.exercises.length) {
      setDrawer("plan-today");
      return;
    }

    const directStartLocation =
      resolvedPlannerItem.workout_location_name ||
      resolvedPlannerItem.requested_location ||
      syncedSnapshot?.training_location ||
      profile?.training_location ||
      "";

    const directStartItem = {
      ...resolvedPlannerItem,
      workout_location_name: directStartLocation,
      requested_location:
        resolvedPlannerItem.requested_location || directStartLocation,
      planned_date:
        resolvedPlannerItem.planned_date ||
        resolvedPlannerItem.ymd ||
        todayYmd(),
      launch_mode: "direct_mobile_start",
      launch_started_at: new Date().toISOString(),
      pre_workout_check_in: {
        ...(resolvedPlannerItem.pre_workout_check_in || {}),
        readiness:
          resolvedPlannerItem.pre_workout_check_in?.readiness ||
          syncedSnapshot?.readiness ||
          "",
        energy:
          resolvedPlannerItem.pre_workout_check_in?.energy ||
          syncedSnapshot?.energy ||
          "",
        completed_at:
          resolvedPlannerItem.pre_workout_check_in?.completed_at ||
          new Date().toISOString(),
        source: "direct_start_defaults",
      },
    };

    setActivePlannerItem(directStartItem);

    setSnapshot((previous) => ({
      ...previous,
      today_workout_id: plannerItem.id || "",
      workout:
        plannerItem.workout_name ||
        plannerItem.name ||
        previous.workout ||
        "",
      training_location:
        directStartLocation || previous.training_location || "",
      updated_at: new Date().toISOString(),
    }));

    // The Home Start Workout action is the commitment point. Do not make
    // the athlete pass through location, check-in, and another Start page.
    // Location / soreness / equipment changes remain available inside Workout Mode.
    setDrawer("active-workout");
  }

  function startAdaptiveWorkout(
    plan
  ) {
    if (
      !plan ||
      !Array.isArray(plan.exercises) ||
      !plan.exercises.length
    ) {
      return;
    }

    const now = new Date();

    setActivePlannerItem({
      id: uid("adaptive-workout"),
      workout_id: "",
      workout_name:
        plan.title ||
        "Adaptive Workout",
      title:
        plan.title ||
        "Adaptive Workout",
      name:
        plan.title ||
        "Adaptive Workout",
      ymd: todayYmd(),
      day_label:
        now.toLocaleDateString(
          undefined,
          { weekday: "short" }
        ),
      time:
        now.toTimeString().slice(0, 5),
      status: "Planned",
      source: "adaptive_generator",
      requested_location:
        plan.requested_location || "",
      requested_duration_minutes:
        plan.requested_duration_minutes || "",
      requested_focus:
        plan.requested_focus || "",
      requested_home_equipment:
        Array.isArray(
          plan.requested_home_equipment
        )
          ? plan.requested_home_equipment
          : [],
      requested_mobility_focus:
        plan.requested_mobility_focus || "",
      recovery_status:
        plan.recovery || "",
      adaptive_focus:
        plan.focus || "",
      adaptive_reason:
        plan.reason || "",
      exercises:
        plan.exercises.map(
          (exercise, index) => ({
            ...exercise,
            id:
              exercise.id ||
              uid(
                `adaptive-exercise-${
                  index + 1
                }`
              ),
            name:
              exercise.name ||
              `Exercise ${index + 1}`,
            sets:
              exercise.planned_sets ||
              exercise.sets ||
              "3",
            reps:
              exercise.planned_reps ||
              exercise.reps ||
              "10",
            rest_seconds:
              Number(
                exercise.rest_seconds ||
                60
              ),
            notes:
              exercise.notes ||
              exercise.feel ||
              "",
            source:
              "adaptive_generator",
          })
        ),
    });

    setDrawer("workout-location");
  }

  function startAlwaysReadyWorkout() {
    const plan = buildAdaptiveWorkout({
      history,
      snapshot: syncedSnapshot,
      profile,
      mode: "recommended",
    });

    startAdaptiveWorkout(plan);
  }

  function planWorkoutForToday(plan) {
    if (
      !plan ||
      !Array.isArray(plan.exercises) ||
      !plan.exercises.length
    ) {
      return;
    }

    const now = new Date();

    const plannerItem = {
      id: uid("today-plan"),
      workout_id: "",
      workout_name:
        plan.title || "Adaptive Workout",
      title:
        plan.title || "Adaptive Workout",
      name:
        plan.title || "Adaptive Workout",
      ymd: todayYmd(),
      day_label:
        now.toLocaleDateString(
          undefined,
          { weekday: "short" }
        ),
      time:
        now.toTimeString().slice(0, 5),
      status: "Planned",
      source: "plan_today",
      requested_location:
        plan.requested_location || "",
      requested_duration_minutes:
        plan.requested_duration_minutes || "",
      requested_focus:
        plan.requested_focus || "",
      requested_home_equipment:
        Array.isArray(
          plan.requested_home_equipment
        )
          ? plan.requested_home_equipment
          : [],
      requested_mobility_focus:
        plan.requested_mobility_focus || "",
      recovery_status:
        plan.recovery || "",
      adaptive_focus:
        plan.focus || "",
      adaptive_reason:
        plan.reason || "",
      exercises:
        plan.exercises.map(
          (exercise, index) => ({
            ...exercise,
            id:
              exercise.id ||
              uid(
                `today-exercise-${index + 1}`
              ),
            name:
              exercise.name ||
              `Exercise ${index + 1}`,
            sets:
              exercise.planned_sets ||
              exercise.sets ||
              "3",
            reps:
              exercise.planned_reps ||
              exercise.reps ||
              "10",
            rest_seconds:
              Number(
                exercise.rest_seconds ||
                60
              ),
          })
        ),
    };

    setSnapshot((previous) => ({
      ...previous,
      today_workout_id:
        plannerItem.id,
      workout:
        plannerItem.workout_name,
      training_location:
        plan.requested_location ||
        previous.training_location ||
        "",
      home_equipment:
        plan.requested_location === "Home"
          ? (
              Array.isArray(
                plan.requested_home_equipment
              )
                ? plan.requested_home_equipment
                : []
            )
          : (
              Array.isArray(previous.home_equipment)
                ? previous.home_equipment
                : []
            ),
      last_mobility_focus:
        plan.requested_mobility_focus ||
        previous.last_mobility_focus ||
        "",
      week_plan: [
        ...(
          Array.isArray(previous.week_plan)
            ? previous.week_plan
            : []
        ),
        plannerItem,
      ],
      updated_at:
        new Date().toISOString(),
    }));

    setDrawer("");
    return plannerItem;
  }

  function planAndStartWorkout(plan) {
    const plannerItem = planWorkoutForToday(plan);
    if (plannerItem) {
      setActivePlannerItem(plannerItem);
      setDrawer("pre-workout");
    }
  }
  function confirmPreWorkout(
    checkIn = {}
  ) {
    if (!activePlannerItem) return;

    const soreAreas = Array.isArray(checkIn.sore_areas)
      ? checkIn.sore_areas
      : [];
    const painAreas = Array.isArray(checkIn.preworkout_pain_areas)
      ? checkIn.preworkout_pain_areas
      : [];
    const painSeverity = checkIn.preworkout_pain_severity || "None";
    const protectedPainAreas = checkIn.avoid_pain_areas ? painAreas : [];

    let nextPlannerItem = {
      ...activePlannerItem,
      original_workout_name:
        activePlannerItem.original_workout_name ||
        activePlannerItem.workout_name ||
        activePlannerItem.title ||
        activePlannerItem.name ||
        "",
      planned_date:
        activePlannerItem.planned_date ||
        activePlannerItem.ymd ||
        "",
      scientific_title:
        checkIn.scientific_title ||
        activePlannerItem.scientific_title ||
        activePlannerItem.workout_name ||
        "",
      training_category:
        checkIn.training_category ||
        activePlannerItem.training_category ||
        "",
      body_region:
        checkIn.body_region ||
        activePlannerItem.body_region ||
        "",
      movement_pattern:
        checkIn.movement_pattern ||
        activePlannerItem.movement_pattern ||
        "",
      primary_muscles:
        Array.isArray(checkIn.primary_muscles)
          ? checkIn.primary_muscles
          : activePlannerItem.primary_muscles || [],
      secondary_muscles:
        Array.isArray(checkIn.secondary_muscles)
          ? checkIn.secondary_muscles
          : activePlannerItem.secondary_muscles || [],
      multiple_sessions_today:
        Boolean(checkIn.multiple_sessions_today),
      session_number:
        Math.max(1, Number(checkIn.session_number || 1)),
      available_minutes:
        Number(
          checkIn.available_minutes ||
            activePlannerItem.requested_duration_minutes ||
            45
        ),
      pre_workout_check_in: {
        ...checkIn,
        sore_areas: soreAreas,
        preworkout_pain_areas: painAreas,
        protected_pain_areas: protectedPainAreas,
        completed_at: new Date().toISOString(),
      },
    };

    const planControl =
      nextPlannerItem.plan_control ||
      checkIn.plan_control ||
      "coach_assist";

    const adjustmentAllowed =
      planControl === "adaptive" ||
      (planControl === "coach_assist" &&
        checkIn.adjust_workout);

    const shouldAdjust =
      adjustmentAllowed &&
      (soreAreas.length > 0 ||
        protectedPainAreas.length > 0 ||
        checkIn.readiness === "Low" ||
        checkIn.energy === "Low");

    if (shouldAdjust) {
      const adjustedPlan = buildAdaptiveWorkout({
        history,
        snapshot: {
          ...syncedSnapshot,
          readiness: checkIn.readiness || syncedSnapshot.readiness,
          sore_areas: soreAreas,
          preworkout_pain_areas: painAreas,
          protected_pain_areas: protectedPainAreas,
          pain_areas: protectedPainAreas,
          pain_area: protectedPainAreas.join(" "),
          preworkout_pain_severity: painSeverity,
          pain_score:
            painSeverity === "Severe"
              ? 7
              : painSeverity === "Moderate"
              ? 4
              : painSeverity === "Mild"
              ? 2
              : 0,
        },
        profile,
        mode:
          checkIn.readiness === "Low" || checkIn.energy === "Low"
            ? "recovery"
            : "recommended",
      });

      if (Array.isArray(adjustedPlan.exercises) && adjustedPlan.exercises.length) {
        nextPlannerItem = {
          ...nextPlannerItem,
          workout_name: adjustedPlan.title || nextPlannerItem.workout_name,
          title: adjustedPlan.title || nextPlannerItem.title,
          adaptive_reason:
            adjustedPlan.positive_alternatives_message ||
            adjustedPlan.reason ||
            nextPlannerItem.adaptive_reason,
          can_train_focus: adjustedPlan.can_train_focus || "",
          protected_pain_areas: protectedPainAreas,
          exercises: adjustedPlan.exercises,
          adjusted_before_start: true,
        };
      }
    }

    setSnapshot((previous) => ({
      ...previous,
      readiness: checkIn.readiness || previous.readiness,
      sore_areas: soreAreas,
      preworkout_pain_areas: painAreas,
      protected_pain_areas: protectedPainAreas,
      preworkout_pain_severity: painSeverity,
      last_pre_workout_check_in:
        nextPlannerItem.pre_workout_check_in,
      active_plan_control:
        nextPlannerItem.plan_control ||
        checkIn.plan_control ||
        "coach_assist",
      multiple_sessions_today:
        nextPlannerItem.multiple_sessions_today,
      current_session_number:
        nextPlannerItem.session_number,
      next_session_number:
        nextPlannerItem.multiple_sessions_today
          ? nextPlannerItem.session_number + 1
          : 1,
      available_minutes:
        nextPlannerItem.available_minutes,
      current_training_category:
        nextPlannerItem.training_category,
      current_body_region:
        nextPlannerItem.body_region,
      current_movement_pattern:
        nextPlannerItem.movement_pattern,
      updated_at: new Date().toISOString(),
    }));

    setActivePlannerItem(nextPlannerItem);
    setDrawer("workout-focus-launch");
  }

  function saveCustomWorkout(
    workout
  ) {
    if (
      !workout ||
      !Array.isArray(workout.exercises) ||
      !workout.exercises.length
    ) {
      return;
    }

    const savedWorkout = {
      ...workout,
      id: workout.id || uid("custom-workout"),
      name:
        workout.name ||
        workout.workout_name ||
        "Custom Workout",
      workout_name:
        workout.workout_name ||
        workout.name ||
        "Custom Workout",
      source: "custom_builder",
      saved_at: new Date().toISOString(),
    };

    setWorkouts((previous) => [
      savedWorkout,
      ...(Array.isArray(previous)
        ? previous.filter((item) => item?.id !== savedWorkout.id)
        : []),
    ]);
  }

  function buildCustomPlannerItem(
    workout,
    {
      ymd = todayYmd(),
      time = new Date().toTimeString().slice(0, 5),
      plan_control = "coach_assist",
    } = {}
  ) {
    const scheduledDate = new Date(`${ymd}T12:00:00`);

    return {
      ...workout,
      id: uid("custom-session"),
      workout_id: workout.id || "",
      workout_name:
        workout.workout_name ||
        workout.name ||
        "Custom Workout",
      title:
        workout.title ||
        workout.name ||
        "Custom Workout",
      name:
        workout.name ||
        workout.workout_name ||
        "Custom Workout",
      ymd,
      day_label: Number.isFinite(scheduledDate.getTime())
        ? scheduledDate.toLocaleDateString(undefined, {
            weekday: "short",
          })
        : "",
      time: time || "Anytime",
      status: "Planned",
      source: "custom_workout",
      plan_control,
      coach_can_replace_exercises:
        plan_control === "adaptive",
      coach_requires_approval:
        plan_control !== "adaptive",
      exercises: workout.exercises.map((exercise, index) => ({
        ...exercise,
        id:
          exercise.id ||
          uid(`custom-exercise-${index + 1}`),
        sets:
          exercise.planned_sets ||
          exercise.sets ||
          "3",
        reps:
          exercise.planned_reps ||
          exercise.reps ||
          "10",
        weight:
          exercise.planned_weight ||
          exercise.weight ||
          "",
        rest_seconds: Number(
          exercise.rest_seconds ||
          String(exercise.rest || "").replace(/[^\d]/g, "") ||
          60
        ),
        order: index + 1,
      })),
    };
  }

  function scheduleCustomWorkout(
    workout,
    options = {}
  ) {
    if (
      !workout ||
      !Array.isArray(workout.exercises) ||
      !workout.exercises.length
    ) {
      return;
    }

    saveCustomWorkout(workout);

    const plannerItem =
      buildCustomPlannerItem(workout, options);

    setSnapshot((previous) => ({
      ...previous,
      workout:
        plannerItem.ymd === todayYmd()
          ? plannerItem.workout_name
          : previous.workout,
      today_workout_id:
        plannerItem.ymd === todayYmd()
          ? plannerItem.id
          : previous.today_workout_id,
      week_plan: [
        ...(Array.isArray(previous.week_plan)
          ? previous.week_plan
          : []),
        plannerItem,
      ],
      planned_workouts:
        Number(previous.planned_workouts || 0) + 1,
      updated_at: new Date().toISOString(),
    }));
  }

  function rescheduleScheduledWorkout(
    sessionId,
    patch = {}
  ) {
    if (!sessionId) return;

    setSnapshot((previous) => ({
      ...previous,
      week_plan: (
        Array.isArray(previous.week_plan)
          ? previous.week_plan
          : []
      ).map((item) =>
        item?.id === sessionId
          ? {
              ...item,
              ...patch,
              coach_can_replace_exercises:
                patch.plan_control === "adaptive",
              coach_requires_approval:
                patch.plan_control !== "adaptive",
              updated_at: new Date().toISOString(),
            }
          : item
      ),
      updated_at: new Date().toISOString(),
    }));
  }

  function removeScheduledWorkout(sessionId) {
    if (!sessionId) return;

    setSnapshot((previous) => {
      const nextWeekPlan = (
        Array.isArray(previous.week_plan)
          ? previous.week_plan
          : []
      ).filter((item) => item?.id !== sessionId);

      const removedWasToday =
        previous.today_workout_id === sessionId;

      const nextToday = nextWeekPlan.find(
        (item) =>
          item?.ymd === todayYmd() &&
          item?.status !== "Completed"
      );

      return {
        ...previous,
        week_plan: nextWeekPlan,
        today_workout_id: removedWasToday
          ? nextToday?.id || ""
          : previous.today_workout_id,
        workout: removedWasToday
          ? nextToday?.workout_name || ""
          : previous.workout,
        planned_workouts: Math.max(
          0,
          Number(previous.planned_workouts || 0) - 1
        ),
        updated_at: new Date().toISOString(),
      };
    });
  }

  function startCustomWorkout(
    workout
  ) {
    if (
      !workout ||
      !Array.isArray(workout.exercises) ||
      !workout.exercises.length
    ) {
      return;
    }

    saveCustomWorkout(workout);

    const plannerItem =
      buildCustomPlannerItem(workout, {
        ymd: todayYmd(),
        time: new Date().toTimeString().slice(0, 5),
        plan_control: "coach_assist",
      });

    setActivePlannerItem(plannerItem);
    setDrawer("workout-location");
  }
  function openCardioPlayer(
    plan = null
  ) {
    setCardioSuggestedPlan(plan);
    setDrawer("cardio-player");
  }

  function saveCardioSession(
    session
  ) {
    if (!session) return;

    setHistory((previous) => [
      session,
      ...(Array.isArray(previous)
        ? previous
        : []),
    ]);

    setSnapshot((previous) => ({
      ...previous,
      workout_completed_today: true,
      daily_workout_count:
        Number(
          previous.daily_workout_count ||
          0
        ) + 1,
      last_workout_stats: session,
      last_completed_workout:
        session.workout_name ||
        session.name ||
        "Cardio",
      last_workout_completed_at:
        session.completed_at ||
        new Date().toISOString(),
    }));
  }

  function restartWorkoutFlow() {
    const confirmed = window.confirm(
      "Start this workout over from the beginning? This clears only the unfinished active workout, timers, BPM, and current location selection. Saved gyms, profile, history, nutrition, and completed workouts stay intact."
    );

    if (!confirmed) return;

    try {
      const marker=readActiveWorkoutMarker(window.localStorage,resumeOwner);
      const key=activeWorkoutStorageKey(resumeOwner,activePlannerItem || marker?.plannerItem);
      if(key) window.localStorage.removeItem(key);
      if(marker)window.localStorage.removeItem("syncfit_resume_" + resumeOwner);
      window.localStorage.removeItem(
        "syncworks_health_current_bpm"
      );
    } catch {
      // Keep the reset usable when storage is unavailable.
    }

    const nextSession = findNextPlanned(
      syncedSnapshot.week_plan
    );

    setDrawer("");
    setActivePlannerItem(null);

    window.setTimeout(() => {
      if (nextSession) {
        setActivePlannerItem(nextSession);
        setDrawer("workout-location");
        return;
      }

      setDrawer("plan-today");
    }, 0);
  }

  const mobileNextSession =
    findNextPlanned(
      syncedSnapshot.week_plan
    );

  const hasCoachProposal =
    !!syncedSnapshot?.coach_plan_proposal;

  return (
    <div data-syncfit-mobile-canvas={phoneMode?"true":undefined} data-classic-health-theme={classicHealthTheme} className={`syncfit-theme health-ui-polish health-obsidian-electric min-h-dvh overflow-x-hidden bg-[#020617] pb-24 text-slate-100 lg:pb-0 ${hasHealthAccess && healthView === "home" ? "syncfit-lobby-page" : ""} ${drawer || quickLogType || releaseUpdateOpen ? "syncfit-modal-open" : ""}`}>
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div
          className="absolute inset-0 sw-health-environment-image"
          style={{
            backgroundImage: 'url("/health/syncfit-bg.png"), linear-gradient(145deg, #080808, #211713)',
            backgroundPosition: "center 60%",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
          }}
        />
        <div className="absolute inset-0 sw-health-environment-tint" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.035),transparent_30%),radial-gradient(circle_at_top_right,rgba(34,211,238,0.04),transparent_32%)]" />
      </div>

      <HealthAppHeader
        hasHealthAccess={hasHealthAccess}
        syncStatus={syncStatus}
        onExit={() => nav("/customer")}
        onOpen={handleDashboardOpen}
      />

      {workoutReceipt?.owner === resumeOwner && !drawer && healthView === "home" && (
        <aside role="status" className="syncfit-workout-receipt fixed left-3 right-3 top-[max(76px,env(safe-area-inset-top))] z-[1100] mx-auto max-w-md rounded-xl border border-[#805b49] bg-[#171310] p-3 text-sm text-[#e2b5a0] shadow-lg">
          <div className="flex items-start justify-between gap-2"><div><strong>{workoutReceipt.status === "discarded" ? "Empty workout draft discarded" : workoutReceipt.status === "local_retained" ? "Cloud draft discarded; local record retained" : workoutReceipt.status === "saved" ? "Workout cloud save confirmed" : workoutReceipt.status === "saving" ? "Saving workout to cloud…" : "Workout cloud save not verified"}</strong><p className="mt-1 text-xs text-slate-200">{workoutReceipt.status === "unverified" ? "Check history before retrying. Keep your local workout details." : workoutReceipt.title}</p></div><button type="button" aria-label="Dismiss save status" onClick={()=>setWorkoutReceipt(null)} className="min-h-10 min-w-10 rounded-lg border border-[#805b49]">×</button></div>
        </aside>
      )}
      <main
        className={cx(
          "relative mx-auto px-3 pb-16 pt-4 sm:px-5 lg:pb-12",
          hasHealthAccess
            ? "max-w-7xl"
            : "max-w-5xl"
        )}
      >
        {hasHealthAccess ? (
          healthView === "insights" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setHealthView("home")
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-cyan-300/25 bg-cyan-300/10 px-4 text-sm font-black text-cyan-100"
                >
                  <ArrowLeft size={17} />
                  Back to Health Home
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setHealthView("dashboard")
                  }
                  className="h-11 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm font-black text-white"
                >
                  Open Full Analysis
                </button>
              </div>

              <HealthProgressCharts
                profile={profile}
                snapshot={syncedSnapshot}
                history={history}
                progressLogs={progressLogs}
                onOpen={handleDashboardOpen}
              />
            </div>
          ) : healthView === "dashboard" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setHealthView("insights")
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-cyan-300/25 bg-cyan-300/10 px-4 text-sm font-black text-cyan-100"
                >
                  <ArrowLeft size={17} />
                  Back to Charts
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setHealthView("home")
                  }
                  className="h-11 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm font-black text-white"
                >
                  Health Home
                </button>
              </div>

              <HealthDashboard
                profile={profile}
                snapshot={syncedSnapshot}
                workouts={workouts}
                history={history}
                progressLogs={progressLogs}
                devices={devices}
                onOpen={handleDashboardOpen}
                onStartWorkout={
                  startPlannerWorkout
                }
                onStartAdaptive={
                  startAdaptiveWorkout
                }
                onOpenCardio={
                  openCardioPlayer
                }
                onBuildNextWeek={
                  handleBuildNextWeek
                }
                onRepeatLastWeek={
                  handleRepeatLastWeek
                }
              />
            </div>
          ) : (            <HealthPremiumHome
              coachAccessPending={coachAccessPending}
              sarahAllowed={sarahAllowed}
              profile={profile}
              snapshot={syncedSnapshot}
              history={history}
              progressLogs={progressLogs}
              onOpen={handleDashboardOpen}
              onStartWorkout={
                startPlannerWorkout
              }
              onShowInsights={() =>
                setHealthView("insights")
              }
              onQuickLog={(type) => {
                if (
                  type === "meal" ||
                  type === "nutrition-coach"
                ) {
                  setQuickLogType("");
                  setNutritionDraft(null);
                  setDrawer("nutrition-coach");
                  return;
                }

                setQuickLogType(type);
              }}
              onResolveMissedWorkout={
                resolveMissedWorkout
              }
              onEditDailyGoals={() =>
                setDrawer("daily-goals")
              }
              onCoachUpdate={(patch = {}) => {
                const updatedAt = new Date().toISOString();

                setSnapshot((previous) => {
                  const nextContext = {
                    ...previous,
                    ...patch,
                    updated_at: updatedAt,
                  };

                  return {
                    ...nextContext,
                    week_plan: Array.isArray(previous.week_plan)
                      ? previous.week_plan.map((item) =>
                          item?.status === "Completed"
                            ? item
                            : adaptWorkoutToAvailableEquipment(
                                item,
                                nextContext
                              )
                        )
                      : previous.week_plan,
                  };
                });

                setActivePlannerItem((previous) => {
                  if (!previous) return previous;

                  const nextContext = {
                    ...syncedSnapshot,
                    ...patch,
                    workout_equipment:
                      Array.isArray(patch.available_equipment)
                        ? patch.available_equipment
                        : previous.workout_equipment || [],
                  };

                  return adaptWorkoutToAvailableEquipment(
                    {
                      ...previous,
                      workout_location_name:
                        patch.training_location ||
                        previous.workout_location_name ||
                        "",
                      workout_equipment:
                        nextContext.workout_equipment,
                      requested_duration_minutes:
                        patch.requested_duration_minutes ||
                        previous.requested_duration_minutes ||
                        "",
                      multiple_sessions_today:
                        patch.multiple_sessions_today ??
                        previous.multiple_sessions_today ??
                        false,
                      adaptive_context_updated_at: updatedAt,
                    },
                    nextContext
                  );
                });
              }}
            />
          )
        ) : (
          <HealthSignupScreen
            onBack={() =>
              nav("/customer")
            }
            onRedeem={
              handleRedeemHealthCode
            }
            redeeming={
              redeemingCode
            }
            redeemError={
              redeemError
            }
            redeemSuccess={
              redeemSuccess
            }
          />
        )}
      </main>

      {hasHealthAccess ? (
        <>
          {drawer==="open-workout" && <OpenWorkoutStartDrawer onClose={closeOwnWorkout} onStart={chooseOpenWorkout} onResume={resumeFromOpenWorkout} status={openWorkoutCheck.status} message={openWorkoutCheck.message} canResume={Boolean(openWorkoutCheck.resume)}/>}
          <WorkoutLocationCheckInDrawer
            open={
              drawer ===
              "workout-location"
            }
            workout={
              activePlannerItem
            }
            onClose={() =>
              setDrawer("")
            }
            onConfirm={(location) => {
              const selectedAt =
                new Date().toISOString();

              setActivePlannerItem((previous) => {
                if (!previous) return previous;

                const locationEquipment =
                  Array.isArray(location?.equipment)
                    ? location.equipment
                    : [];

                const equipmentContext = {
                  ...syncedSnapshot,
                  training_location:
                    location?.name ||
                    syncedSnapshot.training_location ||
                    "",
                  last_workout_location_name:
                    location?.name || "",
                  workout_equipment: locationEquipment,
                  available_equipment: locationEquipment,
                  equipment: locationEquipment.join(", "),
                };

                return adaptWorkoutToAvailableEquipment(
                  {
                    ...previous,
                    workout_location_id:
                      location?.id || "",
                    workout_location_name:
                      location?.name || "",
                    workout_location_type:
                      location?.type || "",
                    workout_equipment:
                      locationEquipment,
                    workout_location_selected_at:
                      selectedAt,
                  },
                  equipmentContext
                );
              });

              setSnapshot((previous) => {
                const locationEquipment =
                  Array.isArray(location?.equipment)
                    ? location.equipment
                    : [];

                const nextContext = {
                  ...previous,
                  training_location:
                    location?.name ||
                    previous.training_location ||
                    "",
                  equipment:
                    locationEquipment.length
                      ? locationEquipment.join(", ")
                      : previous.equipment,
                  available_equipment:
                    locationEquipment,
                  workout_equipment:
                    locationEquipment,
                  last_workout_location_id:
                    location?.id || "",
                  last_workout_location_name:
                    location?.name || "",
                  updated_at: selectedAt,
                };

                return {
                  ...nextContext,
                  week_plan: Array.isArray(previous.week_plan)
                    ? previous.week_plan.map((item) =>
                        item?.status === "Completed"
                          ? item
                          : adaptWorkoutToAvailableEquipment(
                              item,
                              nextContext
                            )
                      )
                    : previous.week_plan,
                };
              });

              setDrawer("pre-workout");
            }}
          />

          <WorkoutFocusLaunchDrawer
            open={
              drawer ===
              "workout-focus-launch"
            }
            workout={
              activePlannerItem
            }
            onCancel={() =>
              setDrawer("")
            }
            onBegin={(launchMeta = {}) => {
              setActivePlannerItem((previous) =>
                previous
                  ? {
                      ...previous,
                      ...launchMeta,
                    }
                  : previous
              );
              setDrawer("active-workout");
            }}
          />

          <PreWorkoutCheckInDrawer
            open={
              drawer ===
              "pre-workout"
            }
            onClose={() =>
              setDrawer("")
            }
            workout={
              activePlannerItem
            }
            snapshot={
              syncedSnapshot
            }
            onConfirm={
              confirmPreWorkout
            }
          />

          <PlanTodayWorkoutDrawer
            open={drawer === "plan-today"}
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            snapshot={syncedSnapshot}
            history={history}
            onPlan={
              planWorkoutForToday
            }
            onStart={
              planAndStartWorkout
            }
            onOpenFullStudio={() =>
              setDrawer("workout")
            }
          />

          <TodayPlanDrawer
            open={drawer === "today"}
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            snapshot={syncedSnapshot}
            workouts={workouts}
            history={history}
            setSnapshot={setSnapshot}
          />

          <HealthPlannerDrawer
            open={drawer === "planner"}
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
            workouts={workouts}
            onStartWorkout={
              startPlannerWorkout
            }
            onOpenMyWorkouts={() =>
              setDrawer("workout")
            }
            onEditTrainingProfile={() =>
              setDrawer("questionnaire")
            }
          />

          <HealthQuickLogDrawer
            open={!!quickLogType}
            type={quickLogType}
            onClose={() =>
              setQuickLogType("")
            }
            onChooseType={(type) => {
              if (
                type ===
                "nutrition-coach"
              ) {
                setQuickLogType("");
                setNutritionDraft(null);
                setDrawer(
                  "nutrition-coach"
                );
                return;
              }

              setQuickLogType(type);
            }}
            onSave={handleQuickLogSave}
            profile={profile}
            snapshot={syncedSnapshot}
          />

          <HealthGoalCenterDrawer
            open={drawer === "goal-center"}
            onClose={() => setDrawer("")}
            profile={profile}
            snapshot={syncedSnapshot}
            progressLogs={progressLogs}
            history={history}
            onSave={({ profile: profilePatch, snapshot: snapshotPatch }) => {
              setProfile((previous) => ({ ...previous, ...profilePatch }));
              setSnapshot((previous) => ({ ...previous, ...snapshotPatch }));
            }}
          />

          <HealthProfileIntakeDrawer
            open={
              drawer ===
              "profile-intake"
            }
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            setProfile={setProfile}
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
          />

          <QuestionnaireDrawer
            open={
              drawer ===
              "questionnaire"
            }
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            setProfile={setProfile}
            snapshot={snapshot}
            setSnapshot={setSnapshot}
            onBuildPlan={
              handleBuildAiWeeklyPlan
            }
          />

          <WorkoutStudioDrawer
            phoneMode={phoneMode}
            open={
              drawer === "workout"
            }
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
            workouts={workouts}
            setWorkouts={setWorkouts}
            history={history}
            setHistory={setHistory}
            onStartWorkout={
              startCustomWorkout
            }
            onScheduleWorkout={
              scheduleCustomWorkout
            }
            onStartScheduledWorkout={
              startPlannerWorkout
            }
            onRescheduleScheduledWorkout={
              rescheduleScheduledWorkout
            }
            onRemoveScheduledWorkout={
              removeScheduledWorkout
            }
          />

          <ExerciseLibraryDrawer
            open={
              drawer === "library"
            }
            onClose={() =>
              setDrawer("")
            }
            onAddExercise={
              addExerciseFromLibrary
            }
            onSaveCustomWorkout={
              saveCustomWorkout
            }
            onStartCustomWorkout={
              startCustomWorkout
            }
          />

          <NutritionDashboard
            phoneMode={phoneMode}
            open={
              drawer ===
              "nutrition-dashboard"
            }
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            snapshot={syncedSnapshot}
            progressLogs={progressLogs}
            onOpenCoach={
              openNutritionCoach
            }
            onOpenGoals={() =>
              setDrawer(
                "nutrition-goals"
              )
            }
            onOpenMealPlanner={() =>
              setDrawer(
                "meal-planner"
              )
            }
            onEditMeal={
              openNutritionCoach
            }
            onDeleteMeal={
              handleDeleteNutritionMeal
            }
            onReuseMeal={
              handleReuseNutritionMeal
            }
          />

          <SyncWorksAffiliateStore
            open={drawer === "shop"}
            onClose={() => setDrawer("")}
            profile={profile}
            snapshot={syncedSnapshot}
            mode="health"
          />

          <SmartMealPlannerDrawer
            open={
              drawer ===
              "meal-planner"
            }
            onClose={() =>
              setDrawer(
                "nutrition-dashboard"
              )
            }
            profile={profile}
            snapshot={syncedSnapshot}
            progressLogs={progressLogs}
            onLogMeal={(entry) => {
              handleNutritionMealSave(
                entry
              );
              setDrawer(
                "nutrition-dashboard"
              );
            }}
            setProfile={setProfile}
            setSnapshot={setSnapshot}
          />

          <DailyHealthGoalsDrawer
            open={
              drawer === "daily-goals"
            }
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
          />

          <NutritionGoalsDrawer
            open={
              drawer ===
              "nutrition-goals"
            }
            onClose={() =>
              setDrawer(
                "nutrition-dashboard"
              )
            }
            profile={profile}
            snapshot={syncedSnapshot}
            setProfile={setProfile}
            setSnapshot={setSnapshot}
          />

          <NutritionCoachDrawer
            open={
              drawer ===
              "nutrition-coach"
            }
            onClose={() => {
              setNutritionDraft(null);
              setDrawer("");
            }}
            profile={profile}
            snapshot={syncedSnapshot}
            progressLogs={progressLogs}
            onSaveMeal={
              handleNutritionMealSave
            }
            initialMeal={
              nutritionDraft
            }
            onOpenDashboard={() => {
              setNutritionDraft(null);
              setDrawer(
                "nutrition-dashboard"
              );
            }}
            onOpenUpgrade={() =>
              setDrawer(
                "ai-coach-upgrade"
              )
            }
          />

          <AICoachUpgradeDrawer
            open={
              drawer ===
              "ai-coach-upgrade"
            }
            onClose={() =>
              setDrawer(
                "nutrition-coach"
              )
            }
            onContinueFree={() =>
              setDrawer(
                "nutrition-dashboard"
              )
            }
          />

          <NutritionDrawer
            open={
              drawer === "nutrition"
            }
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
          />

          <StepsDrawer
            open={drawer === "steps"}
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
          />

          <ProgressDrawer
            open={
              drawer === "progress"
            }
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
            progressLogs={
              progressLogs
            }
            setProgressLogs={
              setProgressLogs
            }
            history={history}
            setHistory={setHistory}
          />

          <SynopsisDrawer
            open={
              drawer === "synopsis"
            }
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            profile={profile}
            history={history}
          />

          <AiCoachDrawer
            open={drawer === "coach"}
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            snapshot={syncedSnapshot}
            workouts={workouts}
            history={history}
            progressLogs={
              progressLogs
            }
            setSnapshot={setSnapshot}
          />

          <CoachChatDrawer
            coachAccessPending={coachAccessPending}
            sarahAllowed={sarahAllowed}
            onOpenWorkout={openOwnWorkout}
            planningOwner={resumeOwner}
            intakePlanRequest={intakePlanRequest}
            onConsumeIntakeRequest={()=>setIntakePlanRequest(null)}
            onApprovedSnapshot={next=>{skipNextCloudSaveRef.current=true;setSnapshot(next);}}
            history={history}
            open={
              drawer ===
              "coach-chat"
            }
            onClose={() =>
              setDrawer("")
            }
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
            profile={profile}
            initialBriefing={buildHomeSyncBriefing({
              profile,
              snapshot: syncedSnapshot,
              workout: mobileNextSession,
            })}
            onOpenQuestionnaire={
              openQuestionnaireFromCoach
            }
            onStartWorkout={() => {
              if (mobileNextSession) {
                startPlannerWorkout(
                  mobileNextSession
                );
              } else {
                setDrawer("plan-today");
              }
            }}
            onBuildWorkout={() =>
              setDrawer("plan-today")
            }
            onOpenNutrition={() => {
              setNutritionDraft(null);
              setDrawer("nutrition-coach");
            }}
            onOpenLog={(target = "menu") => {
              if (target === "profile") {
                setDrawer("profile-intake");
                return;
              }
              if (target === "goals") {
                setDrawer("goal-center");
                return;
              }
              if (target === "calendar") {
                setDrawer("planner");
                return;
              }
              if (target === "gym") {
                setDrawer("questionnaire");
                return;
              }

              setDrawer("");
              setQuickLogType("menu");
            }}
            onOpenUpgrade={() =>
              setDrawer("ai-coach-upgrade")
            }
          />

          <ActiveWorkoutSessionDrawer
            key={resumeOwner + ":" + (activePlannerItem?.id || activePlannerItem?.workout_id || "")}
            adaptiveCoachAllowed={adaptiveAccess.owner === resumeOwner && adaptiveAccess.allowed === true}
            sarahAllowed={sarahAllowed}
            preferenceOwner={resumeOwner}
            open={
              drawer ===
              "active-workout"
            }
            onClose={() =>
              setDrawer("")
            }
            plannerItem={
              activePlannerItem
            }
            workouts={workouts}
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
            history={history}
            setHistory={setHistory}
            onEmptyDraftDiscarded={({sessionId,localCleared})=>{setWorkoutReceipt({owner:resumeOwner,sessionId,status:localCleared?"discarded":"local_retained",title:localCleared?"Completed workouts in History were not changed.":"A separate local record was preserved. Review it before starting another workout."});setActivePlannerItem(null);setHealthView("home");setDrawer("");}}
            onPauseSaved={(session, plannerItem) => {
              if (!resumeOwner || !plannerItem) return;
              try { localStorage.setItem("syncfit_resume_" + resumeOwner, JSON.stringify({ sessionId: session.id, plannerItem })); window.dispatchEvent(new Event("syncfit:paused")); } catch {}
            }}
            onWorkoutComplete={({ summary, session, cloudSave }) => {
              const receiptOwner = resumeOwner;
              const sessionId = session?.id;
              setWorkoutReceipt({owner: receiptOwner, sessionId, title: session?.workout_name || "Workout", status: "saving"});
              Promise.resolve(cloudSave).then(receipt => {
                setWorkoutReceipt(current => current?.owner === receiptOwner && current?.sessionId === sessionId ? {...current, status: receipt?.status === "saved" && receipt?.sessionId === sessionId ? "saved" : "unverified"} : current);
              }).catch(() => setWorkoutReceipt(current => current?.owner === receiptOwner && current?.sessionId === sessionId ? {...current,status:"unverified"} : current));
              try { localStorage.removeItem("syncfit_resume_" + resumeOwner); window.dispatchEvent(new Event("syncfit:paused")); } catch {}
              const completedAt = new Date().toISOString();

              setSnapshot((previous) => ({
                ...previous,
                workout_completed_today: true,
                last_mission_complete: {
                  workout_name:
                    session?.scientific_title ||
                    session?.workout_name ||
                    "Workout",
                  completed_sets:
                    summary?.completed_sets || 0,
                  total_volume:
                    summary?.total_set_volume || 0,
                  active_seconds:
                    summary?.active_seconds || 0,
                  completed_at: completedAt,
                },
                next_plan_ready: true,
                next_plan_generated_at: completedAt,
                updated_at: completedAt,
              }));

              setActivePlannerItem(null);
              setHealthView("home");
              setDrawer("");
            }}
          />

          <CardioActivityDrawer
            open={
              drawer === "cardio-player"
            }
            onClose={() => {
              setDrawer("");
              setCardioSuggestedPlan(null);
            }}
            onSave={saveCardioSession}
            suggestedPlan={
              cardioSuggestedPlan
            }
          />

          {drawer==="manual-workout-history" && <ManualWorkoutHistoryDrawer onClose={()=>setDrawer("workout-history")} onSave={saveReportedPastWorkout}/>}
          <WorkoutHistoryDrawer
            onLogPastWorkout={()=>setDrawer("manual-workout-history")}
            open={
              drawer === "workout-history"
            }
            onClose={() => setDrawer("")}
            history={history}
          />

          <DevicesDrawer
            open={
              drawer === "devices"
            }
            onClose={() =>
              setDrawer("")
            }
            devices={devices}
            setDevices={setDevices}
          />

          <SleepPlannerDrawer
            open={
              drawer === "sleep"
            }
            onClose={() =>
              setDrawer("")
            }
            profile={profile}
            setProfile={setProfile}
            snapshot={syncedSnapshot}
            setSnapshot={setSnapshot}
          />

          {sarahAllowed && !phoneMode && healthView !== "home" && !drawer && !quickLogType && !releaseUpdateOpen && <button type="button" className="syncfit-coach-bubble" aria-label="Open Sophie, SYNCFIT coach" onClick={() => handleDashboardOpen("coach-chat")}><img src={SYNCFIT_SOPHIE_AVATAR} alt="" /><span>Sophie</span></button>}

        </>
      ) : null}

      <HealthReleaseUpdateModal
        open={
          hasHealthAccess &&
          releaseUpdateOpen
        }
        onClose={dismissReleaseUpdate}
        onOpenInsights={
          openReleaseInsights
        }
      />
    </div>
  );
}
