import "./CustomerTasksMobileV34.css";
import "../styles/DesktopPersonalPages.css";
import "../styles/DesktopSpecialtyPages.css";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Archive, CheckCircle2, ChevronLeft, ChevronRight, Circle, Mic, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DashboardShell from "../components/dashboard/DashboardShell";
import TaskPlanningEditor from "../components/customer/TaskPlanningEditor";
import api, { getToken } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { fetchPersonalCalendarEvents } from "../api/personalCalendarAgenda";
import { categoryOfTask as taskCategory, taskFromEvent, createPersonalTask, updatePersonalTask } from "../api/personalTaskRecords";
import { TASK_VIEWS, buildTaskViews, localTaskDay, taskDate, taskDateLabel } from "./taskViews.mjs";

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
const priorityRank = {URGENT:0,HIGH:1,NORMAL:2,LOW:3};
const taskSortTime = task => {const {day,value}=taskDate(task);if(!day)return Infinity;return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(String(value))?day+"T00:00:00":value);};
const compareTasks=(a,b)=>(priorityRank[taskPriority(a)]??2)-(priorityRank[taskPriority(b)]??2)||(taskSortTime(a)-taskSortTime(b))||String(a.title||"").localeCompare(String(b.title||""));
const priorityLabel = value => {const label=String(value||"NORMAL");return label[0]+label.slice(1).toLowerCase();};
function TaskFields({deadline,setDeadline,priority,setPriority}) {
  return <div className="sw-todo-fields">
    <label>Due date (optional)<input aria-label="Task due date" type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
    <label>Priority<select aria-label="Task priority" value={priority} onChange={e=>setPriority(e.target.value)}>{priorities.map(p=><option key={p} value={p}>{priorityLabel(p)}</option>)}</select></label>
  </div>;
}

function TaskActions({task,isBusy,beginEdit,archiveTask,restoreTask,remove,setPlanningId,afterChoice=()=>{}}) {
  const choose = callback => { afterChoice(); callback(); };
  return <>
    {task.remoteId && !task.done && !task.archived && task.raw?.metadata?.task_unscheduled===true && task.raw?.metadata?.fixed===false &&
      <button type="button" disabled={isBusy} className="sw-todo-action" onClick={()=>choose(()=>setPlanningId(task.id))}>Plan</button>}
    {!task.archived ? <>
      <button type="button" disabled={isBusy} onClick={()=>choose(()=>beginEdit(task))} className="sw-todo-action" aria-label={`Edit ${task.title}`}><Pencil size={15}/>Edit</button>
      <button type="button" disabled={isBusy} onClick={()=>archiveTask(task.id)} className="sw-todo-action"><Archive size={15}/>Archive</button>
    </> : <>
      <button type="button" disabled={isBusy} onClick={()=>restoreTask(task.id)} className="sw-todo-action"><RotateCcw size={15}/>Restore</button>
      <button type="button" disabled={isBusy} onClick={()=>remove(task.id)} className="sw-todo-action sw-todo-danger"><Trash2 size={15}/>Delete permanently</button>
    </>}
  </>;
}

function TaskRow({ task, editDeadline, setEditDeadline, editPriority, setEditPriority, editingId, editTitle, setEditTitle, pendingId, toggle, beginEdit, saveEdit, archiveTask, restoreTask, remove, cancelEdit, planningId, setPlanningId, onPlanSaved, openDetails, today }) {
  const [actionsOpen,setActionsOpen]=useState(false);
  const isEditing = editingId === task.id;
  const isBusy = pendingId !== null;
  const savingThis = pendingId === task.id;
  const detailsLabel = `View details for ${task.title}`;
  return (
    <article className="sw-todo-task-row" data-state={task.archived?"archived":task.done?"done":"open"}>
      {isEditing ? (
        <form onSubmit={event=>{event.preventDefault();saveEdit(task.id);}} className="sw-todo-edit-form">
          <label>Task title<input autoFocus aria-label="Edit task title" maxLength={180} value={editTitle} onChange={event=>setEditTitle(event.target.value)}/></label>
          <TaskFields deadline={editDeadline} setDeadline={setEditDeadline} priority={editPriority} setPriority={setEditPriority}/>
          <div className="sw-todo-form-buttons">
            <button type="submit" disabled={isBusy} className="sw-todo-button sw-todo-primary">Save</button>
            <button type="button" disabled={savingThis} onClick={cancelEdit} className="sw-todo-button">Cancel</button>
          </div>
        </form>
      ) : <>
        {!task.archived ? <button type="button" disabled={isBusy} onClick={()=>toggle(task.id)} className="sw-todo-check" aria-busy={savingThis} aria-label={task.done?"Reopen task":"Complete task"}>
          {savingThis ? <span className="sw-todo-saving">…</span> : task.done ? <CheckCircle2 size={20}/> : <Circle size={20}/>}
        </button> : <div className="sw-todo-archived-icon" aria-hidden="true"><Archive size={17}/></div>}
        <button type="button" className="sw-todo-task-title" aria-label={detailsLabel} onClick={()=>openDetails(task.id)}>
          <strong>{task.title}</strong>
          <span className="sw-todo-task-meta">
            <span>{taskCategory(task)}</span>
            <span className="sw-todo-priority" data-priority={taskPriority(task)}>{priorityLabel(taskPriority(task))}</span>
            <span>{taskDateLabel(task,today)}</span>
            {task.raw?.metadata?.recurrence==="DAILY"&&<span>Daily</span>}
          </span>
        </button>
        <div className="sw-todo-row-actions">
          <button type="button" aria-label={`Actions for ${task.title}`} aria-expanded={actionsOpen} onClick={()=>setActionsOpen(value=>!value)} className="sw-todo-overflow"><MoreHorizontal size={20}/></button>
        </div>
        {actionsOpen&&<div className="sw-todo-action-panel"><TaskActions task={task} isBusy={isBusy} beginEdit={beginEdit} archiveTask={archiveTask} restoreTask={restoreTask} remove={remove} setPlanningId={setPlanningId} afterChoice={()=>setActionsOpen(false)}/></div>}
        {planningId===task.id&&<div className="sw-todo-action-panel"><TaskPlanningEditor task={task} onClose={()=>setPlanningId(null)} onSaved={data=>onPlanSaved(task.id,data)}/></div>}
      </>}
    </article>
  );
}

function TaskDetailsDialog({task,today,pendingId,actionError,onClose,toggle,beginEdit,archiveTask,restoreTask,remove,setPlanningId}) {
  const dialogRef=useRef(null);
  const titleId=useId();
  const busy=pendingId!==null;
  const close=()=>{if(dialogRef.current?.open)dialogRef.current.close();else onClose();};
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(dialog && !dialog.open) dialog.showModal();
  },[]);
  const finish=async(action,id)=>{ if(await action(id)) close(); };
  const description=task.raw?.description || task.description;
  const status=task.archived?"Archived":task.done?"Completed":"Open";
  return <dialog ref={dialogRef} className="sw-todo-details" aria-labelledby={titleId} onClose={onClose}>
    <header className="sw-todo-detail-header">
      <div><span className="sw-todo-status-label">{status}</span><h2 id={titleId}>{task.title}</h2></div>
      <button type="button" autoFocus className="sw-todo-overflow" aria-label="Close task details" onClick={close}><X size={20}/></button>
    </header>
    <dl className="sw-todo-detail-grid">
      <div><dt>Category</dt><dd>{taskCategory(task)}</dd></div>
      <div><dt>Priority</dt><dd className="sw-todo-priority" data-priority={taskPriority(task)}>{priorityLabel(taskPriority(task))}</dd></div>
      <div><dt>Schedule</dt><dd>{taskDateLabel(task,today)}</dd></div>
      <div><dt>Recurrence</dt><dd>{task.raw?.metadata?.recurrence || "None"}</dd></div>
    </dl>
    {typeof description==="string"&&description.trim()&&<div className="sw-todo-detail-description"><h3>Notes</h3><p>{description}</p></div>}
    {actionError&&<p role="alert" className="sw-todo-error">{actionError}</p>}
    <div className="sw-todo-detail-actions">
      {!task.archived&&<button type="button" className="sw-todo-button sw-todo-primary" onClick={()=>finish(toggle,task.id)} disabled={busy}>{task.done?<RotateCcw size={16}/>:<CheckCircle2 size={16}/>} {task.done?"Reopen task":"Complete task"}</button>}
      <TaskActions task={task} isBusy={busy} beginEdit={beginEdit} archiveTask={id=>finish(archiveTask,id)} restoreTask={id=>finish(restoreTask,id)} remove={id=>finish(remove,id)} setPlanningId={setPlanningId} afterChoice={close}/>
    </div>
  </dialog>;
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
  const [today,setToday]=useState(()=>localTaskDay());
  const [detailsId,setDetailsId]=useState(null);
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
        setRemoteTasks(rows.map(taskFromEvent).filter(Boolean));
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
  const views=useMemo(()=>buildTaskViews(allTasks,today),[allTasks,today]);
  const open=views.active;
  const sectionTasks=views[section];
  const detailTask=allTasks.find(task=>task.id===detailsId);
  const categories=useMemo(()=>[...new Set(sectionTasks.map(taskCategory))].sort(),[sectionTasks]);
  const visibleTasks=useMemo(()=> sectionTasks.filter(task=>(priorityFilter==="ALL"||taskPriority(task)===priorityFilter)&&(!categoryFilter||taskCategory(task)===categoryFilter)&&String(task.title||"").toLowerCase().includes(search.trim().toLowerCase())).sort(compareTasks),[sectionTasks,priorityFilter,categoryFilter,search]);
  const pageCount=Math.max(1,Math.ceil(visibleTasks.length/pageSize));
  const currentPage=Math.min(page,pageCount-1);
  const pageTasks=visibleTasks.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  useEffect(()=>{setPage(0);setEditingId(null);setPlanningId(null);},[section,search,priorityFilter,categoryFilter]);
  useEffect(()=>{const refreshDay=()=>setToday(localTaskDay());const timer=setInterval(refreshDay,60000);window.addEventListener("focus",refreshDay);return()=>{clearInterval(timer);window.removeEventListener("focus",refreshDay);};},[]);
  const pageBodyRef=useRef(null);
  useEffect(()=>{const element=pageBodyRef.current;if(!element||typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(([entry])=>{const rowHeight=Number.parseFloat(getComputedStyle(element).getPropertyValue("--task-page-row"))||72;setPageSize(Math.max(1,Math.min(12,Math.floor(entry.contentRect.height/rowHeight))));});observer.observe(element);return()=>observer.disconnect();},[sessionValid]);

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
      const saved = await createPersonalTask(api,{title:value,deadline,priority});
      if(!validSession())return;
      setRemoteTasks(current => [saved, ...current.filter(row=>row.id!==saved.id)]);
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
        const updated=await updatePersonalTask(api,remote,changes);
        if(!validSession())return false;
        setRemoteTasks(current=>current.map(row=>row.id===id?updated:row));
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
    if (!item) return false;
    return updateTask(id, { done: !item.done, archived: false });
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
    if (!item) return false;
    return updateTask(id, { archived: true, done: item.done });
  }

  async function restoreTask(id) {
    return updateTask(id, { archived: false, done: false });
  }

  async function remove(id) {
    if(!validSession()||mutationLock.current)return;
    mutationLock.current=true;
    readVersion.current++;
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
      window.dispatchEvent(new Event("syncworks:tasks-changed"));
      return true;
    } catch {
      if(validSession())setActionError("Unable to confirm deletion. Reload your tasks before retrying.");
      return false;
    } finally {
      mutationLock.current=false;
      setPendingId(null);
    }
  }

  function confirmRemove(id) {
    const item=allTasks.find(row=>row.id===id);
    if(!item?.archived||!window.confirm("Permanently delete this archived task? This cannot be undone."))return false;
    return remove(id);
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
  const filtered=Boolean(search.trim()||priorityFilter!=="ALL"||categoryFilter);
  const sectionLabel=TASK_VIEWS.find(view=>view.id===section)?.label||"Open";
  const emptyMessage=syncStatus==="loading"?"Loading your account tasks…":
    syncStatus==="offline"?"Account tasks could not be loaded. Reopen Tasks to retry.":filtered?"No matching tasks.":
    ({today:"Nothing due today. Open includes undated tasks.",upcoming:"No future-dated tasks.",active:"Nothing waiting on you.",completed:"No completed tasks.",archive:"Your archive is empty."})[section];
  const clearFilters=()=>{setSearch("");setCategoryFilter("");setPriorityFilter("ALL");};
  const selectView=id=>{setSection(id);setCategoryFilter("");setEditingId(null);setPlanningId(null);setPage(0);};
  const goPage=next=>{setEditingId(null);setPlanningId(null);setPage(next);pageBodyRef.current?.scrollTo({top:0});};
  return (
    <DashboardShell locked className="sw-todo-shell-main" modeBarTitle="To-do" modeBarSubtitle="Personal tasks and reminders" maxWidth="max-w-[1600px]">
      <div className="sw-todo-workspace sw-todo-anchored">
        <section className="sw-todo-panel sw-todo-header">
          <div className="sw-todo-header-line">
            <div className="sw-todo-heading">
              <h1>Tasks</h1>
              <p className="sw-todo-sync-status" role="status" data-status={syncStatus}><span aria-hidden="true"/>{syncStatus === "ready" ? "Synced with your SyncWorks account" : syncStatus === "loading" ? "Loading your tasks…" : "Connection unavailable. Account tasks may be incomplete."}</p>
            </div>
            <div className="sw-todo-header-actions">
              <button type="button" onClick={askSync} disabled={syncStatus!=="ready"} className="sw-todo-compact-button" aria-label="Ask Sydney to prioritize tasks"><Mic size={16}/> <span>Sydney</span></button>
              <button type="button" aria-expanded={addOpen} aria-controls="sw-task-add-form" onClick={()=>setAddOpen(value=>!value)} className="sw-todo-compact-button sw-todo-primary">{addOpen?<X size={16}/>:<Plus size={16}/>}<span>{addOpen?"Close":"New"}</span></button>
            </div>
          </div>
          {addOpen&&<form id="sw-task-add-form" onSubmit={addTask} className="sw-todo-add-form">
            <label>Task title<input autoFocus value={title} aria-label="Add a task" maxLength={180} onChange={event=>setTitle(event.target.value)} placeholder="What needs doing?"/></label>
            <TaskFields deadline={deadline} setDeadline={setDeadline} priority={priority} setPriority={setPriority}/>
            <button type="submit" disabled={busy||!title.trim()} className="sw-todo-button sw-todo-primary"><Plus size={16}/> {busy?"Saving…":"Add task"}</button>
          </form>}
        </section>

        {legacyExists&&<details className="sw-todo-legacy"><summary>Older device tasks preserved</summary><p>Hidden because their account ownership cannot be verified. No records were deleted.</p></details>}
        {actionError&&!detailTask&&<div className="sw-todo-error" role="alert">{actionError}</div>}

        <div className="sw-todo-panel sw-todo-controls">
          <nav className="sw-todo-tabs" aria-label="Task status">
            {TASK_VIEWS.map(({id,label})=>
              <button key={id} type="button" aria-pressed={section===id} onClick={()=>selectView(id)}><span>{label}</span><strong>{syncStatus==="ready"?views[id].length:"—"}</strong></button>
            )}
          </nav>
          <div className="sw-todo-filters">
            <div className="sw-todo-search"><Search size={16} aria-hidden="true"/><input type="search" aria-label="Search tasks" placeholder="Search tasks…" value={search} onChange={e=>setSearch(e.target.value)}/>{filtered&&<button type="button" className="sw-todo-filter-clear" aria-label="Clear task filters" onClick={clearFilters}><X size={15}/></button>}</div>
            <select aria-label="Filter tasks by priority" value={priorityFilter} onChange={e=>setPriorityFilter(e.target.value)}><option value="ALL">All priorities</option>{priorities.map(p=><option key={p} value={p}>{priorityLabel(p)}</option>)}</select>
            <select aria-label="Filter tasks by category" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select>
          </div>
        </div>
        <section className="sw-todo-list-layout" aria-label={`${sectionLabel} tasks`}>
          <div className="sw-todo-panel sw-todo-list-panel">
            <div className="sw-todo-list-heading">
              <h2>{sectionLabel}<span> · {syncStatus==="ready"?visibleTasks.length:"—"}</span></h2>
              <nav className="sw-todo-pagination" aria-label="Task pages">
                <button type="button" className="sw-todo-compact-button" disabled={currentPage===0} onClick={()=>goPage(currentPage-1)} aria-label="Previous page"><ChevronLeft size={16}/><span>Previous</span></button>
                <span aria-live="polite">{visibleTasks.length?currentPage*pageSize+1:0}–{Math.min(visibleTasks.length,(currentPage+1)*pageSize)} of {visibleTasks.length}</span>
                <button type="button" className="sw-todo-compact-button" disabled={currentPage+1>=pageCount} onClick={()=>goPage(currentPage+1)} aria-label="Next page"><span>Next</span><ChevronRight size={16}/></button>
              </nav>
            </div>
            {section==="today"&&<p className="sw-todo-view-hint">Includes overdue tasks. Undated tasks remain in Open.</p>}
            <div ref={pageBodyRef} className="sw-todo-scroll sw-todo-page-body">
              {pageTasks.length
                ? pageTasks.map(task => <TaskRow key={task.id} task={task} today={today} editDeadline={editDeadline} setEditDeadline={setEditDeadline} editPriority={editPriority} setEditPriority={setEditPriority} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} pendingId={pendingId} toggle={toggle} beginEdit={beginEdit} saveEdit={saveEdit} archiveTask={archiveTask} restoreTask={restoreTask} remove={confirmRemove} cancelEdit={()=>setEditingId(null)} planningId={planningId} setPlanningId={setPlanningId} onPlanSaved={onPlanSaved} openDetails={id=>{setActionError("");setDetailsId(id);}}/>)
                : <div className="sw-todo-empty" role="status">{emptyMessage}</div>}
            </div>
          </div>
        </section>
        {detailTask&&<TaskDetailsDialog key={detailTask.id} task={detailTask} today={today} pendingId={pendingId} actionError={actionError} onClose={()=>setDetailsId(null)} toggle={toggle} beginEdit={beginEdit} archiveTask={archiveTask} restoreTask={restoreTask} remove={confirmRemove} setPlanningId={setPlanningId}/>}
      </div>
    </DashboardShell>
  );
}
