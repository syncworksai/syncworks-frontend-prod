// Account-scoped personal tasks use the same calendar records as Sydney.
// These helpers never write browser storage or accept an unconfirmed mutation.
const statusOf = row => String(row?.metadata?.task_status || "OPEN").toUpperCase();

export function taskFromEvent(row) {
  if (!/^[1-9]\d*$/.test(String(row?.id ?? "")) ||
      String(row?.metadata?.entity_type || "").toUpperCase() !== "TASK" ||
      String(row?.status || "ACTIVE").toUpperCase() !== "ACTIVE") return null;
  const status = statusOf(row);
  return { id: "remote:" + row.id, remoteId: row.id, title: row.title,
    done: status === "DONE", archived: status === "ARCHIVED",
    created_at: row.created_at || row.start_at, raw: row };
}

export function categoryOfTask(task) {
  const m = task.raw?.metadata || {};
  // Sydney planning saves the selected responsibility area as planning_area.
  const explicit = [m.task_category,m.planning_area,m.planning_category,m.category,task.category]
    .find(value => typeof value === "string" && value.trim());
  if (explicit) {
    const label = explicit.trim().replace(/_/g," ").replace(/\s+/g," ");
    return ({finance:"Finance",property:"Property",health:"Health",projects:"Projects"})[label.toLowerCase()] || label;
  }
  const path = String(m.action_url || "").split(/[?#]/,1)[0];
  return /^\/customer\/health(?:\/|$)/.test(path) ? "Health" :
    /^\/customer\/finance(?:\/|$)/.test(path) ? "Finance" :
    /^(?:\/pm(?:\/|$)|\/customer\/property(?:\/|$))/.test(path) ? "Property" :
    m.project_id ? "Projects" : "Uncategorized";
}

export async function createPersonalTask(api, { title, deadline, priority }) {
  const value=title.trim();
  if (!value || value.length>180) throw new Error("Enter a task title of 1–180 characters.");
  const startAt = new Date();
  const endAt = new Date(startAt.getTime()+30*60000);
  const payload = {
    title:value, description:"", source:"MANUAL", start_at:startAt.toISOString(),
    end_at:endAt.toISOString(), all_day:false,
    timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago",
    metadata:{entity_type:"TASK",task_status:"OPEN",task_priority:priority,
      ...(deadline ? {task_deadline:new Date(deadline).toISOString()} : {}),
      task_unscheduled:true,fixed:false}
  };
  const response = await api.post("/personal-calendar/events/",payload,{timeout:45000});
  const task = taskFromEvent(response.data);
  if (!task || String(response.data?.metadata?.task_status || "").toUpperCase()!=="OPEN" || task.title!==value) throw new Error("Task save not confirmed");
  return task;
}

export async function updatePersonalTask(api, remote, changes) {
  const nextStatus = (changes.archived ?? remote.archived) ? "ARCHIVED" : (changes.done ?? remote.done) ? "DONE" : "OPEN";
  const payload = {
    ...(changes.title !== undefined ? {title:changes.title} : {}),
    metadata:{
      ...(remote.raw?.metadata || {}),entity_type:"TASK",task_status:nextStatus,
      ...(changes.priority !== undefined ? {task_priority:changes.priority} : {}),
      ...(changes.deadline !== undefined ? {task_deadline:changes.deadline || null} : {}),
      ...(changes.archived === true ? {task_archived_at:new Date().toISOString()} :
        changes.archived === false ? {task_archived_at:null} : {})
    }
  };
  const response = await api.patch(`/personal-calendar/events/${encodeURIComponent(remote.remoteId)}/`,payload,{timeout:45000});
  const row=response.data;
  if (String(row?.id)!==String(remote.remoteId) || String(row?.metadata?.task_status || "").toUpperCase()!==nextStatus) throw new Error("Task status not confirmed");
  const task=taskFromEvent(row);
  if (!task || (changes.title!==undefined && task.title!==changes.title)) throw new Error("Task update not confirmed");
  return task;
}
