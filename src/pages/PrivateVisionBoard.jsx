import React, {useEffect,useRef,useState} from "react";
import {Navigate,Link} from "react-router-dom";
import {useAuth} from "../auth/AuthContext";
import {ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,Download,Gift,Image,Settings2,Target,X} from "lucide-react";
import {YEAR,MONTH_NAMES,newBoard,storageKey,readBoard,normalizeBoard,progress,rewardReady,yearDay,inputNumber,setGoal,setReflection,parseBoardImport} from "./privateVisionBoardModel.mjs";
import "./PrivateVisionBoard.css";

const compact=(value)=>value===null?"Not recorded":new Intl.NumberFormat(undefined,{maximumFractionDigits:2,notation:"compact"}).format(value);
const displayProgress=g=>progress(g)===null?"Not recorded":progress(g)+"%";
const viewNames=[["goals","Goals",Target],["plan","Quarter",CalendarDays],["actions","Actions",CheckCircle2],["reflect","Journal",Image]];
const todayMonth=()=>{const d=new Date();return d.getFullYear()<YEAR?0:d.getFullYear()>YEAR?11:d.getMonth();};
function useBoardBounds(){
  const [bounds,setBounds]=useState({top:80,bottom:86});
  useEffect(()=>{
    let frame=0;
    const update=()=>{
      const viewport=window.visualViewport, top=viewport?.offsetTop||0, visibleEnd=Math.min(window.innerHeight,top+(viewport?.height||window.innerHeight));
      const header=document.querySelector("[data-syncworks-global-header]")?.getBoundingClientRect();
      const docks=Array.from(document.querySelectorAll("nav[data-simple-customer-nav],nav.sw-role-mobile-nav,.sw-global-sync-launcher")).map(el=>el.getBoundingClientRect()).filter(r=>r.height&&r.width);
      const start=Math.max(top,header?.height?header.bottom:top+12)+6;
      const end=Math.max(start, Math.min(visibleEnd,...docks.filter(r=>r.top>start).map(r=>r.top-6),visibleEnd-8));
      setBounds(prev=>prev.top===Math.round(start)&&prev.bottom===Math.round(window.innerHeight-end)?prev:{top:Math.round(start),bottom:Math.round(window.innerHeight-end)});
    };
    const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(queue):null;
    for(const el of document.querySelectorAll("[data-syncworks-global-header],nav[data-simple-customer-nav],nav.sw-role-mobile-nav,.sw-global-sync-launcher"))observer?.observe(el);
    const mutations=typeof MutationObserver==="function"?new MutationObserver(queue):null;
    mutations?.observe(document.body,{childList:true,subtree:true});
    queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);window.visualViewport?.addEventListener("scroll",queue);
    return()=>{cancelAnimationFrame(frame);observer?.disconnect();mutations?.disconnect();window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue);};
  },[]);
  return bounds;
}
async function localPhoto(file){
  if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>6*1024*1024)throw new Error("Select a JPG, PNG or WebP under 6 MB.");
  const url=URL.createObjectURL(file);
  try{
    const img=new window.Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("Could not open photo."));img.src=url;});
    if(!img.naturalWidth||!img.naturalHeight)throw new Error("Invalid photo.");
    const scale=Math.min(1,420/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Photo processing unavailable.");
    ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const thumb=canvas.toDataURL("image/jpeg",.72);
    if(thumb.length>150000)throw new Error("Try a smaller photo.");
    return thumb;
  }finally{URL.revokeObjectURL(url);}
}
async function downloadWallpaper(board){
  const canvas=document.createElement("canvas");canvas.width=1170;canvas.height=2532;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Image export unavailable.");
  ctx.fillStyle="#090909";ctx.fillRect(0,0,1170,2532);
  ctx.fillStyle="#cdbb94";ctx.font="bold 30px system-ui";ctx.fillText("SYNCWORKS   /   2027",80,610);
  ctx.fillStyle="#f4ede0";ctx.font="bold 64px Georgia";ctx.fillText(board.title,80,710,1010);
  if(board.annualWord){ctx.fillStyle="#cdbb94";ctx.font="35px system-ui";ctx.fillText(board.annualWord,80,770,1010);}
  board.goals.forEach((g,i)=>{
    const y=920+i*175, pct=progress(g);
    ctx.fillStyle="#f4ede0";ctx.font="bold 38px system-ui";ctx.fillText(g.title,80,y,740);
    ctx.fillStyle="#cdbb94";ctx.textAlign="right";ctx.font="27px system-ui";ctx.fillText(displayProgress(g),1090,y,280);ctx.textAlign="left";
    ctx.fillStyle="#33302c";ctx.fillRect(80,y+28,1010,10);
    if(pct!==null){ctx.fillStyle="#cdbb94";ctx.fillRect(80,y+28,1010*pct/100,10);}
  });
  ctx.fillStyle="#aeaaa2";ctx.font="30px system-ui";ctx.fillText("Daily decisions create a year of progress.",80,2160,1010);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("Could not create wallpaper.");
  const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="vision-2027-wallpaper.png";link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function GoalCard({goal,onOpen}){
  const pct=progress(goal);
  return <button className="pv-goal" type="button" onClick={onOpen} aria-label={"Edit goal: "+goal.title}>
    <span className="pv-kicker">{goal.group}</span>
    <strong>{goal.title}</strong>
    <span className="pv-value">{pct===null?"Not recorded":pct+"%"}</span>
    <div className="pv-bar" aria-hidden="true"><i style={{width:(pct??0)+"%"}}/></div>
    <small>{goal.target===null?"Set your target":compact(goal.current)+" / "+compact(goal.target)+(goal.unit?" "+goal.unit:"")}</small>
    {rewardReady(goal)&&<span className="pv-reward-tag">Reward eligible</span>}
  </button>;
}
function GoalEditor({goal,onSave}){
  const [draft,setDraft]=useState({...goal});
  const [target,setTarget]=useState(goal.target===null?"":String(goal.target));
  const [current,setCurrent]=useState(goal.current===null?"":String(goal.current));
  const change=(k,v)=>setDraft(p=>({...p,[k]:v}));
  return <form className="pv-form" onSubmit={e=>{e.preventDefault();onSave({...draft,target:inputNumber(target),current:inputNumber(current)});}}>
    <label>Goal name<input required maxLength={40} value={draft.title} onChange={e=>change("title",e.target.value)}/></label>
    <label>What success looks like<textarea rows={3} maxLength={300} value={draft.objective} onChange={e=>change("objective",e.target.value)}/></label>
    <label>Measure / unit<input placeholder="Hours, sessions, dollars, or a custom unit" maxLength={28} value={draft.unit} onChange={e=>change("unit",e.target.value)}/></label>
    <div className="pv-columns"><label>Target<input type="number" min=".001" max="1000000000000" step="any" inputMode="decimal" value={target} onChange={e=>setTarget(e.target.value)}/></label><label>Recorded progress<input type="number" min="0" max="1000000000000" step="any" inputMode="decimal" value={current} onChange={e=>setCurrent(e.target.value)}/></label></div>
    <p className="pv-muted">Blank progress stays unrecorded. These are manually entered amounts, not account or bank balances.</p>
    <label>Reward when the goal is achieved<input maxLength={150} value={draft.reward} onChange={e=>change("reward",e.target.value)}/></label>
    <label className="pv-check"><input type="checkbox" checked={draft.affordable} onChange={e=>change("affordable",e.target.checked)}/>Budget reviewed; reward would not strain it.</label>
    <small className="pv-muted">Rewards are an optional planning note only. Nothing is purchased or charged.</small>
    <button className="pv-primary" type="submit">Save goal</button>
  </form>;
}
function QuarterEditor({goal,quarter,onSave}){
  const [draft,setDraft]=useState(goal.milestones[quarter]);
  return <form className="pv-form" onSubmit={e=>{e.preventDefault();onSave(goal.milestones.map((m,i)=>i===quarter?{...draft,done:draft.done&&Boolean(draft.text.trim())}:m));}}>
    <label>Quarter {quarter+1} checkpoint<textarea maxLength={150} rows={4} value={draft.text} onChange={e=>setDraft(p=>({...p,text:e.target.value}))}/></label>
    <label className="pv-check"><input type="checkbox" disabled={!draft.text.trim()} checked={draft.done&&Boolean(draft.text.trim())} onChange={e=>setDraft(p=>({...p,done:e.target.checked}))}/>Checkpoint achieved</label>
    <button className="pv-primary" type="submit">Save checkpoint</button>
  </form>;
}
function ReflectionEditor({reflection,month,goals,onSave}){
  const [draft,setDraft]=useState(reflection||{month,goal:"",win:"",next:"",photo:""});
  const [photoError,setPhotoError]=useState("");
  const [reading,setReading]=useState(false);
  const update=(k,v)=>setDraft(p=>({...p,[k]:v}));
  async function addPhoto(event){
    const file=event.target.files?.[0];if(!file)return;
    setReading(true);setPhotoError("");
    try{update("photo",await localPhoto(file));}
    catch(error){setPhotoError(error.message||"Could not read photo.");}
    finally{setReading(false);event.target.value="";}
  }
  return <form className="pv-form" onSubmit={e=>{e.preventDefault();if(!reading)onSave(draft);}}>
    <label>Link to goal<select value={draft.goal} onChange={e=>update("goal",e.target.value)}><option value="">General journal</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
    <label>Win / memory<textarea maxLength={300} rows={3} value={draft.win} onChange={e=>update("win",e.target.value)}/></label>
    <label>Next month focus<textarea maxLength={300} rows={3} value={draft.next} onChange={e=>update("next",e.target.value)}/></label>
    <label>Optional local photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading} onChange={addPhoto}/></label>
    <p className="pv-muted">A small thumbnail is stored on this browser only, not uploaded. Avoid sensitive images on shared devices.</p>
    {draft.photo&&<div className="pv-photo-edit"><img src={draft.photo} alt="Journal thumbnail"/><button type="button" onClick={()=>update("photo","")}>Remove photo</button></div>}
    {photoError&&<p role="alert">{photoError}</p>}
    <button className="pv-primary" type="submit" disabled={reading}>{reading?"Preparing local photo…":"Save check-in"}</button>
  </form>;
}
function ActionEditor({people,goals,owner,onSave}){
  const [draft,setDraft]=useState({owner,goal:goals[0].id,text:""});
  return <form className="pv-form" onSubmit={e=>{e.preventDefault();if(draft.text.trim())onSave({...draft,text:draft.text.trim(),done:false,id:crypto.randomUUID?.()||String(Date.now())});}}>
    <label>Assigned to<select value={draft.owner} onChange={e=>setDraft(p=>({...p,owner:Number(e.target.value)}))}>{people.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>
    <label>Goal<select value={draft.goal} onChange={e=>setDraft(p=>({...p,goal:e.target.value}))}>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
    <label>Next action<input required maxLength={180} value={draft.text} onChange={e=>setDraft(p=>({...p,text:e.target.value}))}/></label>
    <p className="pv-muted">An assistant assignment is just a planning record. It does not start an automation or send a message.</p>
    <button className="pv-primary" type="submit">Add action</button>
  </form>;
}
function BoardSettings({board,onSave,onClear,onImport}){
  const [title,setTitle]=useState(board.title),[word,setWord]=useState(board.annualWord),[people,setPeople]=useState(board.people),[confirmClear,setConfirmClear]=useState(false);
  const [importText,setImportText]=useState(""),[importDraft,setImportDraft]=useState(null),[importError,setImportError]=useState("");
  function prepareImport(){try{setImportDraft(parseBoardImport(importText));setImportError("");}catch(error){setImportDraft(null);setImportError(error.message);}}
  function exportLocal(){const url=URL.createObjectURL(new Blob([JSON.stringify(board,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="vision-2027-board.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  return <form className="pv-form" onSubmit={e=>{e.preventDefault();onSave({title,annualWord:word,people});}}>
    <label>Board title<input required maxLength={50} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Word of the year<input maxLength={30} value={word} onChange={e=>setWord(e.target.value)}/></label>
    {people.map((name,i)=><label key={i}>{i===0?"Your action label":"Assistant action label"}<input required maxLength={25} value={name} onChange={e=>setPeople(old=>old.map((p,j)=>i===j?e.target.value:p))}/></label>)}
    <button className="pv-primary" type="submit">Save preferences</button>
    <p className="pv-muted">Founder preview · local to this browser. Not synchronized with other devices, backed up, or visible to OWL automatically.</p>
    <details className="pv-transfer"><summary>Import or export a local board</summary>
      <p className="pv-muted">Export creates a file containing your entered goals, notes and thumbnails. Keep it private. Import is local only and requires confirmation before replacing this browser’s board.</p>
      <button type="button" onClick={exportLocal}>Export board JSON</button>
      <label>Paste version 1 board JSON<textarea rows={4} maxLength={2200000} value={importText} onChange={e=>{setImportText(e.target.value);setImportDraft(null);setImportError("");}}/></label>
      {importDraft?<div className="pv-form"><p>Replace this device’s board with “{importDraft.title}” containing {importDraft.goals.length} goals, {importDraft.actions.length} actions and {importDraft.reflections.length} check-ins?</p><div className="pv-columns"><button type="button" onClick={()=>setImportDraft(null)}>Keep existing</button><button type="button" onClick={()=>onImport(importDraft)}>Confirm replace</button></div></div>:<button type="button" disabled={!importText.trim()} onClick={prepareImport}>Review import</button>}
      {importError&&<p role="alert">{importError}</p>}
    </details>
    {confirmClear?<div className="pv-columns"><button type="button" onClick={()=>setConfirmClear(false)}>Keep board</button><button type="button" onClick={onClear}>Confirm clear</button></div>:<button type="button" onClick={()=>setConfirmClear(true)}>Clear this device’s board</button>}
  </form>;
}
function Board({ownerId}){
  const key=storageKey(ownerId);
  const [board,setBoard]=useState(()=>{try{return readBoard(window.localStorage,key);}catch{return newBoard();}});
  const [view,setView]=useState("goals"),[quarter,setQuarter]=useState(0),[month,setMonth]=useState(todayMonth),[owner,setOwner]=useState(0),[page,setPage]=useState(0);
  const [modal,setModal]=useState(null),[notice,setNotice]=useState(""),[exporting,setExporting]=useState(false);
  const bounds=useBoardBounds(), dialogRef=useRef(null), trigger=useRef(null);
  const close=()=>{setModal(null);requestAnimationFrame(()=>trigger.current?.focus());};
  const open=(kind,event,extra={})=>{trigger.current=event.currentTarget;setModal({kind,...extra});setNotice("");};
  useEffect(()=>{const d=dialogRef.current;if(!d)return;if(modal&&!d.open)d.showModal();else if(!modal&&d.open)d.close();},[modal]);
  useEffect(()=>{document.addEventListener("visibilitychange",tick);function tick(){if(!document.hidden)setToday(yearDay());}return()=>document.removeEventListener("visibilitychange",tick);},[]);
  const [today,setToday]=useState(yearDay);
  useEffect(()=>{const interval=window.setInterval(()=>setToday(yearDay()),60000);return()=>window.clearInterval(interval);},[]);
  function save(next){
    const safe=normalizeBoard(next);setBoard(safe);
    try{window.localStorage.setItem(key,JSON.stringify(safe));setNotice("Saved on this device.");}catch{setNotice("Storage unavailable. Changes are temporary.");}
    if(modal)close();
  }
  const selectedGoal=board.goals.find(g=>g.id===modal?.goal);
  const assigned=board.actions.filter(a=>a.owner===owner), pages=Math.max(1,Math.ceil(assigned.length/3)), shown=assigned.slice(Math.min(page,pages-1)*3,Math.min(page,pages-1)*3+3);
  const reflection=board.reflections.find(r=>r.month===month), recorded=board.goals.filter(g=>progress(g)!==null).length, ready=board.goals.filter(rewardReady).length;
  const modalTitle=modal?.kind==="goal"?selectedGoal?.title:modal?.kind==="quarter"?selectedGoal?.title+" · Q"+(quarter+1):modal?.kind==="reflection"?MONTH_NAMES[month]+" check-in":modal?.kind==="action"?"Plan an action":"Board settings";
  const takeWallpaper=async()=>{setExporting(true);try{await downloadWallpaper(board);setNotice("Wallpaper exported. Save it as an image on your device.");}catch(error){setNotice(error.message||"Export failed.");}finally{setExporting(false);}};
  return <main className="pv-board" data-private-vision="true" style={{"--pv-top":bounds.top+"px","--pv-bottom":bounds.bottom+"px"}}>
    <header className="pv-header"><Link to="/customer" aria-label="Return to Personal Home"><ArrowLeft size={18}/></Link><span>PERSONAL / PRIVATE PREVIEW</span><button type="button" aria-label="Board settings" onClick={e=>open("settings",e)}><Settings2 size={19}/></button></header>
    <div className="pv-hero"><div><span className="pv-kicker">Build a year of intention</span><h1>{board.title}</h1>{board.annualWord&&<p>{board.annualWord}</p>}</div><div className="pv-day"><b>{today}<small>/365</small></b><span>DAY OF 2027</span></div></div>
    <div className="pv-strip"><span><Target size={15}/>{recorded}/6 measured</span><span><CheckCircle2 size={15}/>{board.actions.filter(a=>a.done).length} actions</span><span><Gift size={15}/>{ready} rewards ready</span></div>
    <nav className="pv-tabs" aria-label="Vision board sections">{viewNames.map(([id,label,Icon])=><button type="button" key={id} aria-pressed={view===id} onClick={()=>{setView(id);setNotice("");}}><Icon size={16}/><span>{label}</span></button>)}</nav>
    {view==="goals"&&<div className="pv-grid" aria-label="Six vision goals">{board.goals.map(g=><GoalCard key={g.id} goal={g} onOpen={e=>open("goal",e,{goal:g.id})}/>)}</div>}
    {view==="plan"&&<section className="pv-content"><div className="pv-selector" aria-label="Select quarter">{[0,1,2,3].map(q=><button type="button" key={q} aria-pressed={q===quarter} onClick={()=>setQuarter(q)}>Q{q+1}</button>)}</div><div className="pv-grid pv-quarter-grid">{board.goals.map(g=><button type="button" className="pv-goal" key={g.id} onClick={e=>open("quarter",e,{goal:g.id})}><span className="pv-kicker">{g.title}</span><strong>{g.milestones[quarter].text||"Set checkpoint"}</strong><small>{g.milestones[quarter].done?"✓ Achieved":g.milestones[quarter].text?"Planned":"Not set"}</small></button>)}</div></section>}
    {view==="actions"&&<section className="pv-content"><div className="pv-selector">{board.people.map((name,i)=><button type="button" key={i} aria-pressed={i===owner} onClick={()=>{setOwner(i);setPage(0);}}>{name}</button>)}</div><div className="pv-action-list">{shown.length?shown.map(a=><article key={a.id}><button type="button" className="pv-action-state" aria-label={a.done?"Mark action open":"Mark action done"} aria-pressed={a.done} onClick={()=>save({...board,actions:board.actions.map(x=>x.id===a.id?{...x,done:!x.done}:x)})}>{a.done?"✓":"○"}</button><div><strong>{a.text}</strong><small>{board.goals.find(g=>g.id===a.goal)?.title}</small></div><button type="button" aria-label={"Remove action: "+a.text} onClick={()=>save({...board,actions:board.actions.filter(x=>x.id!==a.id)})}><X size={16}/></button></article>):<p className="pv-empty">No actions planned for {board.people[owner]}. Add the next step.</p>}</div><div className="pv-list-controls"><button type="button" disabled={page<=0} onClick={()=>setPage(p=>Math.max(0,p-1))} aria-label="Previous actions"><ArrowLeft size={16}/></button><span>{Math.min(page,pages-1)+1}/{pages}</span><button type="button" disabled={page>=pages-1} onClick={()=>setPage(p=>Math.min(p+1,pages-1))} aria-label="Next actions"><ArrowRight size={16}/></button><button type="button" disabled={board.actions.length>=40} className="pv-primary" onClick={e=>open("action",e)}>Add action</button></div></section>}
    {view==="reflect"&&<section className="pv-content"><label className="pv-month">Review month<select value={month} onChange={e=>setMonth(Number(e.target.value))}>{MONTH_NAMES.map((name,i)=><option key={name} value={i}>{name}{board.reflections.some(r=>r.month===i)?" •":""}</option>)}</select></label><button type="button" className="pv-journal-card" onClick={e=>open("reflection",e)}>{reflection?.photo?<img src={reflection.photo} alt="Local month thumbnail"/>:<Image size={34}/>}<div><span className="pv-kicker">{MONTH_NAMES[month]} / {YEAR}</span><strong>{reflection?.win||"Capture a win"}</strong><small>{reflection?.next||"Add a reflection and next month's focus."}</small><span>{reflection?"Edit check-in":"Start check-in"} →</span></div></button><div className="pv-month-dots">{MONTH_NAMES.map((name,i)=><button type="button" aria-label={name+(board.reflections.some(r=>r.month===i)?" recorded":" not recorded")} key={i} aria-pressed={i===month} className={board.reflections.some(r=>r.month===i)?"recorded":""} onClick={()=>setMonth(i)}>{name.slice(0,1)}</button>)}</div></section>}
    <footer className="pv-footer"><div role="status" aria-live="polite">{notice||"Device-local preview · No account data sync"}</div><button type="button" disabled={exporting} onClick={takeWallpaper}><Download size={16}/><span>{exporting?"Exporting…":"Wallpaper"}</span></button></footer>
    <dialog ref={dialogRef} className="pv-dialog" aria-labelledby="pv-dialog-title" onCancel={close} onClose={()=>{if(modal)setModal(null);}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
      {modal&&<div className="pv-dialog-inner"><header><h2 id="pv-dialog-title">{modalTitle}</h2><button type="button" aria-label="Close editor" onClick={close}><X size={20}/></button></header><div className="pv-dialog-content">
        {modal.kind==="goal"&&selectedGoal&&<GoalEditor key={selectedGoal.id} goal={selectedGoal} onSave={patch=>save(setGoal(board,selectedGoal.id,patch))}/>}
        {modal.kind==="quarter"&&selectedGoal&&<QuarterEditor key={selectedGoal.id+quarter} goal={selectedGoal} quarter={quarter} onSave={milestones=>save(setGoal(board,selectedGoal.id,{milestones}))}/>}
        {modal.kind==="action"&&<ActionEditor people={board.people} goals={board.goals} owner={owner} onSave={action=>save({...board,actions:[...board.actions,action]})}/>}
        {modal.kind==="reflection"&&<ReflectionEditor key={month} reflection={reflection} month={month} goals={board.goals} onSave={entry=>save(setReflection(board,entry))}/>}
        {modal.kind==="settings"&&<BoardSettings board={board} onSave={patch=>save({...board,...patch})} onImport={save} onClear={()=>{try{window.localStorage.removeItem(key);setNotice("Board cleared on this device.");}catch{setNotice("Could not clear browser storage.");return;}setBoard(newBoard());close();}}/>}
      </div></div>}
    </dialog>
  </main>;
}
export default function PrivateVisionBoard(){
  const {user}=useAuth();
  // This component is mounted only inside the existing ProtectedRoute founderOnly gate.
  const id=String(user?.id||"");
  if(!storageKey(id))return <Navigate to="/customer" replace/>;
  return <Board key={id} ownerId={id}/>;
}
