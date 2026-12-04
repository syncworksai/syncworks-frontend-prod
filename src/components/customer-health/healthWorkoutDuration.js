// Resolve the athlete's explicitly requested duration before template estimates.
export function workoutDurationMinutes(workout = {}) {
  for (const value of [workout?.requested_duration_minutes, workout?.duration_minutes, workout?.minutes]) {
    if (typeof value !== "number" && typeof value !== "string") continue;
    const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?)?$/i);
    if (!match) continue;
    const minutes = Number(match[1]);
    if (Number.isFinite(minutes) && minutes > 0) return Math.max(1, Math.round(minutes));
  }
  return null;
}
