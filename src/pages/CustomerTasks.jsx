import "./CustomerTasksMobileV34.css";
import React, { useEffect, useMemo, useState } from "react";
import { Archive, CheckCircle2, Circle, Grid3X3, List, Mic, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DashboardShell from "../components/dashboard/DashboardShell";
import TaskPlanningEditor from "../components/customer/TaskPlanningEditor";
import api, { getToken } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { fetchPersonalCalendarEvents } from "../api/personalCalendarAgenda";

const LEGACY_STORAGE_KEY = "syncworks.personal.tasks.v1";
const storageKey = id => "syncworks.personal.tasks.v2."+encodeURIComponent(String(id));

function readTasks(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const priorities = ["LOW","NORMAL","HIGH","URGENT"];
const localDeadline = value => { const d = new Date(value || ""); return Number.isFinite(d.getTime()) ? new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16) : ""; };
const taskDeadline = task => task.raw?.metadata?.task_deadline || task.deadline || "";
const taskPriority = task => task.raw?.metadata?.task_priority || task.priority || "NORMAL";
function TaskFields({deadline,setDeadline,priority,setPriority}) { return <div className="flex flex-wrap items-center gap-2"><label className="grid gap-1 text-xs">Due date (optional)<input aria-label="Task due date" type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)} className="rounded-xl border border-white/20 bg-transparent p-2 text-base"/></label><label className="grid gap-1 text-xs">Priority<select aria-label="Task priority" value={priority} onChange={e=>setPriority(e.target.value)} className="rounded-xl border border-white/20 bg-slate-900 p-2 text-base">{priorities.map(p=><option key={p} value={p}>{p[0]+p.slice(1).toLowerCase()}</option>)}</select></label></div>; }

function TaskRow({ task, editDeadline, setEditDeadline, editPriority, setEditPriority, compact = false, editingId, editTitle, setEditTitle, pendingId, toggle, beginEdit, saveEdit, archiveTask, restoreTask, remove, cancelEdit, planningId, setPlanningId, onPlanSaved }) {
    const isEditing = editingId === task.id;
    const isBusy = pendingId === task.id;
    return (
      <div className={`sw-todo-task-row group flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[.04] ${compact ? "p-3" : "p-4"} transition hover:border-white/20`}>
        {isEditing ? (
          <form onSubmit={(event) => { event.preventDefault(); saveEdit(task.id); }} className="flex w-full min-w-0 flex-wrap items-center gap-2">
            <input autoFocus aria-label="Edit task title" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-cyan-400/30 bg-slate-950 px-3 text-base text-white" />
            <TaskFields deadline={editDeadline} setDeadline={setEditDeadline} priority={editPriority} setPriority={setEditPriority}/>
            <button type="submit" disabled={isBusy} className="h-10 rounded-xl bg-cyan-500 px-3 text-xs font-black text-slate-950">Save</button>
            <button type="button" onClick={cancelEdit} className="h-10 rounded-xl border border-white/15 px-3 text-xs">Cancel</button>
          </form>
        ) : (
          <>
            {!task.archived ? <button type="button" disabled={isBusy} onClick={() => toggle(task.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-slate-950/70 text-cyan-200" aria-label={task.done ? "Reopen task" : "Complete task"}>
              {task.done ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Circle className="h-4 w-4" />}
            </button> : <Archive className="h-4 w-4 shrink-0 text-slate-400" />}
            <div className={`min-w-0 flex-1 text-[12px] font-bold ${task.done ? "text-slate-400 line-through" : "text-white"}`}>{task.title}<div className="mt-1 text-xs font-normal opacity-80">{taskPriority(task)}{taskDeadline(task)&&Number.isFinite(Date.parse(taskDeadline(task)))?" · Due "+new Date(taskDeadline(task)).toLocaleString():""}</div></div>
            <div className="sw-todo-row-actions flex flex-wrap items-center gap-1">
              {task.remoteId && !task.done && !task.archived && task.raw?.metadata?.task_unscheduled===true && task.raw?.metadata?.fixed===false && <button type="button" disabled={isBusy} className="sw-todo-action" onClick={()=>setPlanningId(task.id)}>Plan</button>}
              {!task.archived ? <>
                <button type="button" disabled={isBusy} onClick={() => beginEdit(task)} className="sw-todo-action" aria-label={`Edit ${task.title}`} title="Edit"><Pencil className="h-4 w-4" /><span>Edit</span></button>
                {task.done ? <button type="button" disabled={isBusy} onClick={() => toggle(task.id)} className="sw-todo-action" title="Reopen"><RotateCcw className="h-4 w-4" /><span>Reopen</span></button> :
                  <button type="button" disabled={isBusy} onClick={() => toggle(task.id)} className="sw-todo-action" title="Complete"><CheckCircle2 className="h-4 w-4" /><span>Complete</span></button>}
                <button type="button" disabled={isBusy} onClick={() => archiveTask(task.id)} className="sw-todo-action" title="Archive"><Archive className="h-4 w-4" /><span>Archive</span></button>
              </> : <>
                <button type="button" disabled={isBusy} onClick={() => restoreTask(task.id)} className="sw-todo-action" title="Restore to open tasks"><RotateCcw className="h-4 w-4" /><span>Restore</span></button>
                <button type="button" disabled={isBusy} onClick={() => remove(task.id)} className="sw-todo-action text-rose-300" title="Permanently delete"><Trash2 className="h-4 w-4" /><span>Delete</span></button>
              </>}
            </div>
            {planningId===task.id&&<TaskPlanningEditor task={task} onClose={()=>setPlanningId(null)} onSaved={data=>onPlanSaved(task.id,data)}/>}
          </>
        )}
      </div>
    );
  }


export default function CustomerTasks() {
  const {user,isAuthed}=useAuth();
  const accountId=user?.id;
  if(!isAuthed||accountId===null||accountId===undefined||!String(accountId).trim())return <p role="status">Verifying your account before opening tasks…</p>;
  return <AccountTasks key={String(accountId)} accountId={accountId}/>;
}

function AccountTasks({accountId}) {
  const nav = useNavigate();
  const key=storageKey(accountId);
  const [token]=useState(()=>getToken());
  const validSession=()=>Boolean(token)&&token===getToken();
  const [sessionValid,setSessionValid]=useState(validSession);
  const [tasks, setTasks] = useState(()=>readTasks(key));
  const [legacyExists]=useState(()=>{try{return Boolean(localStorage.getItem(LEGACY_STORAGE_KEY));}catch{return false;}});
  const [title, setTitle] = useState("");
  const [deadline,setDeadline]=useState(""),[priority,setPriority]=useState("NORMAL");
  const [editDeadline,setEditDeadline]=useState(""),[editPriority,setEditPriority]=useState("NORMAL");
  const [remoteTasks, setRemoteTasks] = useState([]);
  const [syncStatus, setSyncStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("grid");
  const [section, setSection] = useState("active");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const [planningId,setPlanningId]=useState(null);
  function onPlanSaved(id,data){if(!validSession())return;setRemoteTasks(rows=>rows.map(row=>row.id===id?{...row,raw:{...row.raw,...data}}:row));setPlanningId(null);}

  useEffect(() => {
    if(validSession())try{localStorage.setItem(key, JSON.stringify(tasks));}catch{setActionError("Device storage unavailable; local changes may not persist.");}
  }, [tasks,key]);

  useEffect(()=>{const verify=()=>{if(!validSession())setSessionValid(false);};window.addEventListener("storage",verify);window.addEventListener("focus",verify);const timer=setInterval(verify,250);return()=>{clearInterval(timer);window.removeEventListener("storage",verify);window.removeEventListener("focus",verify);};},[token]);

  useEffect(() => {
    let active = true;
    const reload = async () => {
      if(!validSession())return;
      try {
        const rows = await fetchPersonalCalendarEvents();
        if (!active||!validSession()) return;
        setRemoteTasks(rows.filter(row => String(row?.metadata?.entity_type || "").toUpperCase() === "TASK")
          .map(row => ({ id: "remote:" + row.id, remoteId: row.id, title: row.title, done: String(row.metadata?.task_status || "OPEN").toUpperCase() === "DONE", archived: String(row.metadata?.task_status || "OPEN").toUpperCase() === "ARCHIVED", created_at: row.created_at || row.start_at, raw: row })));
        setSyncStatus("ready");
      } catch {
        if (active) setSyncStatus("offline");
      }
    };
    reload();
    window.addEventListener("focus", reload);
    return () => { active = false; window.removeEventListener("focus", reload); };
  }, []);
  const allTasks = useMemo(() => [...remoteTasks, ...tasks], [remoteTasks, tasks]);
  const open = useMemo(() => allTasks.filter((task) => !task.done && !task.archived), [allTasks]);
  const done = useMemo(() => allTasks.filter((task) => task.done && !task.archived), [allTasks]);
  const archived = useMemo(() => allTasks.filter((task) => task.archived), [allTasks]);

  async function addTask(event) {
    event.preventDefault();
    const value = title.trim();
    if (!value || busy || !validSession()) return;
    setBusy(true);
    try {
      const startAt = new Date();
      const endAt = new Date(startAt.getTime() + 30 * 60000);
      const payload = {
        title: value,
        description: "",
        source: "MANUAL",
        start_at: startAt.toISOString(),
        end_at: endAt.toISOString(),
        all_day: false,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago",
        metadata: { entity_type: "TASK", task_status: "OPEN", task_priority: priority, ...(deadline ? {task_deadline: new Date(deadline).toISOString()} : {}), task_unscheduled: true, fixed: false },
      };
      const saved = await api.post("/personal-calendar/events/", payload);
      if(!validSession())return;
      if (!saved.data?.id) throw new Error("Missing task ID");
      setRemoteTasks(current => [{ id:"remote:"+saved.data.id, remoteId:saved.data.id, title:value, done:false, raw:saved.data, created_at:startAt.toISOString() }, ...current]);
      setSyncStatus("ready");
      setTitle("");setDeadline("");setPriority("NORMAL");
      window.dispatchEvent(new Event("syncworks:tasks-changed"));
    } catch {
      if(!validSession())return;
      // A failed request can have committed on the server. Never create an automatic duplicate.
      setActionError("Task save could not be confirmed. Your text is preserved. Check your task list before retrying.");
      setSyncStatus("offline");
    } finally { setBusy(false); }
  }

  // One mutation path for account-backed and device-local tasks.
  async function updateTask(id, changes) {
    if(!validSession())return false;
    const remote = remoteTasks.find(row => row.id === id);
    setActionError("");
    setPendingId(id);
    try {
      if (remote) {
        const nextStatus = (changes.archived ?? remote.archived) ? "ARCHIVED" : (changes.done ?? remote.done) ? "DONE" : "OPEN";
        const payload = {
          ...(changes.title !== undefined ? { title: changes.title } : {}),
          metadata: {
            ...(remote.raw?.metadata || {}),
            entity_type: "TASK",
            task_status: nextStatus,
            ...(changes.priority !== undefined ? {task_priority: changes.priority} : {}),
            ...(changes.deadline !== undefined ? {task_deadline: changes.deadline || null} : {}),
            ...(changes.archived === true ? { task_archived_at: new Date().toISOString() } : changes.archived === false ? { task_archived_at: null } : {}),
          },
        };
        const response = await api.patch(`/personal-calendar/events/${remote.remoteId}/`, payload);
        if(!validSession())return false;
        const next = response.data || {};
        setRemoteTasks(current => current.map(row => row.id === id ? {
          ...row,
          ...changes,
          raw: { ...row.raw, ...next, title: changes.title ?? row.title, metadata: { ...(row.raw?.metadata || {}), ...payload.metadata, ...(next.metadata || {}) } },
        } : row));
        setSyncStatus("ready");
      } else {
        setTasks(current => current.map(row => row.id === id ? { ...row, ...changes } : row));
      }
      window.dispatchEvent(new Event("syncworks:tasks-changed"));
      return true;
    } catch {
      setActionError("This task could not be updated. Please retry.");
      setSyncStatus("offline");
      return false;
    } finally {
      setPendingId(null);
    }
  }

  async function toggle(id) {
    const item = allTasks.find(row => row.id === id);
    if (!item) return;
    await updateTask(id, { done: !item.done, archived: false });
  }

  function beginEdit(task) {
    setEditingId(task.id);
    setEditTitle(task.title || "");setEditDeadline(localDeadline(taskDeadline(task)));setEditPriority(taskPriority(task));
    setActionError("");
  }

  async function saveEdit(id) {
    const value = editTitle.trim();
    if (!value) {
      setActionError("Enter a task title.");
      return;
    }
    if (await updateTask(id, { title: value, priority: editPriority, deadline: editDeadline ? new Date(editDeadline).toISOString() : null })) {
      setEditingId(null);
      setEditTitle("");
    }
  }

  async function archiveTask(id) {
    const item = allTasks.find(row => row.id === id);
    if (!item) return;
    await updateTask(id, { archived: true, done: item.done });
  }

  async function restoreTask(id) {
    await updateTask(id, { archived: false, done: false });
  }

  async function remove(id) {
    if(!validSession())return;
    const task = remoteTasks.find(row => row.id === id);
    setActionError("");
    setPendingId(id);
    try {
      if (!task) {
        setTasks(current => current.filter(row => row.id !== id));
      } else {
        await api.delete(`/personal-calendar/events/${task.remoteId}/`);
        if(!validSession())return;
        setRemoteTasks(current => current.filter(row => row.id !== id));
      }
    } catch {
      setActionError("Unable to delete this task. Please retry.");
    } finally {
      setPendingId(null);
    }
  }

  function askSync() {
    if(!validSession()||syncStatus!=="ready")return;
    const summary = open.length
      ? `I have ${open.length} open personal tasks: ${open.slice(0, 8).map((task) => task.title).join(", ")}. Help me prioritize what to do next and read the plan aloud.`
      : "My personal to-do list is clear. Review my connected day and tell me what I should focus on next.";
    sessionStorage.setItem("syncAssistantPendingPrompt", summary);
    nav(`/sync?return=${encodeURIComponent("/customer/tasks")}`);
  }


  if(!sessionValid||!validSession())return <p role="status">Session changed. Reopen Tasks after signing in.</p>;
  return (
    <DashboardShell locked className="sw-todo-shell-main" modeBarTitle="To-do" modeBarSubtitle="Personal tasks and reminders" maxWidth="max-w-[1600px]">
      <div className="sw-todo-workspace sw-todo-anchored">
        <section className="rounded-[1.7rem] border border-cyan-400/20 bg-[radial-gradient(circle_at_88%_10%,rgba(139,92,246,.18),transparent_30%),rgba(2,6,23,.94)] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-200">Personal tasks</div>
              <h1 className="mt-1 text-2xl font-black text-white">Keep the next thing obvious.</h1>
              <p className="mt-1 text-xs text-slate-400">To-dos are not calendar appointments. Only explicitly scheduled events block calendar time.</p>
              <p className="mt-1 text-[10px] text-cyan-200" role="status">{syncStatus === "ready" ? "Synced with your SyncWorks account" : syncStatus === "loading" ? "Loading your tasks…" : "Connection unavailable. Account tasks may be incomplete."}</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={askSync} disabled={syncStatus!=="ready"} className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-300/25 bg-violet-500/10 px-3 text-[11px] font-black text-violet-100"><Mic className="h-4 w-4" />Ask SYNC</button>
              <div className="flex rounded-xl border border-white/10 bg-black/20 p-1">
                <button type="button" onClick={() => setView("grid")} className={`grid h-8 w-8 place-items-center rounded-lg ${view === "grid" ? "bg-cyan-500/15 text-cyan-200" : "text-slate-500"}`} aria-label="Grid view"><Grid3X3 className="h-4 w-4" /></button>
                <button type="button" onClick={() => setView("list")} className={`grid h-8 w-8 place-items-center rounded-lg ${view === "list" ? "bg-cyan-500/15 text-cyan-200" : "text-slate-500"}`} aria-label="List view"><List className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
          <form onSubmit={addTask} className="mt-4 flex flex-wrap items-end gap-2">
            <input value={title} aria-label="Add a task" onChange={(event) => setTitle(event.target.value)} placeholder="Add a task…" className="h-11 flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-cyan-400/35" />
            <TaskFields deadline={deadline} setDeadline={setDeadline} priority={priority} setPriority={setPriority}/>
            <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-4 text-xs font-black text-white"><Plus className="h-4 w-4" />Add</button>
          </form>
        </section>

        {legacyExists&&<details className="sw-todo-legacy text-xs text-slate-300"><summary>Older device tasks preserved</summary><p>Hidden because their account ownership cannot be verified. No records were deleted.</p></details>}
        {actionError ? <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200" role="alert">{actionError}</div> : null}
        <nav className="sw-todo-tabs flex flex-wrap gap-2" aria-label="Task status">
          {[["active", "Open", open.length], ["completed", "Completed", done.length], ["archive", "Archive", archived.length]].map(([key,label,count]) =>
            <button key={key} type="button" aria-pressed={section === key} onClick={() => { setSection(key); setEditingId(null); }} className={`rounded-xl border px-4 py-2 text-xs font-black ${section === key ? "border-cyan-300 bg-cyan-500/20 text-cyan-100" : "border-white/15 bg-black/20 text-slate-300"}`}>{label} · {syncStatus==="ready"?count:"—"}</button>
          )}
        </nav>
        <section className="sw-todo-summary grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/[.04] p-4"><div className="text-[9px] font-black uppercase tracking-[.16em] text-cyan-200">Open</div><div className="mt-1 text-2xl font-black text-white">{syncStatus==="ready"?open.length:"—"}</div></div>
          <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/[.04] p-4"><div className="text-[9px] font-black uppercase tracking-[.16em] text-emerald-200">Completed</div><div className="mt-1 text-2xl font-black text-white">{syncStatus==="ready"?done.length:"—"}</div></div>
          <button type="button" onClick={askSync} disabled={syncStatus!=="ready"} className="rounded-2xl border border-violet-400/20 bg-violet-500/[.06] p-4 text-left"><div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.16em] text-violet-200"><Sparkles className="h-4 w-4" />SYNC Assist</div><div className="mt-1 text-sm font-black text-white">Prioritize my tasks</div></button>
        </section>

        <section className="sw-todo-list-layout grid gap-3">
          <div className="rounded-[1.5rem] border border-cyan-400/15 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-black uppercase tracking-[.16em] text-cyan-200">{section === "active" ? "Open" : section === "completed" ? "Completed" : "Archived"} · {syncStatus==="ready"?(section === "active" ? open.length : section === "completed" ? done.length : archived.length):"—"}</div>
              {section === "archive" && <span className="text-[10px] text-slate-400">Restore or permanently delete</span>}
            </div>
            <div className={`sw-todo-scroll mt-3 grid gap-2 ${view === "grid" ? "lg:grid-cols-2" : "grid-cols-1"}`}>
              {(section === "active" ? open : section === "completed" ? done : archived).length
                ? (section === "active" ? open : section === "completed" ? done : archived).map(task => <TaskRow key={task.id} task={task} editDeadline={editDeadline} setEditDeadline={setEditDeadline} editPriority={editPriority} setEditPriority={setEditPriority} compact={view === "grid"} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} pendingId={pendingId} toggle={toggle} beginEdit={beginEdit} saveEdit={saveEdit} archiveTask={archiveTask} restoreTask={restoreTask} remove={remove} cancelEdit={() => setEditingId(null)} planningId={planningId} setPlanningId={setPlanningId} onPlanSaved={onPlanSaved} />)
                : <div className="rounded-2xl border border-dashed border-white/10 p-5 text-xs text-slate-400">{syncStatus==="loading"?"Loading your account tasks…":syncStatus==="offline"?"Account tasks could not be loaded. Reopen Tasks to retry.":section === "active" ? "Nothing waiting on you." : section === "completed" ? "Completed tasks will appear here. Archive them when you want to clear this view." : "Your archive is empty."}</div>}
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
