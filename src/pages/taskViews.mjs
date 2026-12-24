// Presentation-only selectors. A view never mutates, migrates or writes a task.
export const TASK_VIEWS = Object.freeze([
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "active", label: "Open" },
  { id: "completed", label: "Completed" },
  { id: "archive", label: "Archive" },
]);

const pad = number => String(number).padStart(2, "0");
export function localTaskDay(value = new Date()) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // A calendar date is already local; parsing as UTC would shift it west of UTC.
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(12, 0, 0, 0);
    return date.getFullYear() === year && date.getMonth() + 1 === month && date.getDate() === day ? value : "";
  }
  if (value === null || value === undefined || value === "") return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : "";
}

export function taskDate(task) {
  const metadata = task.raw?.metadata || {};
  for (const value of [metadata.task_deadline, task.deadline, metadata.due_date]) {
    const day = value ? localTaskDay(value) : "";
    if (day) return { day, value, kind: "Due" };
  }
  // New unscheduled tasks have placeholder start_at/end_at values. Never
  // treat those placeholders (or ambiguous old records) as real appointments.
  if (metadata.task_unscheduled === false || (metadata.fixed === true && metadata.task_unscheduled !== true)) {
    const value = task.raw?.start_at;
    const day = value ? localTaskDay(value) : "";
    if (day) return { day, value, kind: "Scheduled" };
  }
  return { day: "", value: "", kind: "" };
}

export function buildTaskViews(tasks, today = localTaskDay()) {
  const views = { today: [], upcoming: [], active: [], completed: [], archive: [] };
  for (const task of tasks) {
    if (task.archived) { views.archive.push(task); continue; }
    if (task.done) { views.completed.push(task); continue; }
    views.active.push(task);
    const { day } = taskDate(task);
    if (!day) continue;
    if (day <= today) views.today.push(task);
    else views.upcoming.push(task);
  }
  return views;
}

export function taskDateLabel(task, today = localTaskDay()) {
  const { day, value, kind } = taskDate(task);
  if (!day) return "No date set";
  const formatted = day === today ? "Today" :
    new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(day + "T12:00:00"));
  const time = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? "" :
    new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const prefix = !task.done && !task.archived && day < today ? "Overdue" : kind;
  return `${prefix} ${formatted}${time ? " · " + time : ""}`;
}
