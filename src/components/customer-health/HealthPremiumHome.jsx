// src/components/customer-health/HealthPremiumHome.jsx
import React, { useEffect, useMemo, useState } from "react";
import HealthMobileHome from "./HealthMobileHome";
import {getToken} from "../../api/client";
import { loadCloudWorkoutHistory } from "./healthWorkoutCloudSync";
import { currentDayWorkout, localYmd } from "./healthWorkoutDateLifecycle";
import { chooseRecoverySafeWorkout } from "./healthWorkoutRecoveryGuard";
import "./healthElectricBlueMobile.css";
import "./healthDashboardReference.css";

function workoutLabel(workout = {}) {
  return String(
    workout?.workout_name || workout?.name || workout?.title || "Workout"
  ).trim();
}

function buildRecoveryPlaceholder(proposedWorkout = {}, reason = "") {
  return {
    ...proposedWorkout,
    workout_name: "Recovery-Safe Session Needed",
    ai_revised: true,
    ai_revised_from_workout_name: workoutLabel(proposedWorkout),
    ai_revision_reason: reason,
    requires_plan_rebuild: true,
  };
}

export default function HealthPremiumHome({
  sarahAllowed = false,
  coachAccessPending = false,
  profile = {},
  snapshot = {},
  history = [],
  onOpen,
  onStartWorkout,
  onShowInsights,
  onQuickLog,
  onEditDailyGoals,
}) {
  const [cloudHistory, setCloudHistory] = useState([]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleHealthOpen = (event) => {
      const target = event?.detail?.target;
      if (target) onOpen?.(target);
    };

    window.addEventListener("syncworks:health-open", handleHealthOpen);
    return () => window.removeEventListener("syncworks:health-open", handleHealthOpen);
  }, [onOpen]);

  useEffect(() => {
    let cancelled = false;
    const authToken=getToken();

    async function refreshHistory() {
      try {
        if(!authToken||getToken()!==authToken)return;
        const result = await loadCloudWorkoutHistory(authToken);
        if (cancelled || getToken()!==authToken) return;
        setCloudHistory(
          Array.isArray(result?.results)
            ? result.results
            : Array.isArray(result)
            ? result
            : []
        );
      } catch (error) {
        console.warn("Health recovery history unavailable.", error);
      }
    }

    refreshHistory();
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshHistory();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const decision = useMemo(() => {
    const today = localYmd();
    const plan = Array.isArray(snapshot?.week_plan) ? snapshot.week_plan : [];
    const proposed =
      currentDayWorkout(plan, today) ||
      [...plan]
        .filter(
          (item) =>
            item?.workout_name &&
            !["Completed", "Skipped", "Rescheduled"].includes(item?.status) &&
            String(item?.ymd || "") >= today
        )
        .sort((a, b) =>
          String(a?.ymd || "9999").localeCompare(String(b?.ymd || "9999"))
        )[0] ||
      null;

    const combinedHistory = [
      ...(Array.isArray(history) ? history : []),
      ...cloudHistory,
    ];

    const candidates = [...plan]
      .filter(
        (item) =>
          item?.workout_name &&
          !["Completed", "Skipped", "Rescheduled"].includes(item?.status) &&
          String(item?.ymd || "") >= today
      )
      .sort((a, b) =>
        String(a?.ymd || "9999").localeCompare(String(b?.ymd || "9999"))
      );

    return chooseRecoverySafeWorkout({
      proposedWorkout: proposed,
      candidates,
      history: combinedHistory,
      today,
    });
  }, [snapshot, history, cloudHistory]);

  const guardedSnapshot = useMemo(() => {
    if (!decision?.revised) return snapshot;

    const today = localYmd();
    const originalPlan = Array.isArray(snapshot?.week_plan)
      ? snapshot.week_plan
      : [];
    const todayIndex = originalPlan.findIndex(
      (item) => String(item?.ymd || "").slice(0, 10) === today && !["Completed", "Skipped", "Rescheduled"].includes(item?.status)
    );

    const safeWorkout = decision.needsRebuild
      ? buildRecoveryPlaceholder(decision.workout, decision.reason)
      : {
          ...decision.workout,
          ai_revised: true,
          ai_revision_reason: decision.reason,
        };

    const revisedToday = {
      ...safeWorkout,
      ymd: today,
      scheduled_ymd: today,
      status: "Planned",
    };

    const nextPlan = [...originalPlan];
    if (todayIndex >= 0) nextPlan[todayIndex] = revisedToday;
    else nextPlan.unshift(revisedToday);

    return {
      ...snapshot,
      week_plan: nextPlan,
      health_ai_revision: {
        active: true,
        reason: decision.reason,
        original_workout: workoutLabel(decision.evaluation?.proposedWorkout),
        revised_workout: workoutLabel(revisedToday),
      },
    };
  }, [snapshot, decision]);

  function guardedStartWorkout(requestedWorkout) {
    if(requestedWorkout?.resume_existing_active_workout){onStartWorkout?.(requestedWorkout);return;}
    if (decision?.revised) {
      if (decision.needsRebuild) {
        onOpen?.("plan-today");
        return;
      }

      onStartWorkout?.({
        ...decision.workout,
        ymd: localYmd(),
        scheduled_ymd: localYmd(),
        ai_revised: true,
        ai_revision_reason: decision.reason,
      });
      return;
    }

    onStartWorkout?.(requestedWorkout);
  }

  return (
    <HealthMobileHome
      coachAccessPending={coachAccessPending}
      sarahAllowed={sarahAllowed}
      profile={profile}
      snapshot={guardedSnapshot}
      history={history}
      decision={decision}
      onOpen={onOpen}
      onStartWorkout={guardedStartWorkout}
      onShowInsights={onShowInsights}
      onQuickLog={onQuickLog}
      onEditDailyGoals={onEditDailyGoals}
    />
  );
}
