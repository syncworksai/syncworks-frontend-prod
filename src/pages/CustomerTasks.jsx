import "./CustomerTasksMobileV34.css";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Archive, CheckCircle2, Circle, Mic, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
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
const displayDue = task => {const value=taskDeadline(task);if(value&&Number.isFinite(Date.parse(value)))return new Date(value).toLocaleString();const date=task.raw?.metadata?.due_date;return /^\d{4}-\d{2}-\d{2}$/.test(date||"")?date:"";};
const taskCategory = task => {const m=task.raw?.metadata||{};const explicit=m.task_category||m.planning_category||m.category||task.category;if(typeof explicit==="string"&&explicit.trim()){const label=explicit.trim().replace(/_/g," ");return ({finance:"Finance",property:"Property",health:"Health",projects:"Projects"})[label.toLowerCase()]||label;}const url=String(m.action_url||"");return url.startsWith("/customer/health")?"Health":url.startsWith("/customer/finance")?"Finance":/^(?:\/pm(?:\/|$)|\/customer\/property(?:\/|$))/.test(url)?"Property":m.project_id?"Projects":"Uncategorized";};
const priorityRank = {URGENT:0,HIGH:1,NORMAL:2,LOW:3};
const compareTasks=(a,b)=>(priorityRank[taskPriority(a)]??2)-(priorityRank[taskPriority(b)]??2)||(Date.parse(taskDeadline(a)||a.raw?.metadata?.due_date||"")||Infinity)-(Date.parse(taskDeadline(b)||b.raw?.metadata?.due_date||"")||Infinity)||String(a.title||"").localeCompare(String(b.title||""));
function TaskFields({deadline,setDeadline,priority,setPriority}) { return <div className="flex flex-wrap items-center gap-2"><label className="grid gap-1 text-xs">Due date (optional)<input aria-label="Task due date" type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)} className="rounded-xl border border-white/20 bg-transparent p-2 text-base"/></label><label className="grid gap-1 text-xs">Priority<select aria-label="Task priority" value={priority} onChange={e=>setPriority(e.target.value)} className="rounded-xl border border-white/20 bg-slate-900 p-2 text-base">{priorities.map(p=><option key={p} value={p}>{p[0]+p.slice(1).toLowerCase()}</option>)}</select></label></div>; }

function TaskRow({ task, editDeadline, setEditDeadline, editPriority, setEditPriority, compact = false, editingId, editTitle, setEditTitle, pendingId, toggle, beginEdit, saveEdit, archiveTask, restoreTask, remove, cancelEdit, planningId, setPlanningId, onPlanSaved }) {
    const [actionsOpen,setActionsOpen]=useState(false);
    const isEditing = editingId === task.id;
    const isBusy = pendingId === task.id;
    return (
      <div className="sw-todo-task-row group flex flex-wrap items-center gap-2 rounded-lg p-2">
        {isEditing ? (
          <form onSubmit={(event) => { event.preventDefault(); saveEdit(task.id); }} className="flex w-full min-w-0 flex-wrap items-center gap-2">
            <input autoFocus aria-label="Edit task title" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-cyan-400/30 bg-slate-950 px-3 text-base text-white" />
            <TaskFields deadline={editDeadline} setDeadline={setEditDeadline} priority={editPriority} setPriority={setEditPriority}/>
            <button type="submit" disabled={isBusy} className="h-10 rounded-xl bg-cyan-500 px-3 text-xs font-black text-slate-950">Save</button>
            <button type="button" onClick={cancelEdit} className="h-10 rounded-xl border border-white/15 px-3 text-xs">Cancel</button>
          </form>
        ) : (
          <>
            {!task.archived ? <button type="button" disabled={isBusy} onClick={() => toggle(task.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-slate-950/70 text-cyan-200" aria-busy={isBusy} aria-label={task.done ? "Reopen task" : "Complete task"}>
              {isBusy ? <span className="text-[9px]">Saving</span> : task.done ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Circle className="h-4 w-4" />}
            </button> : <Archive className="h-4 w-4 shrink-0 text-slate-400" />}
            <div className={`min-w-0 flex-1 text-[12px] font-bold ${task.done ? "text-slate-400 line-through" : "text-white"}`}>{task.title}<div className="mt-1 text-xs font-normal opacity-80">{taskCategory(task)} · {taskPriority(task)}{displayDue(task)?" · Due "+displayDue(task):""}{task.raw?.metadata?.recurrence==="DAILY"?" · Daily":""}</div></div>
            <div className="sw-todo-row-actions"><button type="button" aria-label={`Actions for ${task.title}`} aria-expanded={actionsOpen} onClick={()=>setActionsOpen(v=>!v)} className="sw-todo-overflow"><MoreHorizontal size={19}/></button>
              {actionsOpen&&<div className="sw-todo-action-panel">
              {task.remoteId && !task.done && !task.archived && task.raw?.metadata?.task_unscheduled===true && task.raw?.metadata?.fixed===false && <button type="button" disabled={isBusy} className="sw-todo-action" onClick={()=>{setActionsOpen(false);setPlanningId(task.id);}}>Plan</button>}
              {!task.archived ? <>
                <button type="button" disabled={isBusy} onClick={() => {setActionsOpen(false);beginEdit(task);}} className="sw-todo-action" aria-label={`Edit ${task.title}`} title="Edit"><Pencil className="h-4 w-4" /><span>Edit</span></button>
                <button type="button" disabled={isBusy} onClick={() => archiveTask(task.id)} className="sw-todo-action" title="Archive"><Archive className="h-4 w-4" /><span>Archive</span></button>
              </> : <>
                <button type="button" disabled={isBusy} onClick={() => restoreTask(task.id)} className="sw-todo-action" title="Restore to open tasks"><RotateCcw className="h-4 w-4" /><span>Restore</span></button>
                <button type="button" disabled={isBusy} onClick={() => remove(task.id)} className="sw-todo-action text-rose-300" title="Permanently delete"><Trash2 className="h-4 w-4" /><span>Delete</span></button>
              </>}</div>}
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
  const [search,setSearch]=useState("");
  const [priorityFilter,setPriorityFilter]=useState("ALL");
  const [categoryFilter,setCategoryFilter]=useState("");
  const [page,setPage]=useState(0);
  const [addOpen,setAddOpen]=useState(false);
  const [pageSize,setPageSize]=useState(4);
  const [section, setSection] = useState("active");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const mutationLock=useRef(false);
  const readVersion=useRef(0);
  const [planningId,setPlanningId]=useState(null);
  function onPlanSaved(id,data){if(!validSession())return;setRemoteTasks(rows=>rows.map(row=>row.id===id?{...row,raw:{...row.raw,...data}}:row));setPlanningId(null);}

  useEffect(() => {
    if(validSession())try{localStorage.setItem(key, JSON.stringify(tasks));}catch{setActionError("Device storage unavailable; local changes may not persist.");}
  }, [tasks,key]);

  useEffect(()=>{const verify=()=>{if(!validSession())setSessionValid(false);};window.addEventListener("storage",verify);window.addEventListener("focus",verify);const timer=setInterval(verify,250);return()=>{clearInterval(timer);window.removeEventListener("storage",verify);window.removeEventListener("focus",verify);};},[token]);

  useEffect(() => {
    let active = true;
    const reload = async () => {
      if(!validSession()||mutationLock.current)return;
      const version=++readVersion.current;
      try {
        const rows = await fetchPersonalCalendarEvents();
        if (!active||!validSession()||version!==readVersion.current) return;
        setRemoteTasks(rows.filter(row => String(row?.metadata?.entity_type || "").toUpperCase() === "TASK")
          .map(row => ({ id: "remote:" + row.id, remoteId: row.id, title: row.title, done: String(row.metadata?.task_status || "OPEN").toUpperCase() === "DONE", archived: String(row.metadata?.task_status || "OPEN").toUpperCase() === "ARCHIVED", created_at: row.created_at || row.start_at, raw: row })));
        setSyncStatus("ready");
      } catch {
        if (active&&version===readVersion.current) setSyncStatus("offline");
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
  const sectionTasks=section==="active"?open:section==="completed"?done:archived;
  const categories=useMemo(()=>[...new Set(sectionTasks.map(taskCategory))].sort(),[sectionTasks]);
  const visibleTasks=useMemo(()=> sectionTasks.filter(task=>(priorityFilter==="ALL"||taskPriority(task)===priorityFilter)&&(!categoryFilter||taskCategory(task)===categoryFilter)&&String(task.title||"").toLowerCase().includes(search.trim().toLowerCase())).sort(compareTasks),[sectionTasks,priorityFilter,categoryFilter,search]);
  const pageCount=Math.max(1,Math.ceil(visibleTasks.length/pageSize));
  const currentPage=Math.min(page,pageCount-1);
  const pageTasks=visibleTasks.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  useEffect(()=>{setPage(0);setEditingId(null);setPlanningId(null);},[section,search,priorityFilter,categoryFilter]);
  useEffect(()=>{const element=document.querySelector(".sw-todo-page-body");if(!element||typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(([entry])=>{setPageSize(Math.max(1,Math.min(12,Math.floor(entry.contentRect.height/76))));});observer.observe(element);return()=>observer.disconnect();},[sessionValid]);

  async function addTask(event) {
    event.preventDefault();
    const value = title.trim();
    if (!value || busy || !validSession()) return;
    if(mutationLock.current)return;
    mutationLock.current=true;
    readVersion.current++;
    setActionError("");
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
      const saved = await api.post("/personal-calendar/events/", payload, {timeout:45000});
      if(!validSession())return;
      if (!saved.data?.id) throw new Error("Missing task ID");
      setRemoteTasks(current => [{ id:"remote:"+saved.data.id, remoteId:saved.data.id, title:value, done:false, raw:saved.data, created_at:startAt.toISOString() }, ...current]);
      setSyncStatus("ready");
      setTitle("");setDeadline("");setPriority("NORMAL");setAddOpen(false);setSection("active");setCategoryFilter("");setPriorityFilter("ALL");setSearch("");setPage(0);
      window.dispatchEvent(new Event("syncworks:tasks-changed"));
    } catch {
      if(!validSession())return;
      // A failed request can have committed on the server. Never create an automatic duplicate.
      setActionError("Task save could not be confirmed. Your text is preserved. Check your task list before retrying.");
      setSyncStatus("offline");
    } finally { mutationLock.current=false; setBusy(false); }
  }

  // One mutation path for account-backed and device-local tasks.
  async function updateTask(id, changes) {
    if(!validSession()||mutationLock.current)return false;
    mutationLock.current=true;
    readVersion.current++;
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
        const response = await api.patch(`/personal-calendar/events/${remote.remoteId}/`, payload, {timeout:45000});
        if(!validSession())return false;
        const next = response.data || {};
        if(String(next.id)!==String(remote.remoteId)||next.metadata?.task_status!==nextStatus)throw new Error("Task status not confirmed");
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
      setActionError("Task update could not be confirmed. Reopen Tasks to check the saved status before retrying.");
      setSyncStatus("offline");
      return false;
    } finally {
      mutationLock.current=false;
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
        <section className="sw-todo-panel sw-todo-header rounded-xl p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              
              <h1 className="mt-1 text-2xl font-black text-white">Tasks</h1>
              
              <p className="mt-1 text-[10px] text-cyan-200" role="status">{syncStatus === "ready" ? "Synced with your SyncWorks account" : syncStatus === "loading" ? "Loading your tasks…" : "Connection unavailable. Account tasks may be incomplete."}</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={askSync} disabled={syncStatus!=="ready"} className="sw-todo-compact-button" aria-label="Ask Sydney to prioritize tasks"><Mic size={15}/> <span>Sydney</span></button><button type="button" aria-expanded={addOpen} onClick={()=>setAddOpen(v=>!v)} className="sw-todo-compact-button"><Plus size={15}/> New</button>

            </div>
          </div>
          {addOpen&&<form onSubmit={addTask} className="sw-todo-add-form flex flex-wrap items-end gap-2">
            <input value={title} aria-label="Add a task" onChange={(event) => setTitle(event.target.value)} placeholder="Add a task…" className="h-11 flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-cyan-400/35" />
            <TaskFields deadline={deadline} setDeadline={setDeadline} priority={priority} setPriority={setPriority}/>
            <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-4 text-xs font-black text-white"><Plus className="h-4 w-4" />Add</button>
          </form>}
        </section>

        {legacyExists&&<details className="sw-todo-legacy text-xs text-slate-300"><summary>Older device tasks preserved</summary><p>Hidden because their account ownership cannot be verified. No records were deleted.</p></details>}
        {actionError ? <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200" role="alert">{actionError}</div> : null}
        <nav className="sw-todo-tabs flex flex-wrap gap-2" aria-label="Task status">
          {[["active", "Open", open.length], ["completed", "Completed", done.length], ["archive", "Archive", archived.length]].map(([key,label,count]) =>
            <button key={key} type="button" aria-pressed={section === key} onClick={() => { setSection(key); setCategoryFilter("");setEditingId(null); }} className={`rounded-xl border px-4 py-2 text-xs font-black ${section === key ? "border-cyan-300 bg-cyan-500/20 text-cyan-100" : "border-white/15 bg-black/20 text-slate-300"}`}>{label} · {syncStatus==="ready"?count:"—"}</button>
          )}
        </nav>
        <div className="sw-todo-filters"><input type="search" aria-label="Search tasks" placeholder="Search tasks…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter tasks by priority" value={priorityFilter} onChange={e=>setPriorityFilter(e.target.value)}><option value="ALL">All priorities</option>{priorities.map(p=><option key={p} value={p}>{p}</option>)}</select><select aria-label="Filter tasks by category" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></div>

        <section className="sw-todo-list-layout grid gap-3">
          <div className="sw-todo-panel rounded-xl p-3">
            <div className="sw-todo-list-heading flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] font-black uppercase tracking-[.16em] text-cyan-200">{section === "active" ? "Open" : section === "completed" ? "Completed" : "Archived"} · {syncStatus==="ready"?(section === "active" ? open.length : section === "completed" ? done.length : archived.length):"—"}</div>
<nav className="sw-todo-pagination" aria-label="Task pages"><button type="button" className="sw-todo-compact-button" disabled={currentPage===0} onClick={()=>{setEditingId(null);setPlanningId(null);setPage(currentPage-1);}}>Previous</button><span aria-live="polite">{visibleTasks.length?currentPage*pageSize+1:0}–{Math.min(visibleTasks.length,(currentPage+1)*pageSize)} of {visibleTasks.length}</span><button type="button" className="sw-todo-compact-button" disabled={currentPage+1>=pageCount} onClick={()=>{setEditingId(null);setPlanningId(null);setPage(currentPage+1);}}>Next</button></nav>
            </div>
            <div className="sw-todo-scroll sw-todo-page-body mt-1 grid grid-cols-1 gap-1">
              {pageTasks.length
                ? pageTasks.map(task => <TaskRow key={task.id} task={task} editDeadline={editDeadline} setEditDeadline={setEditDeadline} editPriority={editPriority} setEditPriority={setEditPriority} compact={true} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} pendingId={pendingId} toggle={toggle} beginEdit={beginEdit} saveEdit={saveEdit} archiveTask={archiveTask} restoreTask={restoreTask} remove={remove} cancelEdit={() => setEditingId(null)} planningId={planningId} setPlanningId={setPlanningId} onPlanSaved={onPlanSaved} />)
                : <div className="rounded-2xl border border-dashed border-white/10 p-5 text-xs text-slate-400">{syncStatus==="loading"?"Loading your account tasks…":syncStatus==="offline"?"Account tasks could not be loaded. Reopen Tasks to retry.":search.trim()||priorityFilter!=="ALL"||categoryFilter?"No matching tasks.":section === "active" ? "Nothing waiting on you." : section === "completed" ? "Completed tasks will appear here. Archive them when you want to clear this view." : "Your archive is empty."}</div>}
            </div>

          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
