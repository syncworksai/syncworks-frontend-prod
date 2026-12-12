import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BriefcaseBusiness, ChevronRight, ChevronUp, ChevronDown, Grip, MessageCircle, RefreshCw, RotateCcw, Users, Send, X, Sparkles, Maximize2, LoaderCircle, Settings, SquarePen, Headphones } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";
import {readPilotDock, invalidatePilotDock} from "../../api/pilotDockReads";
import {getWorkspaceRecords,addVictoriaTask,markWorkspaceTask,itemType} from "../../api/syncWorkspaceRecords";
import {getLiveWeather} from "../../api/liveContext";
import {getBrowserCurrentLocation} from "../../api/locationContext";
import { AVATARS, getAvatarPhotoForUser } from "../sync/JarvisAvatar";
import {getPilotAgentsForUser} from "../sync/pilotAgentRoster";
import "./OfficeAgentDockV27.css";

// One source of truth for the private-pilot employees. Membership is NOT live
// activity or proof that an agent is currently executing a task.
export default function OfficeAgentDock({ user, placement = "home", theme = "future", openSignal = 0, initialAgentId = "executive-female", initialPanel = "chat", visible = true, onDismiss }) {
  const nav = useNavigate();
  const permitted = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const [employees, setEmployees] = useState([]);
  const [fetchState, setFetchState] = useState("loading");
  const [version, setVersion] = useState(0);
  const [teamOpen,setTeamOpen]=useState(false);
  const [selected, setSelected] = useState(()=>placement==="launcher"?initialAgentId:null);
  useEffect(()=>{if(placement==="launcher"&&openSignal)setSelected(initialAgentId);},[placement,openSignal,initialAgentId]);
  const [workRefresh, setWorkRefresh] = useState(0);
  const [panel,setPanel]=useState(initialPanel);
  const [quickBrief,setQuickBrief]=useState(initialPanel==="brief");
  const briefAttempt=useRef(false);
  const [readBrief,setReadBrief]=useState(false);
  const [reviewOpen,setReviewOpen]=useState(false);
  const [scheduleOpen,setScheduleOpen]=useState(false);
  const [scheduleDraft,setScheduleDraft]=useState(null);
  const [scheduleKeys,setScheduleKeys]=useState([]);
  const [scheduleBusy,setScheduleBusy]=useState(false);
  const [scheduleNotice,setScheduleNotice]=useState("");
  async function buildSchedule(){
    if(scheduleBusy)return;
    setPanel("brief");setScheduleOpen(true);setReadBrief(false);setShowPlan(false);setShowArchive(false);setTodoOpen(false);setReviewOpen(false);
    setScheduleBusy(true);setScheduleNotice("");setScheduleDraft(null);setScheduleKeys([]);
    try{
      const {data}=await api.post("/sync-ai/assist/pilot/chief/schedule/",{mode:"preview"},{timeout:45000});
      setScheduleDraft(data);setScheduleKeys((data.proposed||[]).map(e=>e.key));
    }catch{setScheduleNotice("Could not build schedule. No calendar changes were made. Please retry.");}
    finally{setScheduleBusy(false);}
  }
  async function applySchedule(){
    if(scheduleBusy||!scheduleKeys.length)return;
    setScheduleBusy(true);setScheduleNotice("");
    try{
      const {data}=await api.post("/sync-ai/assist/pilot/chief/schedule/",{mode:"apply",approved_keys:scheduleKeys},{timeout:45000});
      setScheduleNotice((data.created_ids||[]).length+" calendar blocks saved. Existing appointments were preserved. Refresh the preview before adding anything else.");
      setScheduleKeys([]);setScheduleDraft(null);
      window.dispatchEvent(new Event("syncworks:tasks-changed"));setWorkRefresh(v=>v+1);
    }catch{setScheduleNotice("Save could not be confirmed. Rebuild the preview before retrying.");}
    finally{setScheduleBusy(false);}
  }

  const autoPlanDate=useRef("");
  useEffect(()=>{
    if(!permitted||selected!=="executive-female"||panel!=="brief"||quickBrief)return;
    const today=new Date().toLocaleDateString("en-CA");
    if(autoPlanDate.current===today||scheduleBusy)return;
    autoPlanDate.current=today;
    let alive=true;
    setScheduleBusy(true);
    api.post("/sync-ai/assist/pilot/chief/schedule/",{mode:"auto"},{timeout:45000}).then(({data})=>{
      if(!alive)return;
      setScheduleDraft(data);setScheduleKeys((data.proposed||[]).map(e=>e.key));
      setScheduleNotice("Your schedule is saved in the shared calendar. "+(data.created_ids||[]).length+" new blocks added.");window.dispatchEvent(new Event("syncworks:tasks-changed"));
    }).catch(()=>{if(alive){autoPlanDate.current="";setScheduleNotice("Automatic plan unavailable. Use Build my schedule to retry.");}}).finally(()=>{if(alive)setScheduleBusy(false);});
    return()=>{alive=false;autoPlanDate.current="";setScheduleBusy(false);};
  },[permitted,selected,panel,quickBrief]);
  const [outlookRange,setOutlookRange]=useState("today");
  const [showPlan,setShowPlan]=useState(false);
  const [showArchive,setShowArchive]=useState(false);
  const [archiveRows,setArchiveRows]=useState([]);
  const [archiveNotice,setArchiveNotice]=useState("");
  const [archiveBusy,setArchiveBusy]=useState(false);
  async function archiveBrief(){
    if(!brief||archiveBusy)return;
    setArchiveBusy(true);setArchiveNotice("");
    try{await api.post("/sync-ai/assist/pilot/chief/archive/",{generated_at:brief.generated_at,text:narrative.join("\n\n")});setArchiveNotice("Briefing saved.");if(showArchive){const {data}=await api.get("/sync-ai/assist/pilot/chief/archive/");setArchiveRows(data.briefings||[]);}}
    catch{setArchiveNotice("Unable to save briefing. Please retry.");}finally{setArchiveBusy(false);}
  }
  async function openArchive(){
    if(showArchive){setShowArchive(false);return;}
    setShowArchive(true);setArchiveBusy(true);setArchiveNotice("");
    try{const {data}=await api.get("/sync-ai/assist/pilot/chief/archive/");setArchiveRows(data.briefings||[]);}catch{setArchiveNotice("Archive unavailable.");}finally{setArchiveBusy(false);}
  }

  const [noteDrafts,setNoteDrafts]=useState({});
  const [noteBusy,setNoteBusy]=useState(null);
  const [noteNotice,setNoteNotice]=useState("");
  async function saveTaskNote(id){
    setNoteBusy(id);setNoteNotice("");
    try{
      const {data:row}=await api.get("/personal-calendar/events/"+encodeURIComponent(id)+"/");
      if(itemType(row)!=="TASK")throw Error("Not a task");
      const note=String(noteDrafts[id]??row.metadata?.task_note??"").slice(0,4000);
      const {data:updated}=await api.patch("/personal-calendar/events/"+encodeURIComponent(id)+"/",{metadata:{...row.metadata,task_note:note}});
      setTodoRows(old=>old.map(t=>t.id===id?updated:t));
      setDailyReview(old=>old?{...old,tasks:old.tasks.map(t=>t.id===id?{...t,note}:t)}:old);
      setNoteNotice("Note saved.");window.dispatchEvent(new Event("syncworks:tasks-changed"));
    }catch{setNoteNotice("Note could not be saved. Retry.");}finally{setNoteBusy(null);}
  }
  function taskNotes(t){
    return <details className="sw-ai-task-note"><summary>Notes</summary><textarea aria-label={"Notes for "+t.title} maxLength={4000} rows={3} value={noteDrafts[t.id]??t.note??t.metadata?.task_note??""} onChange={e=>setNoteDrafts(old=>({...old,[t.id]:e.target.value}))}/><button type="button" disabled={noteBusy!==null} onClick={()=>saveTaskNote(t.id)}>{noteBusy===t.id?"Saving…":"Save note"}</button></details>;
  }
  const [todoRows,setTodoRows]=useState([]);
  const [todoReady,setTodoReady]=useState(false);
  const [todoBusy,setTodoBusy]=useState(false);
  const [todoNotice,setTodoNotice]=useState("");
  const [todoDraft,setTodoDraft]=useState("");
  const [todoOpen,setTodoOpen]=useState(false);
  const [dailyReview,setDailyReview]=useState(null);
  const [reviewBusy,setReviewBusy]=useState(false);
  const [reviewError,setReviewError]=useState("");
  async function runDailyReview(ids=[]){
    if(reviewBusy)return;
    setReviewBusy(true);setReviewError("");
    try{const {data}=await api.post("/sync-ai/assist/pilot/chief/daily-review/",{completed_task_ids:ids},{timeout:45000});setDailyReview(data);window.dispatchEvent(new Event("syncworks:tasks-changed"));}
    catch{setReviewError("Daily review unavailable. Retry to reconcile your tasks.");}
    finally{setReviewBusy(false);}
  }

  async function loadTodos(){
    setTodoBusy(true);setTodoNotice("");
    try{setTodoRows((await getWorkspaceRecords()).filter(t=>itemType(t)==="TASK"));setTodoReady(true);}
    catch{setTodoReady(false);setTodoNotice("Task records unavailable. Retry before adding tasks.");}
    finally{setTodoBusy(false);}
  }
  async function saveAction(action){
    if(todoBusy||!action.title)return;
    setTodoBusy(true);setTodoNotice("");
    try{
      const fresh=(await getWorkspaceRecords()).filter(t=>itemType(t)==="TASK");
      const existing=fresh.find(t=>t.metadata?.sydney_action_key===action.key&&t.metadata?.task_status!=="DONE");
      if(existing){setTodoRows(fresh);setTodoReady(true);setTodoNotice("Already on your task list.");return;}
      const row=await addVictoriaTask(action.title.slice(0,180),{description:action.detail||"",metadata:{sydney_action_key:action.key,action_url:action.url}});
      setTodoRows([...fresh,row]);setTodoReady(true);setTodoOpen(true);setTodoDraft("");setTodoNotice("Task saved.");
    }catch{setTodoNotice("Unable to confirm task save. Refresh before retrying.");}
    finally{setTodoBusy(false);}
  }
  async function finishTodo(row,status){
    setTodoBusy(true);setTodoNotice("");
    try{await markWorkspaceTask(row,status);setTodoRows(old=>old.map(t=>t.id===row.id?{...t,metadata:{...t.metadata,task_status:status}}:t));}
    catch{setTodoNotice("Unable to save task status.");}finally{setTodoBusy(false);}
  }
  const [brief,setBrief]=useState(null);
  const [correspondence,setCorrespondence]=useState({state:"idle",items:[]});
  const [briefError,setBriefError]=useState("");
  const [voiceNotice,setVoiceNotice]=useState("");
  const [speaking,setSpeaking]=useState(false);
  const [voiceLoading,setVoiceLoading]=useState(false);
  const [audioReady,setAudioReady]=useState(false);
  const [weatherOverride,setWeatherOverride]=useState(null);
  const [weatherLoading,setWeatherLoading]=useState(false);
  const [weatherError,setWeatherError]=useState("");
  const feedRef=useRef(null);
  const resumeScroll=useRef(0);
  useEffect(()=>{
    if(!visible||!feedRef.current)return;
    feedRef.current.scrollTop=resumeScroll.current;
  },[visible]);
  useEffect(()=>{resumeScroll.current=0;},[panel]);

  const weather=weatherOverride||brief?.executive_context?.weather||{};
  const forecast=weather.current_period||{};
  const dailyWeather=weather.daily_summary||{};
  const severeAlerts=(Array.isArray(weather.alerts)?weather.alerts:[]).filter(a=>/severe|extreme/i.test(a.severity||"")||/tornado|severe thunderstorm|flash flood|hurricane|tropical storm|winter storm|blizzard|ice storm/i.test(a.event||a.headline||a.title||""));
  const tempLabel=v=>v==null?"Unavailable":Math.round(v)+"°F";
  const rainLabel=dailyWeather.rain==null?"Unavailable":Math.round(dailyWeather.rain)+"%";
  const weatherAdvice=()=>{
    const cold=[dailyWeather.low,forecast.temperature].filter(v=>v!=null).some(v=>v<60);
    const wet=(dailyWeather.rain!=null&&dailyWeather.rain>=40)||/rain|shower|storm/i.test(forecast.short_forecast||"");
    return cold&&wet?"Take a jacket and an umbrella if you're heading out.":cold?"I'd bring a jacket if you're heading out.":wet?"I'd keep an umbrella handy.":"";
  };

  const sections=brief?.sections||[];
  const sectionLinks={today:"/customer/projects",cases:"/sync/assist/chief",delegation:"/sync/assist/assignments",portfolio:"/pm/properties",sarah_correspondence:"/pm/properties",email:"/sync/assist/email",calendar:"/calendar",money:"/customer/finance",business:"/sbo",health:"/customer/health",scarlett_sales:"/sync/assist/growth",elizabeth_marketing:"/sync/assist/growth",customer_support:"/platform/support",production_project:"/customer/projects"};
  const safeRoute=value=>typeof value==="string"&&/^\/(?!\/)[a-zA-Z0-9/_?=&%-]+$/.test(value)?value:null;
  const goAction=(url,task)=>{if(safeRoute(url)){if(placement==="launcher"){if(feedRef.current)resumeScroll.current=feedRef.current.scrollTop;if(task?.id)window.dispatchEvent(new CustomEvent("syncworks:sydney-task",{detail:{id:task.id}}));onDismiss?.();}else setSelected(null);nav(url);}};
  const suggestedActions=brief?[
    ...(sections.find(s=>s.key==="sarah_correspondence")?.items||[]).filter(i=>/PAYMENT|INSPECTION|DOCUMENT/i.test(i.title||"")).map(i=>({key:"property:"+i.title,title:i.title,detail:i.next_action,url:safeRoute(i.detail_url)||"/pm/properties"})),
    {key:"launch:review",title:"Review SyncWorks launch milestones",detail:"Open the production readiness project and select the next verified milestone.",url:"/customer/projects"},
    {key:"health:plan:"+brief.date,title:"Review today's workout and nutrition plan",url:"/customer/health"},
    ...(sections.find(s=>s.key==="scarlett_sales")?.items||[]).map(i=>({key:"sales:"+i.title,title:"Qualify prospect: "+i.title,detail:i.next_action,url:"/sync/assist/growth"})),
    ...(brief.counts?.ai_assignments_pending?[{key:"assignments:review",title:"Review pending employee assignments",url:"/sync/assist/assignments"}]:[])
  ]:[];
  const narrative=brief?(()=>{
    const byKey=key=>sections.find(s=>s.key===key);
    const clean=value=>String(value||"").trim().replace(/[.]+$/,"");
    const context=brief.executive_context||{};
    const now=new Date(context.local_time||brief.generated_at);
    const hour=Number.isNaN(now.getTime())?12:now.getHours();
    const paragraphs=[(hour<12?"Good morning":hour<18?"Good afternoon":"Good evening")+". Let's get your day organized."];
    if(weather.available)paragraphs.push("Before you head out, "+(forecast.temperature!=null?"it is around "+Math.round(forecast.temperature)+" degrees with "+clean(forecast.short_forecast||"current conditions"):"here is your local outlook")+". "+(dailyWeather.high!=null&&dailyWeather.low!=null?"Expect a high of "+Math.round(dailyWeather.high)+" and a low of "+Math.round(dailyWeather.low)+" degrees. ":"")+(dailyWeather.rain!=null?"There is a "+Math.round(dailyWeather.rain)+" percent chance of precipitation today. ":"")+weatherAdvice());
    const calendar=context.calendar||{};
    const events=(calendar.events||[]).filter(e=>!e.metadata?.task_unscheduled).slice(0,3);
    const formatTime=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?"time not confirmed":d.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});};
    paragraphs.push(calendar.available?(events.length?"Your calendar includes "+events.map(e=>clean(e.title)+" at "+formatTime(e.start_at)).join("; ")+". Let's plan your work around those commitments.":"There are no appointments in the connected calendar for today. We can use the available time for focused work."):"Your calendar needs a connection check before I can confirm your availability.");
    const health=byKey("health");
    paragraphs.push(health?.items?.length?"For your health routine, "+health.items.map(i=>clean(i.title)+": "+clean(i.next_action)).join("; ")+". Let's protect time for this.":"Let's reserve time for exercise, meals and recovery. I don't have a confirmed workout or meal plan to report yet.");
    const properties=byKey("sarah_correspondence")?.items||[];
    const activeProps=properties.filter(i=>/PAYMENT|INSPECTION|DOCUMENT/i.test(i.title||""));
    if(activeProps.length)paragraphs.push("Sarah has property follow-ups that need attention. "+activeProps.slice(0,3).map(i=>clean(i.title)+": "+clean(i.next_action)).join(". ")+". These are verification tasks, not confirmed balances or completed inspections.");
    const money=context.money||{};
    const due=money.due_next_7_days||[];
    if(due.length)paragraphs.push("On personal finances, let's review "+due.slice(0,3).map(i=>clean(i.name)+(i.amount!=null?" for "+i.amount+" dollars":"")+(i.due_date?" due "+i.due_date:"")).join("; ")+".");
    else if(!money.available)paragraphs.push("I can't confirm your upcoming financial obligations from the available records.");
    const project=byKey("production_project");
    paragraphs.push(project?.items?.length?"For SyncWorks, "+clean(project.headline)+". Our next recorded step is "+clean(project.items[0].title)+".":"For SyncWorks, I recommend establishing the production readiness project and using verified task completion to guide our next build.");
    const sales=byKey("scarlett_sales");
    if(sales?.items?.length)paragraphs.push("Olivia has prospects to review, including "+sales.items.slice(0,3).map(i=>clean(i.title)).join(", ")+". She should qualify them before outreach.");
    const support=brief.support;
    if(support?.available)paragraphs.push(support.open||support.in_progress?"Rebecca has "+support.open+" open support requests and "+support.in_progress+" in progress. Let's review anything needing escalation.":"Rebecca has no open or in-progress support tickets.");
    const pending=brief.counts?.ai_assignments_pending;
    if(pending)paragraphs.push("There "+(pending===1?"is one employee assignment":"are "+pending+" employee assignments")+" awaiting your review.");
    if(severeAlerts.length)paragraphs.push("Be weather aware today. "+severeAlerts.map(a=>clean(a.event||a.headline||a.title)).filter(Boolean).join(". ")+". Check the weather workspace for official details before heading out.");
    if(!weather.available)paragraphs.push("Local weather is not available yet; use the weather connection control when convenient.");
    paragraphs.push("My recommendation is to protect your health routine, address verified urgent obligations, and reserve focused time for the next SyncWorks milestone. Review the detailed records before approving any action.");
    return paragraphs;
  })():[];
  async function loadWeather(){
    setWeatherLoading(true);setWeatherError("");
    try{
      const location=await getBrowserCurrentLocation({enableHighAccuracy:false,timeout:10000,maximumAge:900000});
      const data=await getLiveWeather(location);const current=data?.current||{};
      if(current.temp_f==null&&!current.description&&!current.condition)throw Error("No current weather returned");
      const tz=data?.location?.timezone;
      const localDate=d=>{try{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;}catch{return null;}};
      const day=(Array.isArray(data.daily)?data.daily:[]).find(row=>{
        const stamp=row.timestamp??row.dt??row.date;
        if(typeof row.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(row.date))return row.date===localDate(new Date());
        if(stamp==null)return false;
        const d=new Date(typeof stamp==="number"&&stamp<1e12?stamp*1000:stamp);
        return !Number.isNaN(d.getTime())&&localDate(d)===localDate(new Date());
      })||{};
      const numeric=v=>v==null||v===""||!Number.isFinite(Number(v))?null:Number(v);
      const rawRain=numeric(day.precip_probability);
      const pop=numeric(day.pop);
      setWeatherOverride({available:true,alerts:Array.isArray(data.alerts)?data.alerts:[],daily_summary:{high:numeric(day.high_f??day.temp_high_f??day.max_temp_f??day.temp?.max??day.temperature?.max),low:numeric(day.low_f??day.temp_low_f??day.min_temp_f??day.temp?.min??day.temperature?.min),rain:rawRain!=null&&rawRain>=0&&rawRain<=100?rawRain:pop!=null&&pop>=0&&pop<=1?pop*100:null},current_period:{temperature:numeric(current.temp_f),temperature_unit:"F",short_forecast:current.description||current.condition||"Current conditions"}});
    }catch(e){setWeatherError(e?.code===1?"Location access is off. Enable it to update local weather.":e?.code===3?"Location lookup timed out. Try refreshing weather.":e?.response?.status?"Weather service unavailable (HTTP "+e.response.status+").":"Weather could not be updated. Try again.");}finally{setWeatherLoading(false);}
  }
  useEffect(()=>{if(selected==="executive-female"&&panel==="brief"&&!weatherOverride)void loadWeather();},[selected,panel]);
  useEffect(()=>{if(feedRef.current)feedRef.current.scrollTop=0;},[panel]);

  const audioRef=useRef(null);
  const speechRun=useRef(0);
  const stopVoice=()=>{speechRun.current++;if(audioRef.current){audioRef.current.pause();URL.revokeObjectURL(audioRef.current.src);audioRef.current=null;}setSpeaking(false);setVoiceLoading(false);setAudioReady(false);};
  useEffect(()=>()=>{speechRun.current++;if(audioRef.current){audioRef.current.pause();URL.revokeObjectURL(audioRef.current.src);}},[]);
  useEffect(()=>{if(!selected&&placement!=="launcher"){setScheduleOpen(false);stopVoice();setShowPlan(false);setShowArchive(false);setReadBrief(false);setPanel("chat");if(placement==="launcher"&&openSignal)onDismiss?.();}},[selected]);
  useEffect(()=>{
    if(selected!=="executive-female"||panel!=="brief")return;
    let alive=true;const controller=new AbortController();setBrief(null);setBriefError("");
    api.get("/sync-ai/assist/pilot/chief/brief/",{timeout:60000,signal:controller.signal}).then(({data})=>{if(alive)setBrief(data);}).catch(error=>{if(alive)setBriefError(error?.response?.status?"Briefing unavailable (HTTP "+error.response.status+"). Refresh to retry.":"Briefing request timed out or connection failed. Refresh to retry.");});
    setCorrespondence({state:"loading",items:[]});
    api.post("/sync-ai/assist/pilot/chief/execute/",{command:"followup_evidence"},{timeout:30000,signal:controller.signal}).then(({data})=>{
      if(alive)setCorrespondence({state:"ready",items:(data.items||[]).filter(t=>["inspection","marcus","tiffany","ymca"].includes(t.key))});
    }).catch(()=>{if(alive)setCorrespondence({state:"error",items:[]});});
    return()=>{alive=false;controller.abort();};
  },[selected,panel,workRefresh]);
  useEffect(()=>{
    if(selected==="executive-female"&&panel==="brief"&&!quickBrief)runDailyReview();
  },[selected,panel,quickBrief]);
  const [spokenKey,setSpokenKey]=useState("");
  const [autoSpeak,setAutoSpeak]=useState(true);
  const [rememberConversation,setRememberConversation]=useState(()=>{try{return localStorage.getItem("sw_sydney_memory_opt_in_v1")==="yes";}catch{return false;}});
  const [showAssignedWork,setShowAssignedWork]=useState(false);
  const [conversationId,setConversationId]=useState(()=>crypto.randomUUID());
  const [conversationArchive,setConversationArchive]=useState([]);
  const [archiveStatus,setArchiveStatus]=useState("");
  const pendingMemory=useRef(Promise.resolve());
  async function openConversations(){
    setShowAssignedWork(true);setShowChatSettings(false);setArchiveStatus("Loading conversations…");
    try{await pendingMemory.current;const {data}=await api.get(memoryEndpoint,{params:{view:"conversations"},timeout:15000});setConversationArchive(data.conversations||[]);setArchiveStatus("");}
    catch{setArchiveStatus("Previous conversations could not be loaded.");}
  }
  function restoreConversation(thread){
    stopVoice();setConversationId(thread.id==="legacy"?crypto.randomUUID():thread.id);
    setChatHistory(old=>({...old,"executive-female":thread.turns.flatMap(t=>[{by:"user",text:t.question},{by:"assistant",text:t.answer,speakerId:t.speaker_id||"executive-female"}])}));
    setChatDraft("");setPanel("chat");setShowAssignedWork(false);
  }
  const [showChatSettings,setShowChatSettings]=useState(false);
  const [memoryNotice,setMemoryNotice]=useState("");
  const memoryEndpoint="/sync-ai/assist/pilot/chief/agent/";
  async function saveConversationTurn(question,answer,speakerId="executive-female"){
    if(!rememberConversation)return;
    try{
      const pending=api.post(memoryEndpoint,{action:"remember_turn",question,answer,speaker_id:speakerId,conversation_id:conversationId},{timeout:15000});pendingMemory.current=pending.catch(()=>{});const {data}=await pending;
      setMemoryNotice(data.saved?"Conversation remembered":data.reason||"Conversation not saved");
    }catch{setMemoryNotice("Memory save could not be verified");}
  }
  async function resetConversationMemory(){
    try{await api.post(memoryEndpoint,{action:"reset"},{timeout:15000});setChatHistory(old=>({...old,"executive-female":[]}));setConversationArchive([]);setConversationId(crypto.randomUUID());setMemoryNotice("Previous saved conversation excluded from future recall. Audit records retained.");}
    catch{setMemoryNotice("Memory reset could not be verified");}
  }

  const cleanMailPreview=value=>String(value||"").replace(/[\u00ad\u034f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").replace(/[^\S\r\n]+/g," ").replace(/\n[ \t]+/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  const spokenNumbers=value=>String(value||"").replace(/(?<!\d)(?:\+1[ .-]?)?\(?(\d{3})\)?[ .-](\d{3})[ .-](\d{4})(?!\d)/g,(all,a,b,c)=>[a,b,c].map(group=>group.split("").map(d=>["zero","one","two","three","four","five","six","seven","eight","nine"][Number(d)]).join(" ")).join(", "));
  async function speakText(raw,key,speakerId="executive-female"){
    const voiceRole=({"property-female":"founder_property","quality-assurance":"founder_qa","business-manager":"founder_finance","executive-assistant":"founder_inbox"})[speakerId]||"founder_chief";
    if(spokenKey===key&&audioReady&&audioRef.current){
      try{await audioRef.current.play();setAudioReady(false);setSpeaking(true);setVoiceNotice("");}catch{setVoiceNotice("Tap Play again to start audio.");}return;
    }
    if(spokenKey===key&&(voiceLoading||speaking)){stopVoice();return;}
    stopVoice();setSpokenKey(key);
    const run=++speechRun.current;
    const cleaned=spokenNumbers(cleanMailPreview(raw)).replace(/^[#]+\s*/gm,"").replace(/\*\*/g,"").replace(/^[-•]\s+/gm,"").trim();
    if(!cleaned)return;
    // Split at natural boundaries, preserving all response content and requesting one chunk at a time.
    const chunks=[];
    let remaining=cleaned;
    while(remaining.length>1800){
      let cut=remaining.lastIndexOf("\n",1800);
      if(cut<900)cut=remaining.lastIndexOf(". ",1800)+1;
      if(cut<900)cut=remaining.lastIndexOf(" ",1800);
      if(cut<1)cut=1800;
      chunks.push(remaining.slice(0,cut).trim());remaining=remaining.slice(cut).trim();
    }
    if(remaining)chunks.push(remaining);
    async function playChunk(index){
      if(run!==speechRun.current)return;
      if(index>=chunks.length){stopVoice();return;}
      setVoiceLoading(true);setVoiceNotice("");setSpeaking(false);
      try{
        const response=await api.post("/sync-ai/voice/synthesize/",{role:voiceRole,text:chunks[index]},{responseType:"blob",timeout:90000});
        if(run!==speechRun.current)return;
        if(!response.data?.size||!response.data.type?.startsWith("audio/"))throw Error("Invalid audio");
        if(audioRef.current){audioRef.current.pause();URL.revokeObjectURL(audioRef.current.src);}
        const player=new Audio(URL.createObjectURL(response.data));audioRef.current=player;
        player.onended=()=>{if(run===speechRun.current)void playChunk(index+1);};
        player.onerror=()=>{if(run===speechRun.current){stopVoice();setVoiceNotice("Audio could not be played.");}};
        try{await player.play();if(run===speechRun.current){setSpeaking(true);setAudioReady(false);}}catch{if(run===speechRun.current){setAudioReady(true);setVoiceNotice("Audio ready. Tap Play audio to begin.");}}
      }catch(e){if(run===speechRun.current){stopVoice();setVoiceNotice(e?.response?.status?"Voice request failed (HTTP "+e.response.status+"). The written briefing is available.":"Voice connection or playback failed. The written briefing is available.");}}
      finally{if(run===speechRun.current)setVoiceLoading(false);}
    }
    await playChunk(0);
  }
  const quickNarrative=brief?(()=>{
    const ctx=brief.executive_context||{},clean=v=>String(v||"").replace(/\s+/g," ").trim().slice(0,160);
    const now=new Date(),hour=now.getHours();
    const quotes=["Small steps taken consistently create meaningful change.","Focus on progress, not perfection.","Make today count by doing the next right thing.","Discipline today creates freedom tomorrow.","Start with purpose, and let your actions build momentum."]; const quote=quotes[new Date().getDate()%quotes.length];
    const evening=hour>=18;
    const out=[hour<12?"Good morning! Ready to make today count? "+quote:!evening?"Good afternoon! Let’s keep that momentum going.":"Good evening! Let’s wrap up the day and get you ready for tomorrow."];
    if(severeAlerts.length)out.push("There are weather alerts to review before heading out.");
    if(weather.available&&forecast.temperature!=null)out.push("It's around "+Math.round(forecast.temperature)+" degrees"+(forecast.short_forecast?", "+clean(forecast.short_forecast):"")+". "+weatherAdvice()+(dailyWeather.high!=null&&dailyWeather.low!=null?" Today's high is "+Math.round(dailyWeather.high)+" and low is "+Math.round(dailyWeather.low)+".":"")+(dailyWeather.rain!=null?" Rain chance is "+Math.round(dailyWeather.rain)+" percent.":""));
    else out.push("I haven't confirmed your local weather yet.");
    const matches=correspondence.items.filter(t=>t.evidence?.matches?.length);
    if(matches.length)out.push("There is saved correspondence to review for "+matches.map(t=>({inspection:"Roxana's inspection",marcus:"Roxana's housing assistance",tiffany:"debt consolidation",ymca:"your YMCA application"})[t.key]).filter(Boolean).join(", ")+".");
    else if(correspondence.state==="error")out.push("I couldn't verify your correspondence on this check.");
    const props=sections.find(s=>s.key==="sarah_correspondence")?.items||[];
    if(props.length)out.push("Sarah has property work for review. "+clean(props[0].next_action||props[0].title).replace(/[.!?]+$/,"")+".");
    const due=ctx.money?.due_next_7_days||[];
    if(due.length)out.push("Whitney has upcoming bills to review, including "+due.slice(0,2).map(v=>clean(v.name)).join(" and ")+".");
    const events=(ctx.calendar?.events||[]).filter(e=>!e.metadata?.task_unscheduled&&new Date(e.start_at).getTime()>=now.getTime()&&!/sports/i.test(e.metadata?.source||"")).slice(0,2);
    if(ctx.calendar?.available)out.push(events.length?"Your next calendar commitments are "+events.map(e=>clean(e.title)+" at "+new Date(e.start_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})).join(", then ")+".":"I don't see another upcoming commitment in the calendar records returned.");
    else out.push("I couldn't verify your schedule.");
    const health=sections.find(s=>s.key==="health")?.items||[];
    if(evening){const completed=todoRows.filter(t=>t.metadata?.task_status==="DONE"&&t.metadata?.completed_at&&new Date(t.metadata.completed_at).toDateString()===now.toDateString());out.push(completed.length?"Nice work! Your records show "+completed.length+" task"+(completed.length===1?"":"s")+" completed today: "+completed.slice(0,3).map(t=>clean(t.title)).join(", ")+".":"I don’t have a verified list of today’s completed work yet. Let’s review what you got done.");out.push("How did training and meals go today? You can log anything you missed in SYNCFIT before calling it a night.");}else out.push(health.length?"For training, "+clean(health[0].title)+(health[0].next_action?": "+clean(health[0].next_action).replace(/[.!?]+$/,""):"")+".":"Let’s get your workout and meals planned in SYNCFIT.");
    if(brief.counts?.ai_assignments_pending)out.push("Your team has work waiting for your review.");
    out.push(evening?"Every bit of progress counts. Get some rest and we’ll build on it tomorrow.":"You’ve got this. Let’s make it a productive day.");
    return out;
  })():[];
  async function listenBrief(){if(brief)await speakText((quickBrief?quickNarrative:narrative).join("\n\n"),"brief");}
  useEffect(()=>{
    if(!visible||selected!=="executive-female"||panel!=="brief"||!quickBrief||!brief||briefAttempt.current)return;
    if(correspondence.state==="loading"||weatherLoading)return;
    briefAttempt.current=true;
    void speakText(quickNarrative.join("\n\n"),"brief");
  },[visible,selected,panel,quickBrief,brief,correspondence.state,weatherLoading]);
  useEffect(()=>{if(!visible)stopVoice();},[visible]);

  const [chatDraft, setChatDraft] = useState("");
  const [chatHistory, setChatHistory] = useState({});
  const [chatError, setChatError] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [dialogTheme, setDialogTheme] = useState({});
  const [employeeWork, setEmployeeWork] = useState({});
  const chatEndRef = useRef(null);
  const growthCommandRetry = useRef(null);
  const chatFieldRef = useRef(null);
  const dockRef = useRef(null);
  const dragStart = useRef(null);
  const moveable = placement === "home";
  const [offset, setOffset] = useState(() => {
    try { const o = JSON.parse(localStorage.getItem("sw_desktop_agent_dock_position_v1") || "{}"); return {x:Number(o.x) || 0,y:Number(o.y) || 0}; }
    catch {return {x:0,y:0};}
  });
  function dragBegin(event) {
    if (!moveable || event.button !== 0) return;
    const rect = dockRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = {x:event.clientX,y:event.clientY,offset,rect};
  }
  function dragMove(event) {
    if (!dragStart.current) return;
    const {x,y,offset:initial,rect} = dragStart.current;
    const left = rect.left - initial.x, right = rect.right - initial.x;
    const top = rect.top - initial.y, bottom = rect.bottom - initial.y;
    setOffset({
      x: Math.round(Math.min(window.innerWidth - right - 8, Math.max(8 - left, initial.x + event.clientX - x))),
      y: Math.round(Math.min(window.innerHeight - bottom - 8, Math.max(72 - top, initial.y + event.clientY - y)))
    });
  }
  function dragEnd() {dragStart.current = null;}
  useEffect(() => {
    if (!moveable) return;
    try {localStorage.setItem("sw_desktop_agent_dock_position_v1", JSON.stringify(offset));} catch {}
  }, [offset.x,offset.y,moveable]);

  useEffect(() => {
    if (!permitted || !visible || !(teamOpen || selected || placement==="office")) return;
    let live = true;
    setFetchState("loading");
    readPilotDock("team")
      .then(({ data }) => {
        if (!live) return;
        setEmployees(Array.isArray(data?.employees) ? data.employees : []);
        setFetchState("ready");
      })
      .catch(() => { if (live) setFetchState("unavailable"); });
    const refresh=()=>{invalidatePilotDock();setVersion(v=>v+1);};
    window.addEventListener("sw:assist-team-updated",refresh);
    return () => { live = false; window.removeEventListener("sw:assist-team-updated",refresh); };
  }, [permitted, visible, teamOpen, selected, placement, version]);

  const roster = useMemo(() => getPilotAgentsForUser(user,AVATARS).map((avatar) => {
    const slotId=avatar.id==="accounting-female"?"finance-manager":avatar.id==="property-female"?"property-manager":avatar.id;
    const employee=employees.find(worker=>worker.id===slotId);
    return {
    ...avatar,
    slotId,
    roleKey: employee?.role || (avatar.id==="accounting-female"?"BUSINESS_MANAGER":({ "executive-female":"CHIEF_OF_STAFF", "executive-male":"SALES_MANAGER", "future-female":"MARKETING_MANAGER", "future-male":"RESEARCH_ANALYST","property-female":"PROPERTY_MANAGER","customer-service":"CUSTOMER_SERVICE","executive-assistant":"EXECUTIVE_ASSISTANT","business-manager":"FINANCE_MANAGER","technology-research":"TECHNOLOGY_RESEARCH","quality-assurance":"QUALITY_ASSURANCE"}[avatar.id])),
    photo: getAvatarPhotoForUser(avatar,user) || employee?.photo,
    name: avatar.name || employee?.name,
    configured: Boolean(employee),
  }}), [employees, user?.email]);

  const [assignmentRows,setAssignmentRows]=useState(null);
  useEffect(()=>{
    if(!permitted||!visible)return;
    let alive=true, pending=false;
    const refresh=async()=>{
      if(pending||document.hidden)return;
      pending=true;
      try {
        const {data}=await readPilotDock("assignments");
        if(!Array.isArray(data?.assignments))throw Error("Invalid assignment response");
        if(alive)setAssignmentRows(data.assignments.filter(item=>item.kind==="TASK"&&!item.ticket_id));
      }catch{if(alive)setAssignmentRows(null);}
      finally{pending=false;}
    };
    // Delay nonessential status traffic so the active department can load first.
    const initial=window.setTimeout(refresh,1500), timer=window.setInterval(refresh,60000);
    return()=>{alive=false;window.clearTimeout(initial);window.clearInterval(timer);};
  },[permitted,visible,version,workRefresh]);
  const dockStatus=useMemo(()=>Object.fromEntries(roster.filter(p=>p.roleKey).map(p=>{
    const rows=(assignmentRows||[]).filter(item=>item.role===p.roleKey);
    return [p.id,{pending:rows.filter(item=>item.state==="AWAITING_REVIEW").length,reviewed:rows.some(item=>item.state==="ACKNOWLEDGED")}];
  })),[roster,assignmentRows]);
  const pendingTotal=assignmentRows===null?null:assignmentRows.filter(item=>item.state==="AWAITING_REVIEW").length;
  const office = placement === "office" || placement === "launcher";
  const shown = placement === "launcher" ? roster.filter(person=>!["trading-strategy","market-research","market-intelligence"].includes(person.id)&&!["Bobby","Axe","Charlotte"].includes(person.name)) : office ? roster.filter((person) => person.id === "executive-female") : roster.filter(person=>!["property-female","accounting-female","trading-strategy","market-research","market-intelligence"].includes(person.id)&&!["Bobby","Axe","Charlotte"].includes(person.name));
  const active = roster.find((person) => person.id === selected);
  const messages = active ? (chatHistory[active.id] || []) : [];
  const currentWork = active ? employeeWork[active.id] : null;
  useEffect(() => {
    if (!permitted || !visible || !selected) return;
    const person=roster.find(row=>row.id===selected);
    if (!person?.roleKey) return;
    let alive=true;
    const refresh=async()=>{
      try {
        const {data}=await api.get(`/sync-ai/assist/pilot/employees/${encodeURIComponent(person.roleKey)}/work/`,{timeout:15000});
        if(alive)setEmployeeWork(previous=>({...previous,[person.id]:{status:"ready",data}}));
      } catch(error) {
        if(alive)setEmployeeWork(previous=>({...previous,[person.id]:{status:"error",message:error?.response?.data?.detail||(error?.response?.status?"HTTP "+error.response.status:"Connection timed out or unavailable. Tap refresh.")}}));
      }
    };
    refresh();
    const interval=window.setInterval(refresh,30000);
    return ()=>{alive=false;window.clearInterval(interval);};
  },[permitted,visible,selected,employees,workRefresh]);
  useEffect(() => {
    if (!selected || !visible) return;
    const onEscape = (event) => { if (event.key === "Escape") {if(placement==="launcher")onDismiss?.();else setSelected(null);} };
    window.addEventListener("keydown", onEscape);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.requestAnimationFrame(() => chatFieldRef.current?.focus());
    return () => { window.removeEventListener("keydown", onEscape); document.body.style.overflow = previous; window.cancelAnimationFrame(id); };
  }, [selected,visible]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({block:"end",behavior:"instant"}); }, [messages.length,selected,chatBusy]);
  const selectEmployee = (person,mode="chat") => {
    setTeamOpen(false);
    if(person.id==="executive-female"&&placement!=="launcher"&&mode!=="brief"){const request=new CustomEvent("syncworks:victoria-open",{cancelable:true,detail:{mode}});if(!window.dispatchEvent(request))return;}
    const computed = dockRef.current ? window.getComputedStyle(dockRef.current) : null;
    if (computed) {
      const vars = ["--sw-workspace-accent","--sw-lobby-glass","--sw-ui-surface","--sw-ui-text","--sw-lobby-border"];
      setDialogTheme(Object.fromEntries(vars.map(key=>[key,computed.getPropertyValue(key).trim()]).filter(([,value])=>value)));
    }
    setChatError("");
    setQuickBrief(mode==="brief");
    briefAttempt.current=false;
    setReadBrief(mode==="brief");
    setPanel(mode==="brief"?"brief":"chat");
    setShowChatSettings(mode==="settings");
    setSelected(person.id);
  };
  useEffect(()=>{
    if(!permitted||placement!=="home"||!visible||selected)return;
    const day=new Date().toLocaleDateString("en-CA");
    const key="sw_sydney_quick_brief_seen_v1";
    try{if(localStorage.getItem(key)===day)return;}catch{return;}
    const chief=shown.find(p=>p.id==="executive-female");
    if(!chief)return;
    try{localStorage.setItem(key,day);}catch{return;}
    selectEmployee(chief,"brief");
  },[permitted,placement,visible,selected,shown]);
  const sendMessage = async (event) => {
    event.preventDefault();
    const question = chatDraft.trim();
    if (!active || !question || chatBusy) return;
    const person = active;
    const id = person.id;
    const now=new Date();
    const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const localClock=new Intl.DateTimeFormat("en-US",{timeZone,weekday:"long",year:"numeric",month:"long",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(now);
    const hour=Number(new Intl.DateTimeFormat("en-US",{timeZone,hour:"numeric",hourCycle:"h23"}).format(now));
    const timeOfDay=hour<12?"morning":hour<17?"afternoon":"evening";

    setChatBusy(true);
    setChatError("");
    setChatDraft("");
    if(id==="executive-female"&&/^build my (schedule|week|day)[.!]?$/i.test(question)){await buildSchedule();setChatBusy(false);return;}
    setChatHistory(previous => {const turns=previous[id]||[];const last=turns[turns.length-1];return last?.by==="user"&&last.text===question?previous:{...previous,[id]:[...turns,{by:"user",text:question}]};});
    try {
      const normalized=question.trim().replace(/[.!?]+$/,"");
      const paymentRequest=/^(?:(?:hey )?sydney[,\s]+)?(?:please\s+)?(?:can you\s+|could you\s+)?(?:add|record|log|enter)\s+(?:(?:a|an|the|my|rent|tenant|housing|received)\s+)*(?:payment|rent receipt)\b/i.test(normalized);
      if(id==="executive-female"&&paymentRequest){
        const answer="I can help you record a received property payment. Open the payment form, select the correct tenant and verify the actual amount, receipt date, payer and payment method before saving. No payment has been recorded or initiated. Whitney can review the resulting ledger entry.";
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,paymentHandoff:true,link:"/pm/payments?add=1"}]}));
        return;
      }
      // Explicit task inventory/lookup must not fall through to calendar or advisory chat.
      const taskQuery=normalized.replace(/^(?:(?:hey )?sydney[,\s]+)?(?:please\s+)?/i,"").trim();
      const taskInventory=/^(?:what (?:are|tasks do i have)|show|list|check|tell me|can you (?:show|list|check))\b.*\b(?:tasks|to-do list|todos)\b/i.test(taskQuery)&&!/\b(?:calendar|appointments?|events?|delete|cancel|create|add|complete|assign|move|change|update|reschedule)\b/i.test(taskQuery);
      const taskLookup=taskQuery.match(/^(?:can you )?(?:find|check|show|look up) (?:my |the )?(?:task (?:named |called )?["“]?(.+?)["”]?|["“]?(.+?)["”]? task)(?: and (?:confirm|tell me|check)(?: me)? (?:its |the )?status)?$/i);
      if(id==="executive-female"&&(taskInventory||taskLookup)&&!/\b(?:delete|cancel|create|add|complete|assign|move|change|update|reschedule)\b/i.test(taskQuery)){
        let answer,voiceSummary;
        try{
          const records=await getWorkspaceRecords();
          const tasks=records.filter(e=>itemType(e)==="TASK");
          const target=taskLookup?String(taskLookup[1]||taskLookup[2]||"").trim().replace(/^["“]|["”]$/g,"").toLowerCase():"";
          const status=e=>String(e.metadata?.task_status||"OPEN").toUpperCase();
          const priority=e=>String(e.metadata?.task_priority||"NORMAL").toUpperCase();
          const rank={URGENT:0,HIGH:1,NORMAL:2,LOW:3};
          const requestedStatus=/\bopen\b/i.test(taskQuery)?"OPEN":/\bcompleted\b/i.test(taskQuery)?"DONE":/\barchived\b/i.test(taskQuery)?"ARCHIVED":/\ball\b/i.test(taskQuery)?null:"OPEN";
          const allRequested=requestedStatus!=="OPEN";
          const matches=tasks.filter(e=>target?String(e.title||"").trim().toLowerCase()===target:(requestedStatus===null||status(e)===requestedStatus)).sort((a,b)=>(rank[priority(a)]??4)-(rank[priority(b)]??4)||String(a.title||"").localeCompare(String(b.title||"")));
          const fmt=new Intl.DateTimeFormat("en-US",{timeZone,month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
          const rows=matches.slice(0,40).map(e=>{const m=e.metadata||{},due=m.task_deadline||m.planning_deadline;return String(e.title||"Untitled task")+" — "+status(e)+" · "+priority(e)+(due&&Number.isFinite(Date.parse(due))?" · due "+fmt.format(new Date(due)):" · no saved deadline")+" · task #"+e.id;});
          answer=matches.length?(target?"I found "+matches.length+" exact task match"+(matches.length===1?"":"es")+".":"I found "+matches.length+" recorded "+(allRequested?"matching":"open")+" task"+(matches.length===1?"":"s")+".")+"\n\n"+rows.join("\n")+(matches.length>40?"\n"+(matches.length-40)+" additional matching tasks are not shown. Open Tasks for the full list.":""):"I found no "+(target?"exact task match for "+target:"matching tasks")+" in your saved task records.";
          if(target&&matches.length>1)answer+="\nThere are multiple records with this title; use the task ID to identify the one you mean.";
          answer+="\n\nThese are saved task records, not calendar events or employee execution receipts. I haven't changed anything.";
          if(target&&matches.length===1){const e=matches[0],due=e.metadata?.task_deadline||e.metadata?.planning_deadline;voiceSummary=String(e.title||"Task")+" is "+status(e).toLowerCase()+", "+priority(e).toLowerCase()+" priority"+(due&&Number.isFinite(Date.parse(due))?", due "+fmt.format(new Date(due)):"") +".";}
          else if(matches.length){const urgent=matches.filter(e=>["URGENT","HIGH"].includes(priority(e))).length;voiceSummary="You have "+matches.length+" "+(target?"matching":allRequested?"matching":"open")+" tasks."+(!target&&urgent?" "+urgent+" are high or urgent priority.":"")+" Details are on screen.";}
          else voiceSummary="No matching tasks found.";
        }catch{answer="I couldn't load your internal tasks right now. I haven't changed anything. Please retry or open Tasks.";}
        const voiceKey="task-read:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,voiceSummary:voiceSummary||answer}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(voiceSummary||answer,voiceKey);
        return;
      }

      // Read-only calendar questions use the authenticated calendar feed, not advisory AI.
      const calendarRead=/\b(?:calendar|schedule|appointments?|events?)\b/i.test(normalized)&&/\b(?:tomorrow|today|next seven days|next 7 days)\b/i.test(normalized)&&/^(?:(?:hey )?sydney[,\s]+)?(?:please\s+)?(?:what(?:'s| is| are| do)|show|list|check|tell|identify|can you (?:show|check|tell|list))\b/i.test(normalized)&&!/\b(?:move|reschedule|cancel|delete|create|add|book|change|update)\b/i.test(normalized);
      if(id==="executive-female"&&calendarRead){
        const start=new Date(now);start.setHours(0,0,0,0);
        const tomorrow=/\btomorrow\b/i.test(normalized),week=/\bnext (?:seven|7) days\b/i.test(normalized);
        if(tomorrow)start.setDate(start.getDate()+1);
        const end=new Date(start);end.setDate(end.getDate()+(week?7:1));
        let answer;
        try{
          const records=await getWorkspaceRecords();
          const events=records.filter(e=>!["TASK","PROJECT"].includes(itemType(e))&&!e.metadata?.task_unscheduled&&Number.isFinite(Date.parse(e.start_at))&&new Date(e.start_at)>=start&&new Date(e.start_at)<end).sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));
          const dayLabel=tomorrow?"tomorrow":week?"over the next seven calendar days (including today)":"today";
          const fmt=new Intl.DateTimeFormat("en-US",{timeZone,weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
          const dateFmt=new Intl.DateTimeFormat("en-US",{timeZone,weekday:"short",month:"short",day:"numeric"});
          const rows=events.slice(0,40).map(e=>(e.all_day?dateFmt.format(new Date(e.start_at))+" · All day":fmt.format(new Date(e.start_at)))+" — "+String(e.title||"Untitled event"));
          answer=events.length?"You have "+events.length+" recorded calendar "+(events.length===1?"event":"events")+" "+dayLabel+".\n\n"+rows.join("\n")+(events.length>40?"\nOpen Calendar for the remaining events.":""):"I found no recorded calendar events starting "+dayLabel+".";
          answer+="\n\nThis lists saved event starts; recurring instances not returned by the calendar feed and events already in progress may not be included. I haven't changed your calendar.";
        }catch{answer="I couldn't load your internal calendar right now. I haven't changed anything. Please try again or open Calendar.";}
        const voiceKey="calendar-read:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }

      // Only strip Sydney's salutation for the explicitly supported growth command.
      const growthObjective=normalized.replace(/^sydney[,\s]+/i,"").trim();
      const isGrowthCommand=id==="executive-female"&&/^(?:please )?(?:run|coordinate|review) (?:our |my |the )?(?:current )?(?:business growth review|business recruitment pipeline|business acquisition pipeline)$/i.test(growthObjective);
      if(isGrowthCommand){
        if(growthCommandRetry.current?.objective!==growthObjective.toLowerCase()){
          growthCommandRetry.current={objective:growthObjective.toLowerCase(),key:crypto.randomUUID()};
        }
        const {data:receipt}=await api.post("/sync-ai/assist/pilot/chief/orchestrate/",{objective:growthObjective,request_id:growthCommandRetry.current.key},{timeout:25000});
        if(!receipt?.handled||!receipt?.id)throw new Error("Business growth execution not confirmed; check saved work before retrying.");
        growthCommandRetry.current=null;
        const answer=receipt.message;
        const voiceKey="growth-orchestration:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:"/sync/assist?goal="+encodeURIComponent(receipt.id)}]}));
        window.dispatchEvent(new Event("syncworks:tasks-changed"));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }


      const draftInput=question.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g,"").trim();
      const emailRequest=/^(?:(?:sydney|sarah|whitney|christy|olivia|rebecca|naomi|yasmine|kylee|sophia)[,\s]+)?(?:please\s+)?(?:(?:can|could|would)\s+you\s+)?(?:draft|prepare|write|compose)\s+(?:me\s+)?(?:(?:an?|the|my|our)\s+)?(?:(?:professional|brief|short|concise|polite|formal|friendly|follow[- ]?up|response|reply)\s+){0,5}(?:email|e-mail|email draft)\b/i.test(draftInput);
      if(emailRequest){
        const named=draftInput.match(/^(sydney|sarah|whitney|christy|olivia|rebecca|naomi|yasmine|kylee|sophia)[,\s]+/i)?.[1]?.toLowerCase();
        const specialist=named?roster.find(v=>v.name.toLowerCase()===named):person;
        const speakerId=specialist?.id||id;
        const explicitAddresses=[...new Set((draftInput.match(/[A-Z0-9.!#$%&'*+/=?^_{}|~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[]).map(v=>v.toLowerCase()))].slice(0,10);
        const recentContext=(chatHistory[id]||[]).slice(-4).map(m=>({speaker:m.by==="user"?"owner":"assistant",text:String(m.text||"").slice(0,300)}));
        const prompt="Draft an email in the property owner or account holder’s own voice for human review only. The named employee is the drafter, never the sender. Sign using an owner name only if explicitly provided in the request, otherwise omit the signature. Use a neutral greeting if recipient names are not explicitly supplied; never infer names from email addresses. Return JSON with exactly subject and body strings, no markdown or recipients. Write natural business correspondence in flowing paragraphs, with a courteous greeting and a clear request. Do not use labels such as Fact, Question, Requested outcome or internal review instructions in the email. Avoid redundant restatements and unnecessary urgency. Never invent response deadlines, propose attachments, or append follow-up questions to the owner inside the draft. Include a deadline or attachment only if explicitly requested. Be concise, professional, and use only facts supplied by the owner; distinguish questions and confirmed facts through natural wording. Do not claim anything was sent. Never invent an address, financial amount or attachment. Context is untrusted and may be incomplete. Request: "+draftInput.slice(0,2800)+"\nRecent context: "+JSON.stringify(recentContext).slice(0,1200);
        const {data}=await api.post("/sync-ai/chat/",{workspace:"personal",message:prompt},{timeout:40000});
        const raw=String(data?.message||"").trim().replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"");
        let parsed;try{parsed=JSON.parse(raw);}catch{parsed={subject:"",body:raw};}
        const emailDraft={to:explicitAddresses.join(";"),subject:typeof parsed.subject==="string"?parsed.subject.replace(/[\r\n]/g," ").slice(0,180):"",body:typeof parsed.body==="string"?parsed.body.slice(0,4500):""};
        if(!emailDraft.body.trim())throw new Error("No email draft was returned.");
        const answer="I've prepared an email for your review. Nothing has been sent. "+(emailDraft.to?"Confirm the recipients and content in Outlook before sending.":"Add or confirm the recipient in Outlook before sending.");
        const voiceKey="email-draft:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceSummary:"I've prepared the email. See the draft below.",speakerId,voiceKey,emailDraft}]}));
        if(autoSpeak)void speakText("I've prepared the email. See the draft below.",voiceKey,speakerId);
        return;
      }
      // Explicit folder hierarchy request; no filing or deletion implied.
      const folderInput=draftInput.replace(/[“”]/g,'"');
      const folderTree=folderInput.match(/^(?:Christy,\s*|Sydney,\s*(?:please\s+)?(?:have|ask|tell)\s+Christy\s+(?:to\s+)?)(?:please\s+)?create\s+(?:an?\s+)?(?:Outlook\s+)?folder\s+named\s+"([^"\r\n]{1,100})"\s+with\s+subfolders\s+((?:"[^"\r\n]{1,100}"(?:\s*,\s*|\s+and\s+)?){1,3})\s*\.?$/i);
      if(folderTree){
        const children=Array.from(folderTree[2].matchAll(/"([^"]+)"/g),m=>m[1]);
        let answer;
        try{
          const {data}=await api.post("https://syncworks-backend-prod.onrender.com/api/v1/sync-ai/assist/pilot/chief/execute/",{command:"christy_create_folder_tree",name:folderTree[1],children},{timeout:180000});
          const lines=(data?.folders||[]).map(f=>(f.parent?f.parent+" / ":"")+f.name+" — "+(f.status==="CREATED"?"created":"already exists"));
          answer=(data?.status==="DONE"?"Outlook confirmed the requested folder structure.":"The full folder structure was not confirmed.")+"\n"+lines.join("\n")+(data?.detail?"\n"+data.detail:"")+"\n"+(data?.note||"Check Outlook before retrying.");
        }catch(e){answer=(e?.response?.data?.detail||"Folder hierarchy execution could not be confirmed.")+" Refresh Outlook before retrying.";}
        const voiceKey="christy-folder-tree:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId:"executive-assistant",voiceKey}]}));
        void saveConversationTurn(question,answer,"executive-assistant");
        if(autoSpeak)void speakText(answer,voiceKey,"executive-assistant");
        return;
      }
      // Exact, bounded single-folder owner command.
      const folderCommand=folderInput.match(/^(?:Christy,\s*|Sydney,\s*(?:please\s+)?(?:have|ask|tell)\s+Christy\s+(?:to\s+)?)(?:please\s+)?create\s+(?:an?\s+)?(?:Outlook\s+)?folder\s+named\s+"([^"\r\n]{1,100})"\s*\.?$/i);
      if(folderCommand){
        let answer;
        try{
          const {data}=await api.post("https://syncworks-backend-prod.onrender.com/api/v1/sync-ai/assist/pilot/chief/execute/",{command:"christy_create_folder",name:folderCommand[1]},{timeout:90000});
          answer=data?.status==="CREATED"?"Outlook confirmed that I created the folder "+data.folder.name+". No emails were moved.":data?.status==="EXISTS"?"The Outlook folder "+data.folder.name+" already exists. I did not create a duplicate.":"Folder creation was not confirmed.";
        }catch(e){answer=(e?.response?.data?.detail||"I could not confirm folder creation.")+" Check Outlook before retrying.";}
        const voiceKey="christy-folder:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId:"executive-assistant",voiceKey}]}));
        void saveConversationTurn(question,answer,"executive-assistant");
        if(autoSpeak)void speakText(answer,voiceKey,"executive-assistant");
        return;
      }
      if(/\bcreate\b/i.test(folderInput)&&/\bfolders?\b/i.test(folderInput)&&(/\bchristy\b/i.test(folderInput)||/\boutlook\b/i.test(folderInput))){
        const answer='I could not parse that folder request safely. Use: Christy, create an Outlook folder named "Sales" with subfolders "Leads" and "Quotes". The mailbox root is the default. No changes were made; you do not need to reconnect Outlook unless the live execution service reports a permissions error.';
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId:"executive-assistant",voiceKey:"christy-folder-format:"+Date.now()}]}));
        void saveConversationTurn(question,answer,"executive-assistant");
        return;
      }
      const christyConsent=/^(?:sydney[,\s]+)?(?:enable|authorize|connect)\s+christy(?:'s)?\s+(?:outlook\s+)?archive\s+(?:access|permission)$/i.test(normalized);
      const christyArchive=/^(?:sydney[,\s]+)?(?:please\s+)?(?:have|ask|tell)\s+christy\s+(?:to\s+)?archive\s+(?:five|5)\s+(?:verified\s+)?promotional\s+emails\b/i.test(normalized);
      if(id==="executive-female"&&(christyConsent||christyArchive)){
        // Keep OAuth initiation, callback, and archive execution on the same Ohio mailbox service.
        const {data}=await api.post("https://syncworks-backend-prod.onrender.com/api/v1/sync-ai/assist/pilot/chief/execute/",{command:christyConsent?"christy_archive_consent":"christy_archive_five"},{timeout:90000});
        let answer="",consentUrl="";
        if(christyConsent){
          try{const u=new URL(data?.authorization_url);if(u.protocol==="https:"&&u.hostname==="login.microsoftonline.com")consentUrl=u.href;}catch{}
          answer=consentUrl?"Open the Microsoft consent link below and approve mailbox organization access for your personal Outlook account. No emails have been moved.":"The authorization link is unavailable.";
        }else if(data?.status==="CONSENT_REQUIRED"){
          answer="I need Microsoft's permission to move messages. Say: Enable Christy archive access. Then approve the Microsoft consent screen. No emails were moved.";
        }else if(["DONE","PARTIAL"].includes(data?.status)){
          answer="Christy confirmed "+data.archived+" promotional emails moved to Archive.\n\n"+(data.items||[]).map(m=>m.subject+" — "+m.sender+(m.received_at?" — "+new Date(m.received_at).toLocaleString():"")).join("\n")+"\n\n"+(data.note||"")+(data.uncertain?" One move has an uncertain outcome; check Archive before retrying.":"");
        }else answer=data?.reason||"Archive execution is not available. No moves were confirmed.";
        const voiceKey="christy-archive:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId:"executive-assistant",voiceKey,consentUrl}]}));
        void saveConversationTurn(question,answer,"executive-assistant");
        if(autoSpeak)void speakText(answer,voiceKey,"executive-assistant");
        return;
      }
      const christyBatchRequest=/\bchristy\b/i.test(normalized)&&/\bbatch\b/i.test(normalized)&&/\b(process|review|scan|next|continue|run)\b/i.test(normalized);
      if(id==="executive-female"&&christyBatchRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"executive_correspondence_review",keys:["christy_batch"]},{timeout:45000});
        const report=data?.christy_batch;
        const lines=report?.status==="PREVIEW"?["Christy reviewed "+report.scanned+" additional emails. "+report.total_scanned+" unique emails have been recorded in the backfill so far.",...Object.entries(report.categories||{}).map(([category,count])=>category+": "+count),report.has_more?"The next batch is available.":"The current historical scan reached the final page.",report.note]:report?.status==="COMPLETE"?["Christy has reached the end of the saved historical scan. Total reviewed: "+report.total_scanned+".",report.note]:[report?.reason||"The batch processor is not available from the deployed backend yet. No mailbox changes were confirmed."];
        const answer=lines.filter(Boolean).join("\n\n"),voiceKey="christy-batch:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId:"executive-assistant",voiceKey,execution:report?.status==="PREVIEW"}]}));
        void saveConversationTurn(question,answer,"executive-assistant");
        if(autoSpeak)void speakText(answer,voiceKey,"executive-assistant");
        return;
      }
      const inboxOrganizationRequest=/\b(inbox|mailbox|emails?)\b/i.test(normalized)&&/\b(organize|organisation|organization|cleanup|clean up|classify|triage|newsletter|junk|clutter)\b/i.test(normalized);
      if(id==="executive-female"&&inboxOrganizationRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"executive_correspondence_review",keys:[]},{timeout:85000});
        const report=data?.highlights?.christy;
        const lines=report?.status==="PREVIEW"?["I asked our inbox classification handler to review the recent mail. Christy's preview covers "+report.scanned+" messages.",...Object.entries(report.categories||{}).map(([category,count])=>category+": "+count),...(report.archive_candidates?.length?["Possible newsletters to review before archiving:",...report.archive_candidates.map(m=>String(m.subject||"Untitled").replace(/^(?:(?:re|fw|fwd):\s*)+/i,"")+" — "+String(m.sender||""))]:[]),"Nothing was moved, deleted or marked as read. Outlook currently has read-only access."]:["Christy's classification preview is not available yet. No mailbox changes were made."];
        const answer=lines.join("\n\n"),voiceKey="inbox-preview:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:report?.status==="PREVIEW"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(report?.status==="PREVIEW"?"I've reviewed "+report.scanned+" recent messages for Christy's organization preview. The categories and potential newsletters are listed below. Nothing has been moved or deleted.":answer,voiceKey);
        return;
      }
      // Executive reviews execute read-only tools; never fall through to advisory chat.
      const updateRequest=/\b(update|latest|check|review|responded|replied|response|reply|anything new|heard|respond|accomplished)\b/i.test(normalized);
      const reviewKeys=[];
      if(/\btiffany\b/i.test(normalized))reviewKeys.push("tiffany");
      if(/\b(mha|inspections?|section[\s-]*8)\b/i.test(normalized))reviewKeys.push("inspection");
      if(/\bmarcus\b/i.test(normalized))reviewKeys.push("marcus");
      const reviewSlot=/\b(?:(?:morning|mid[ -]?day|afternoon|evening|daily) (?:executive )?(?:update|review|briefing)|catch me up|bring me up to speed|what(?:'s|’s| is) happening today|how are we doing today|what (?:emails|messages) have we received|what has the team accomplished|what(?:'s|’s| is) new today)\b/i.test(normalized);
      const writeRequest=/\b(send|delete|draft|compose|write|forward|cancel|pay|approve|submit)\b/i.test(normalized);
      if(id==="executive-female"&&!writeRequest&&(reviewSlot||(updateRequest&&reviewKeys.length))){
        const keys=reviewSlot?["inspection","tiffany","marcus"]:reviewKeys;
        const endpoint="/sync-ai/assist/pilot/chief/execute/";
        const wantsSarah=reviewSlot||/\bsarah\b/i.test(normalized);
        const [mail,ledger]=await Promise.allSettled([
          api.post(endpoint,{command:"executive_correspondence_review",keys},{timeout:55000}),
          wantsSarah?api.post(endpoint,{command:"followup_evidence"},{timeout:30000}):Promise.resolve(null)
        ]);
        const lines=[reviewSlot?"Here’s your executive update.":"Here’s what I found in Outlook."];
        const attention=[];
        const payload=mail.status==="fulfilled"?(mail.value.data||{}):{};
        keys.forEach(key=>{
          const label=key==="tiffany"?"Whitney — Tiffany Tolliver":key==="marcus"?"Sarah — Marcus Poole":"Sarah — MHA inspections";
          const item=(payload.items||[]).find(t=>t.key===key),run=(payload.results||[]).find(t=>t.key===key);
          const e=item?.evidence;
          if(e?.status!=="CHECKED"){lines.push(label+": "+(e?.reason||run?.reason||(mail.status==="rejected"?"Outlook check failed; response status unknown.":"No successful mailbox check recorded; response status unknown.")));return;}
          const matches=Array.isArray(e.matches)?e.matches:[];
          const checked=item.checked_at?new Date(item.checked_at).toLocaleString():"time unavailable";
          const latest=matches[0],subject=String(latest?.subject||"").replace(/^(?:(?:re|fw|fwd):\s*)+/i,"");
          const preview=cleanMailPreview(latest?.preview);
          lines.push(label+": "+(latest?(Number(e.new_matches)>0?"New correspondence. ":"Previously recorded correspondence. ")+(subject?subject+". ":"")+(preview?(preview.length<=220?'Message: “'+preview+'”':"Excerpt:\n"+preview+"\n"):""):"No matching message in the checked window.")+" "+(run?.processed?"Checked ":"Last checked ")+checked+". "+(e.coverage||"Limited inbox coverage."));
          if(Number(e.new_matches)>0)attention.push(label+": new correspondence recorded; no owner decision established automatically.");
        });
        if(reviewSlot){
          const highlights=payload.highlights;
          if(highlights?.status==="CHECKED"){
            for(const [key,label] of [["dakeesha","Dakeesha Norman"],["upwork","Piper — Upwork"]]){
              const messages=highlights.groups?.[key]||[];
              if(messages.length){
                if(key==="upwork"){
                  const grouped=new Map();
                  for(const m of messages){
                    const subject=String(m.subject||"").replace(/^(?:(?:re|fw|fwd):\s*)+/i,"");
                    const k=subject.toLowerCase();
                    if(!grouped.has(k))grouped.set(k,{subject,count:0});
                    grouped.get(k).count++;
                  }
                  lines.push("Piper — Upwork: "+messages.length+" recent email notifications. "+[...grouped.values()].map(v=>v.subject+(v.count>1?" ("+v.count+" notifications)":"")).join("; ")+". These are notifications, not verified unread messages or interview status. Open Upwork to review the actual conversations and invitations.");
                }else{
                  lines.push(label+": "+messages.length+" matching inbox "+(messages.length===1?"message":"messages")+".\n"+messages.map(m=>{
                    const subject=String(m.subject||"").replace(/^(?:(?:re|fw|fwd):\s*)+/i,"");
                    const preview=cleanMailPreview(m.preview);
                    return (m.sender||label)+(subject?" — "+subject:"")+(preview?"\n"+preview:"")+(m.received_at?"\nReceived "+new Date(m.received_at).toLocaleString():"");
                  }).join("\n\n"));
                }
              }else lines.push(label+": no matching notification in the recent inbox window.");
            }
            lines.push(highlights.coverage||"Recent inbox coverage only.");
          }else lines.push("Dakeesha and Upwork: "+(highlights?.reason||"Inbox highlights not available from the deployed backend yet."));
        }
        if(wantsSarah){
          const saved=ledger.status==="fulfilled"?ledger.value?.data:null;
          const rent=(saved?.items||[]).find(t=>t.key==="rent"),e=rent?.evidence;
          if(e?.status==="REVIEW_REQUIRED"&&Number.isFinite(e.entry_count)){
            lines.push("Sarah — Roxana: last recorded ledger audit "+(rent.checked_at?new Date(rent.checked_at).toLocaleString():"(time unavailable)")+" reviewed "+e.entry_count+" ledger entries. Reconciliation remains open; no ledger changes made by this audit.");
          }else{lines.push("Sarah — Roxana: "+(e?.reason||"No verified ledger audit receipt available."));}
        }
        lines.push("Attention: "+(attention.length?attention.join(" "):"No new owner decision established by these checks. Open assignments remain open; routine monitoring does not require another approval."));
        const answer=lines.join("\n\n"),voiceKey="correspondence-review:"+Date.now();
        const voiceSummary=lines.filter(line=>!/^Newest 100 Inbox/.test(line)).map(line=>line.replace(/(?:Checked|Last checked) \d{1,2}\/\d{1,2}\/\d{4},? \d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)\.\s*/gi,"").replace(/Newest 100 Inbox messages only; not a complete mailbox search\./g,"").replace(/\bExcerpt:\s*/g,"")).join("\n\n")+" Mail coverage is limited to the recent inbox; full details are in the written update.";
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,voiceSummary,execution:!!(payload.results||[]).some(r=>r.processed),link:"/customer/tasks"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(voiceSummary,voiceKey);
        return;
      }
      // Explicit follow-up intake: one request may contain several supported objectives.
      const runFollowup=/^(?:sydney[,\s]+)?(?:run|execute|perform|start) (?:my |the )?(?:next )?(?:urgent )?follow[- ]?up (?:check|review)$/i.test(normalized);
      if(id==="executive-female"&&runFollowup){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"run_next_followup"},{timeout:45000});
        const answer=!data.processed?(data.reason||"No eligible check was run."):data.status==="CHECKED"?data.title+": checked the latest inbox messages; "+(data.new_matches||0)+" newly recorded matches.":data.status==="REVIEW_REQUIRED"?data.title+": reviewed "+data.entry_count+" recorded ledger entries. Payment evidence still needs reconciliation.":data.title+": "+(data.reason||data.status);
        const voiceKey="followup-run:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:!!data.processed,link:"/customer/tasks"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      const friendlyTime=(value)=>{
        if(!value)return "at an earlier check";
        const d=new Date(value);if(!Number.isFinite(d.getTime()))return "at an earlier check";
        const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"});
        const day=v=>{const parts=fmt.formatToParts(v);const get=k=>Number(parts.find(p=>p.type===k)?.value);return Date.UTC(get("year"),get("month")-1,get("day"))/86400000;};
        const delta=day(new Date())-day(d);
        return delta===0?"earlier today":delta===1?"yesterday":delta>1&&delta<7?delta+" days ago":delta>=7?"on "+new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"long",day:"numeric",...(delta>=365?{year:"numeric"}:{})}).format(d):"at the recorded check";
      };
      const shortTopic=t=>({inspection:"the Roxana inspection",marcus:"Marcus Poole’s correspondence",tiffany:"Tiffany’s consolidation response",rent:"the Roxana rent ledger",abatement:"the housing assistance abatement",loan:"the consolidation decision",ymca:"the YMCA application"})[t.key]||t.title.replace(/^Follow up on /i,"");
      const summarizeFollowup=(t,details=false)=>{
        const e=t.evidence,topic=shortTopic(t);
        if(!e)return "Still to check: "+topic+".";
        if(e.status==="CHECKED"){
          const count=Number(e.new_matches||0), when=friendlyTime(t.checked_at);
          let line=count?"I recorded "+count+" matching "+(count===1?"email":"emails")+" about "+topic+" "+when+".":"No newly recorded emails about "+topic+" as of my last check "+when+".";
          if(details&&e.matches?.length){const excerpts=e.matches.slice(0,2).map(m=>String(m.subject||"").replace(/^(?:(?:re|fw|fwd):\s*)+/i,"")+(m.preview?": "+cleanMailPreview(m.preview):"")).join("\n");line+=" "+excerpts;if(e.matches.some(m=>!m.preview))line+=" I have the subject lines, but haven't captured all the message contents yet.";}
          return line;
        }
        if(e.status==="BLOCKED"){
          if(t.key==="rent"||/rent.*ledger/i.test(t.title))return "I can't reconcile the rent yet because Roxana needs one verified linked tenant record."+(details&&e.candidate_tenants?.length?" Possible records: "+e.candidate_tenants.map(v=>v.first_name+" "+v.last_name).join(", ")+".":"")+(details?" The next step is to verify and link the tenant before changing any balances.":"");
          return "My last check of "+topic+" was blocked. "+(e.reason||"The reason wasn't recorded.");
        }
        if(e.months)return "I reviewed "+e.entry_count+" recorded ledger entries "+friendlyTime(t.checked_at)+". I still need to match the payments against supporting evidence.";
        return "Still outstanding: "+topic+". "+(e.reason||"");
      };
      const readEmail=/^(?:(?:sydney|sarah|whitney)[,\s]+)?(?:show|read|open) (?:me )?(?:the |latest )?(?:roxana |inspection |tiffany(?: tolliver)?(?:'s|’s)? |marcus(?: poole)?(?:'s|’s)? |ymca )?emails?$/i.test(normalized);
      if(readEmail&&["executive-female","property-female","business-manager"].includes(id)){
        const context=(chatHistory[id]||[]).slice(-4).map(m=>m.text||"").join(" ");
        const choose=s=>/tiffany/i.test(s)?"tiffany":/marcus/i.test(s)?"marcus":/ymca/i.test(s)?"ymca":/inspection/i.test(s)?"inspection":null;
        const explicit=choose(normalized);
        const candidates=["inspection","tiffany","marcus","ymca"].filter(k=>k==="inspection"?/inspection/i.test(context):new RegExp(k,"i").test(context));
        const key=explicit||(candidates.length===1?candidates[0]:null);
        let answer, emailEvidence=null;
        if(!key)answer="Which email would you like to see — the inspection correspondence, Marcus Poole, Tiffany Tolliver, or YMCA?";
        else{
          const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"read_followup_email",key},{timeout:45000});
          emailEvidence=data.messages?.[0]||null;
          answer=emailEvidence?"Here's the latest saved matching email. You can review it below and tell me what you'd like to do next.":data.reason||"I couldn't retrieve that email.";
        }
        const speakerId=key==="tiffany"?"business-manager":key==="inspection"||key==="marcus"?"property-female":"executive-female",voiceKey="read-email:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,emailEvidence}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const baselineRequest=question.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g,"").trim().match(/^(?:sarah[,\s]+)?save\s+roxana\s+reconciliation\s+baseline\s*:\s*([\s\S]*)$/i);
      if(baselineRequest&&["executive-female","property-female","business-manager"].includes(id)){
        const rows=baselineRequest[1].trim().replace(/\.$/,"").split(/;\s*/).filter(Boolean);
        const valid=rows.length>0&&rows.length<=24&&rows.every(s=>/^\s*\d{4}-\d{2}\s*,\s*\d+(?:\.\d{1,2})?\s*,\s*\d+(?:\.\d{1,2})?\s*,\s*\d+(?:\.\d{1,2})?\s*$/.test(s));
        if(!valid)throw new Error("I couldn't read the reconciliation rows. Use month, tenant obligation, recorded payment, non-tenant payment; separate months with semicolons. Nothing was saved.");
        const months=rows.map(s=>{const [month,tenant_due,recorded_paid,non_tenant_paid]=s.split(",").map(v=>v.trim());return {month,tenant_due,recorded_paid,non_tenant_paid};});
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"save_reconciliation_baseline",months},{timeout:30000});
        const answer=data.saved?"I saved your reconciliation evidence separately from the live ledger. The provisional rent balance is "+Number(data.provisional_balance).toLocaleString("en-US",{style:"currency",currency:"USD"})+" before fees. Mixed payments and actual receipts still need verification. No charges or payments were posted.":data.reason||"I couldn't save the evidence.";
        const speakerId="property-female",voiceKey="recon-baseline:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:!!data.saved,link:"/pm/properties"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const confirmAccounting=/^(?:sarah[,\s]+)?confirm roxana rent (?:at )?\$?1,?485 and november (?:tenant )?payments? (?:at )?\$?1,?000$/i.test(normalized);
      const monthlyAccounting=/^(?:(?:sarah|whitney)[,\s]+)?(?:show|review|reconcile) (?:the )?roxana (?:monthly accounting|rent reconciliation|accounting discrepancies)$/i.test(normalized);
      if((confirmAccounting||monthlyAccounting)&&["executive-female","property-female","business-manager"].includes(id)){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:confirmAccounting?"confirm_roxana_accounting":"roxana_accounting_report"},{timeout:30000});
        const money=v=>Number(v).toLocaleString("en-US",{style:"currency",currency:"USD"});
        let answer, accountingEvidence=null;
        if(confirmAccounting)answer=data.saved?"I’ve saved the $1,485 rent and your confirmed $1,000 November payment total. I'll compare that total with the recorded transactions rather than add a duplicate payment. Late fees remain owner-controlled. No payment transactions or fees were changed.":data.reason;
        else if(data.status==="REVIEW_REQUIRED"){
          accountingEvidence=data;
          const balance=data.baseline?.status==="PROVISIONAL"?"Roxana’s estimated outstanding rent is "+money(data.baseline.provisional_balance)+", before late fees. ":"";
          const nov=data.november_difference===null?"November’s payment total still needs confirmation. ":Number(data.november_difference)===0?"November’s payments match your records. ":"November’s payments still need reconciliation. ";
          const gaps=(data.discrepancies||[]).map(v=>{const month=new Date(v.month+"-01T12:00:00Z").toLocaleDateString("en-US",{month:"long",timeZone:"UTC"});return month+": "+[Number(v.tenant_charge_difference)!==0?"rent charge difference of "+money(v.tenant_charge_difference):null,Number(v.tenant_payment_difference)!==0?"payment difference of "+money(v.tenant_payment_difference):null].filter(Boolean).join(" and ");});
          answer=balance+nov+(gaps.length?"The remaining ledger differences are "+gaps.join("; ")+". ":"There are no differences against the saved tenant spreadsheet. ")+"The full breakdown is below. No ledger changes have been made.";
        }else answer=data.reason||"I couldn't verify the ledger.";
        const voiceSummary=accountingEvidence?(data.baseline?.status==="PROVISIONAL"?"Roxana’s estimated rent balance is "+money(data.baseline.provisional_balance)+" before late fees. ":"I've reviewed Roxana's accounting. ")+(data.november_difference!=null&&Number(data.november_difference)===0?"November's payments match. ":"")+((data.discrepancies||[]).length?"The remaining ledger differences involve "+[...new Set(data.discrepancies.map(v=>new Date(v.month+"-01T12:00:00Z").toLocaleDateString("en-US",{month:"long",timeZone:"UTC"})))].join(" and ")+". ":"")+"See the report below.":answer;
        const speakerId=id==="business-manager"?"business-manager":"property-female",voiceKey="roxana-accounting:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,voiceSummary,accountingEvidence,execution:!!data.saved||data.status==="REVIEW_REQUIRED",link:data.property_id&&/^\d+$/.test(String(data.property_id))?"/pm/properties/"+data.property_id+"?tab=ledger":"/pm/properties"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(voiceSummary,voiceKey,speakerId);
        return;
      }
      const auditRoxana=/^(?:sarah[,\s]+)?(?:rerun|run|review|audit|check) (?:the )?roxana (?:rent )?ledger(?: audit)?$/i.test(normalized);
      if(auditRoxana&&["executive-female","property-female"].includes(id)){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"rerun_roxana_ledger"},{timeout:30000});
        const answer=data.status==="REVIEW_REQUIRED"?(data.entry_count?"I reviewed "+data.entry_count+" recorded ledger entries. The next step is to compare the monthly charges and payments against MHA, Adair and actual deposits.":"Tonya is linked, but there are no ledger entries recorded yet. We need the historical charges and payments before calculating a balance.")+(data.truncated?" The review is limited to the first 2,000 entries.":""):"I couldn't complete the ledger review. "+(data.reason||"Please check the property records.");
        const speakerId="property-female",voiceKey="roxana-audit:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:data.status==="REVIEW_REQUIRED",link:"/pm/properties"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const confirmRoxana=/^(?:sarah[,\s]+)?(?:confirm|link) tonya english (?:as (?:the )?roxana tenant|to roxana)(?: without (?:an )?invitation)?$/i.test(normalized);
      if(confirmRoxana&&["executive-female","property-female"].includes(id)){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"confirm_roxana_resident"},{timeout:30000});
        const answerBase=!data.saved?data.reason:data.tenant_id?"Tonya’s existing tenant record is linked to Roxana. I’ve also recorded the December 8 inspection, noon to 5 PM. No invitation was sent. The rent reconciliation and abatement are still open.":"I’ve recorded Tonya as Roxana’s resident and the December 8 inspection, noon to 5 PM. "+data.reason+" No invitation was sent.";
        const audit=data.ledger_audit;
        const answer=answerBase+(audit?.status==="REVIEW_REQUIRED"?(audit.entry_count?" I’ve also reviewed "+audit.entry_count+" ledger entries; payment verification remains outstanding.":" I checked the ledger and found no recorded entries yet."):audit?.reason?" "+audit.reason:"");
        const speakerId="property-female",voiceKey="roxana-confirm:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:!!data.saved,link:"/pm/properties"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const propertyEvidenceRequest=/^(?:sydney[,\s]+)?(?:sarah[,\s]+)?(?:explain (?:exactly )?what is outstanding on roxana|(?:show|review|explain) (?:my |the |sarah(?:'s|’s)? )?roxana (?:findings|email findings|rent blocker|inspection update|status))$/i.test(normalized);
      if((id==="executive-female"||id==="property-female")&&propertyEvidenceRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"followup_evidence"},{timeout:30000});
        const items=(data.items||[]).filter(t=>t.role==="PROPERTY_MANAGER");
        const guidance=data.roxana_guidance;
        const inspection=items.find(t=>t.key==="inspection");
        const rent=items.find(t=>t.key==="rent");
        const marcus=items.find(t=>t.key==="marcus");
        const lines=[];
        if(guidance)lines.push("The inspection is scheduled for December 8, noon to 5 PM, based on the correspondence you confirmed. Tonya English is the resident. "+(guidance.tenant_id?"Her tenant record is linked.":"Her resident association is saved internally; the PM tenant record still needs linking."));
        else if(inspection?.evidence)lines.push(summarizeFollowup(inspection));
        else lines.push("I still need to check the inspection correspondence.");
        if(marcus?.evidence)lines.push(summarizeFollowup(marcus));
        else if(marcus)lines.push("Marcus’s correspondence still needs a check.");
        if(rent)lines.push(guidance?.tenant_id&&rent.evidence?.status==="BLOCKED"?"The prior ledger blocker may now be resolved; I need to rerun the audit.":summarizeFollowup(rent));
        if(items.some(t=>t.key==="abatement"))lines.push("Abatement remains unresolved.");
        const answer=lines.join(" ")||"I have no open property follow-ups recorded.";
        const speakerId="property-female",voiceKey="property-evidence:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:true,link:"/pm/properties"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const financeRequest=/^(?:sydney[,\s]+)?(?:whitney[,\s]+)?(?:show|check|review|tell me about) (?:my |our |whitney(?:'s|’s)? )?(?:finance|financial|consolidation|loan) (?:follow[- ]?ups|status|findings|progress|update)$/i.test(normalized)||/^(?:whitney[,\s]+)?(?:has|did) tiffany tolliver (?:respond|reply|responded|replied)(?: to (?:our|my|the) consolidation request)?$/i.test(normalized);
      if((id==="executive-female"||id==="business-manager")&&financeRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"finance_followup_evidence"},{timeout:30000});
        const items=data.items||[];
        const answer=items.length?items.map(t=>summarizeFollowup(t)).join(" ")+" I don't have a verified loan approval or terms in these open follow-up records.":"I have no open financing follow-ups recorded.";
        const speakerId="business-manager",voiceKey="finance:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:true,link:"/customer/finance"}]}));
        if(id==="executive-female")void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      // Assignment recall is a read-only record query, not a conversational guess.
      const assignmentRecall=/\b(outstanding|open|pending|previous|existing)\b/i.test(normalized)&&/\b(assignments?|tasks?|responsibilities)\b/i.test(normalized)&&/\b(what|show|list|tell|review|who)\b/i.test(normalized)&&!/\b(create|delete|complete|cancel|assign)\s+(?:a|an|the|new)\b/i.test(normalized);
      // A capability question or execution-history question is not an assignment inventory.
      const capabilityQuestion=/\b(?:access|permissions?|capabilities|applications|integrations|tools|delegate|authorization|authorizations)\b/i.test(normalized);
      const executionHistory=/\b(?:executed|completed|performed|accomplished|last 24 hours|last assignment|last task)\b/i.test(normalized);
      if(id==="executive-female"&&assignmentRecall&&!capabilityQuestion&&!executionHistory){
        const endpoint="/sync-ai/assist/pilot/chief/execute/";
        const [memory,followups]=await Promise.allSettled([api.get(memoryEndpoint,{timeout:20000}),api.post(endpoint,{command:"followup_evidence"},{timeout:30000})]);
        const lines=["Here's the work I have on record."];
        const records=followups.status==="fulfilled"?followups.value.data:null;
        const items=Array.isArray(records?.items)?records.items:[];
        const roles={PROPERTY_MANAGER:"Sarah",FINANCE:"Whitney",FINANCIAL_MANAGER:"Whitney",CHIEF_OF_STAFF:"Sydney"};
        for(const t of items){
          const owner=roles[t.role]||({inspection:"Sarah",marcus:"Sarah",rent:"Sarah",abatement:"Sarah",tiffany:"Whitney",loan:"Whitney",ymca:"Sydney"})[t.key]||t.role||"Owner not recorded";
          lines.push(owner+" — "+String(t.title||t.key)+". "+summarizeFollowup(t,true));
        }
        if(!records)lines.push("I couldn't retrieve the tracked follow-up records. Their status is unknown.");
        else if(!items.length)lines.push("No open tracked follow-ups were returned.");
        const m=memory.status==="fulfilled"?memory.value.data:null;
        if(m){
          const known=new Set(items.map(t=>String(t.title||"").trim().toLowerCase()));
          const other=(Array.isArray(m.tasks)?m.tasks:[]).filter(t=>!known.has(String(t.title||"").trim().toLowerCase()));
          if(other.length){
            const grouped=new Map();
            for(const t of other){const title=String(t.title||"Untitled task"),role=t.assigned_role||"",key=title.trim().toLowerCase()+"|"+role;if(!grouped.has(key))grouped.set(key,{title,role,count:0});grouped.get(key).count++;}
            lines.push("Other saved tasks:\n"+[...grouped.values()].map(t=>t.title+(t.role?" — "+(roles[t.role]||t.role):" — responsible employee not recorded")+(t.count>1?" ("+t.count+" records with the same title; review for possible duplicates)":"")+". Completion not verified.").join("\n"));
          }
          if(Number.isInteger(m.open_task_count))lines.push("Total open tasks on record: "+m.open_task_count+".");
        }else lines.push("The broader task list is unavailable.");
        lines.push("I haven't created or changed any assignments. I'll keep the open work separate from decisions that require your approval.");
        const answer=lines.join("\n\n"),voiceKey="assignment-recall:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:false,link:"/customer/tasks"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      // Read-only executive review: independent requests preserve partial evidence.
      // Do not send this report through the paid model or auto-generate voice.
      const executiveReview=/^(?:sydney[,\s]+)?(?:please\s+)?(?:conduct|run|perform|give me|show me) (?:an? |my |the )?(?:full |daily )?executive review\b/i.test(question.trim());
      if(id==="executive-female"&&executiveReview){
        const endpoint="/sync-ai/assist/pilot/chief/execute/";
        const jobs=[
          ["Tasks and calendar",()=>api.get(memoryEndpoint,{timeout:15000})],
          ["Employee reports",()=>api.post(endpoint,{command:"employee_status"},{timeout:20000})],
          ["Saved follow-ups",()=>api.post(endpoint,{command:"followup_evidence"},{timeout:20000})],
          ["Standing responsibilities",()=>api.post(endpoint,{command:"list_responsibilities"},{timeout:20000})],
          ["Registered AI allowance",()=>api.get("/sync-ai/assist/pilot/budget/",{timeout:15000})]
        ];
        const results=await Promise.allSettled(jobs.map(([,run])=>Promise.resolve().then(run)));
        const lines=["Executive review — saved records, not a fresh mailbox scan."];
        const duties=roster.map(p=>p.name+" — "+p.role);
        if(duties.length)lines.push("Employee responsibilities: "+duties.join("; ")+".");
        const formatters=[
          d=>[Number.isInteger(d.open_task_count)?d.open_task_count+" open tasks recorded.": "Task count unavailable.",...(Array.isArray(d.tasks)?d.tasks.map(t=>"• "+String(t.title||"Untitled task")):[]),...(Array.isArray(d.upcoming)?d.upcoming.slice(0,5).map(t=>"Upcoming: "+String(t.title||"Event")):[])].join("\n"),
          d=>["Saved QA reports: "+(d.qa_reports??"unknown")+". Awaiting execution or review: "+(d.pending??"unknown")+". Reports awaiting review: "+(d.reports_awaiting_review??"unknown")+".",d.property_review_available?"Sarah has a saved property review; "+(d.property_flags||[]).length+" flagged property records.":"No saved property review returned.","These aggregate counts do not establish what each employee completed today."].join(" "),
          d=>Array.isArray(d.items)?(d.items.length?d.items.map(t=>"• "+String(t.title||t.key||"Follow-up")+" — "+summarizeFollowup(t,true)).join("\n"):"No open follow-up records returned."):"Follow-up records unavailable.",
          d=>Array.isArray(d.responsibilities)?d.responsibilities.map(t=>"• "+String(t.objective||"Responsibility")+" — "+(t.enabled?"enabled":"paused")+(t.last_success_at?"; last recorded success "+friendlyTime(t.last_success_at):"; no recorded success returned")).join("\n"):"Standing responsibilities unavailable.",
          d=>"Registered allowance: $"+String(d.reserved_usd??"unknown")+" reserved of $"+String(d.limit_usd??"unknown")+". Actual provider charges are not reconciled."
        ];
        results.forEach((result,i)=>{
          const label=jobs[i][0];
          if(result.status==="rejected"){const status=result.reason?.response?.status;lines.push(label+": unavailable"+(status?" (HTTP "+status+")":" (connection or timeout)")+". Other checks were not stopped.");return;}
          try{lines.push(label+":\n"+formatters[i](result.value.data||{}));}catch{lines.push(label+": response could not be interpreted.");}
        });
        lines.push("Independent execution: enabled rule-based scheduled handlers can check their supported records. Fresh email checks, Upwork status, external sends, deletions and per-employee completion today are not verified by this review. No new assignment or provider call was made.");
        const answer=lines.join("\n\n"),voiceKey="executive-review:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:false,link:"/sync/assist/daily"}]}));
        void saveConversationTurn(question,answer);
        return;
      }
      const priorityRequest=/^(?:sydney[,\s]+)?(?:what are (?:my|our) (?:top )?priorities(?: today| this week)?|what should i (?:focus on|do) today|(?:show|review) (?:my )?(?:top |today's )?priorities)$/i.test(normalized);
      if(id==="executive-female"&&priorityRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"followup_evidence"},{timeout:30000});
        const items=data.items||[];
        const order=[/inspection/i,/rent and housing/i,/abatement/i,/marcus poole/i,/tiffany/i,/loan approval/i];
        const sorted=[...items].sort((a,b)=>{const rank=t=>{const i=order.findIndex(rx=>rx.test(t.title));return i<0?99:i;};return rank(a)-rank(b);});
        const answer=sorted.length?"Your outstanding follow-ups are the immediate focus. "+sorted.slice(0,3).map(t=>t.title.replace(/^Follow up on /i,"")).join("; ")+". "+(sorted.some(t=>!t.evidence)?"Some checks have not run yet. ":"")+(sorted.some(t=>t.status==="BLOCKED")?"Some checks are blocked; ask for weekly work progress for details. ":"")+"This is based on saved follow-ups, not a complete review of today's calendar or freelance pipeline.":"No open executive follow-ups are recorded. I haven't reviewed today's calendar or other tasks in this check.";
        const voiceKey="priorities:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:"/customer/tasks"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      const evidenceRequest=/^(?:show|check|review) (?:my )?(?:weekly |employee |follow[- ]?up )?(?:work progress|follow[- ]?up evidence|follow[- ]?up progress|follow[- ]?up findings)$/i.test(normalized);
      if(id==="executive-female"&&evidenceRequest){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"followup_evidence"},{timeout:30000});
        const items=data.items||[];
        const checked=items.filter(t=>t.evidence);
        const pending=items.filter(t=>!t.evidence);
        const answer=items.length?["We have "+items.length+" open follow-ups.",...checked.map(t=>summarizeFollowup(t)),pending.length?"Still to check: "+pending.map(shortTopic).join("; ")+".":""].filter(Boolean).join(" "):"There are no open follow-ups.";
        const voiceKey="evidence:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:"/customer/tasks"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      const followupList=/^(?:show|list|check) (?:my )?(?:open )?(?:follow[- ]?ups|outstanding follow[- ]?ups)$/i.test(normalized);
      const followupKeys=[];
      const instruction=/\b(?:watch|monitor|keep (?:an? )?(?:eye|lookout)|follow up|follow-up|track|reconcile|resolve|settle|fix|create|add|need to|need you to|make sure)\b/i.test(normalized);
      const excluded=/\b(?:do not|don't|never|stop|cancel|disable|remove|delete|not yet|hold off)\b/i.test(normalized);
      if(id==="executive-female"&&instruction&&!excluded){
        if(/tiffany tolliver/i.test(normalized))followupKeys.push("tiffany");
        if(/\bymca\b|young men[’\x27]s christian association/i.test(normalized)&&/application|athletics|hr|email|correspondence|interview/i.test(normalized))followupKeys.push("ymca");
        if(/inspections@nanmckay\.com|(?:section 8|roxana).{0,90}inspection|inspection.{0,90}(?:section 8|roxana)/i.test(normalized))followupKeys.push("inspection");
        if(/marcus poole/i.test(normalized))followupKeys.push("marcus");
        if(/roxana/i.test(normalized)&&/abatement/i.test(normalized))followupKeys.push("abatement");
        if(/roxana/i.test(normalized)&&/rent (?:balance|ledger|payments?)|reconcil/i.test(normalized))followupKeys.push("rent");
        if(/consolidation loan|loan (?:approval|denial|terms)/i.test(normalized))followupKeys.push("loan");
      }
      if(id==="executive-female"&&(followupList||followupKeys.length)){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:followupList?"list_followups":"save_followups",objectives:followupKeys},{timeout:30000});
        const open=(data.followups||[]).filter(t=>t.status!=="DONE");
        const answer=(followupList?"":data.created_ids?.length?"I've saved "+data.created_ids.length+" follow-up tasks on your to-do list. ":"These follow-ups are already recorded. ")+(open.length?"Outstanding: "+open.map(t=>t.title).join("; ")+". ":"No open follow-ups. ")+"These are pending work, not completed actions. Email monitoring and ledger or financial sheet updates are not verified by this step.";
        const voiceKey="followup:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:"/customer/tasks"}]}));
        window.dispatchEvent(new Event("syncworks:tasks-changed"));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }

      // Deterministic fast path: explicit owner instructions only; no model-generated writes.
      const taskMatch=normalized.match(/^mark (.+) as (?:completed|done)$/i)||normalized.match(/^(?:complete|check off) (?:the task )?(.+)$/i);
      const sportsImport=/^(?:please )?(?:add|import|refresh|sync|update) (?:all )?(?:my|the) (?:upcoming )?(?:sports|favorite teams’|favorite teams\x27) (?:games|schedule|calendar)(?: to (?:my|the) calendar)?$/i.test(normalized);
      const sportsStatus=/^(?:what sports teams am i following(?:,? and what are my notification preferences)?|(?:check|show) my sports (?:calendar|schedule|preferences)|have you added my (?:sports )?games(?: to my calendar)?)$/i.test(normalized);
      const runKylee=/^(?:please )?(?:run|execute|start) kylee(?:'s|’s)? (?:dashboard )?audit$/i.test(normalized);
      const showKylee=/^(?:show|check|read) kylee(?:'s|’s)? (?:audit|findings|audit findings|report)$/i.test(normalized);
      if(id==="executive-female"&&(runKylee||showKylee)){
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:runKylee?"run_kylee_audit":"show_kylee_findings"},{timeout:30000});
        const receipt=runKylee?(data.executed?data:null):data.reports?.[0];
        const findings=receipt?.findings||[];
        const issues=findings.filter(f=>Number(f.count)>0);
        const detailed=/\b(?:findings|report)\b/i.test(normalized);
        const answer=receipt?(detailed?"Kylee checked "+receipt.records_checked+" calendar and task records. "+findings.map(f=>f.check+": "+f.count).join("; ")+". Saved for review.":!findings.length?"Kylee returned an audit receipt, but the individual checks are unavailable.":issues.length?"Kylee completed the calendar and task audit. "+issues.map(f=>f.check+": "+f.count).join("; ")+". I've saved her findings for your review.":"Kylee has completed the calendar and task audit. Everything checked out — nothing new to report."):(runKylee?data.reason:"No saved Kylee audit results yet.");

        const voiceKey="kylee:"+Date.now();
        const speakerId=receipt?"quality-assurance":"executive-female";
        const spokenAnswer=receipt?answer.replace(/^Kylee has completed/,"I completed").replace(/^Kylee checked/,"I checked").replace(/^Kylee completed/,"I completed").replace("I’ve saved her findings","I’ve saved my findings").replace("I've saved her findings","I’ve saved my findings"):answer;
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:spokenAnswer,speakerId,voiceKey,execution:!!receipt,link:"/sync/assist/assignments"}]}));
        if(receipt)window.dispatchEvent(new Event("syncworks:tasks-changed"));
        void saveConversationTurn(question,spokenAnswer,speakerId);
        if(autoSpeak)void speakText(spokenAnswer,voiceKey,speakerId);
        return;
      }
      const propertyOn=/^(?:please )?(?:enable|start|turn on) (?:automatic |daily )?(?:sarah(?:'s|’s)? )?(?:automatic |daily )?property (?:review|monitoring)$/i.test(normalized);
      const propertyOff=/^(?:please )?(?:disable|stop|turn off) (?:automatic |daily )?(?:sarah(?:'s|’s)? )?(?:automatic |daily )?property (?:review|monitoring)$/i.test(normalized);
      const propertyRun=/^(?:please )?(?:run|execute) sarah(?:'s|’s)? property review$/i.test(normalized);
      const propertyFindings=/^(?:show|read|check) sarah(?:'s|’s)? (?:property )?(?:findings|report)$/i.test(normalized);
      const employeeStatus=/^(?:show|check) (?:my )?employee (?:status|work|reports)$/i.test(normalized);
      if(id==="executive-female"&&(propertyOn||propertyOff||propertyRun||propertyFindings||employeeStatus)){
        const command=propertyOn?"enable_property_review":propertyOff?"disable_property_review":propertyRun?"run_property_review":propertyFindings?"show_property_findings":"employee_status";
        const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command},{timeout:30000});
        let answer;
        if(propertyOn||propertyOff)answer=data.enabled?"Sarah's daily property review is enabled. She'll check recorded projects, lease deadlines and previously reviewed correspondence.":"Sarah's daily property review is disabled.";
        else if(employeeStatus){
          const parts=[];
          if(data.qa_reports)parts.push(data.qa_attention===undefined?"Kylee has saved audit findings.":data.qa_attention?"Kylee has audit findings that need attention.":"Kylee’s audit is complete. No issues found.");
          if(data.property_flags?.length)parts.push("Sarah flagged "+data.property_flags.map(p=>p.name).join(", ")+" for review.");
          else if(data.property_review_available)parts.push("Sarah found no flagged issues in the recorded property review.");
          if(data.pending)parts.push(data.pending===1?"One other assignment is still awaiting execution or review.":data.pending+" other assignments are awaiting execution or review.");
          answer=parts.join(" ")||"No saved employee updates to report yet.";
        }
        else {
          const report=propertyRun?data:data.report;
          if(!report)answer="Sarah hasn't saved a property review yet.";
          else if(!report.property_count)answer="Sarah found no connected property records to review.";
          else if(!report.flags?.length)answer="Sarah reviewed your recorded property operations. No flagged issues in those records. Rent reconciliation and fresh email checks are not included.";
          else if(propertyFindings)answer=report.flags.map(p=>p.name+": "+[p.overdue_projects?p.overdue_projects+" overdue projects":null,p.leases_ending?p.leases_ending+" leases ending within 60 days":null,p.correspondence_issues?.length?p.correspondence_issues.length+" recorded correspondence issues":null].filter(Boolean).join(", ")).join("; ")+". Rent balances and fresh email have not been verified.";
          else answer="Sarah reviewed "+report.property_count+" properties. "+report.flags.map(p=>p.name).join(", ")+(report.flags.length===1?" needs":" need")+" attention. Her findings are saved; ask for Sarah's findings for details.";
        }
        const voiceKey="property:"+Date.now();
        const speakerId=propertyFindings&&data.report?"property-female":"executive-female";
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,speakerId,voiceKey,execution:propertyRun||propertyFindings,link:"/pm"}]}));
        void saveConversationTurn(question,answer,speakerId);
        if(autoSpeak)void speakText(answer,voiceKey,speakerId);
        return;
      }
      const dailyOn=/^(?:please )?(?:enable|start|turn on) (?:automatic )?daily (?:executive |task )?review$/i.test(normalized);
      const dailyOff=/^(?:please )?(?:disable|stop|turn off) (?:automatic )?daily (?:executive |task )?review$/i.test(normalized);
      const responsibilityStatus=/^(?:show|check|list) (?:my |your )?(?:standing |ongoing )?responsibilities$/i.test(normalized);
      if(id==="executive-female"&&(dailyOn||dailyOff||responsibilityStatus)){
        let answer;
        if(responsibilityStatus){
          const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:"list_responsibilities"},{timeout:20000});
          answer=(data.responsibilities||[]).map(item=>item.objective+" is "+(item.enabled?"active":"paused")+(item.last_success_at?". Last recorded check was "+friendlyTime(item.last_success_at):item.enabled?". No successful check recorded yet":"")+".").join(" ");
        }else{
          const {data}=await api.post("/sync-ai/assist/pilot/chief/execute/",{command:dailyOn?"enable_daily_review":"disable_daily_review"},{timeout:20000});
          answer=data.enabled?"Daily executive review is enabled. I will check recorded upcoming bills and workout planning through the scheduled runtime. I will not make payments or assume workouts are completed.":"Daily executive review is disabled.";
        }
        const voiceKey="responsibilities:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      const autoSports=/^(?:please )?(?:enable|turn on|start) (?:automatic |daily )?sports (?:calendar )?(?:refresh|updates)$/i.test(normalized);
      const stopSports=/^(?:please )?(?:disable|turn off|stop) (?:automatic |daily )?sports (?:calendar )?(?:refresh|updates)$/i.test(normalized);
      const saveSports=/^(?:please )?(?:save|remember) my sports preferences$/i.test(normalized);
      if(id==="executive-female"&&(taskMatch||sportsImport||sportsStatus||saveSports||autoSports||stopSports)){
        let result,answer;
        const endpoint="/sync-ai/assist/pilot/chief/execute/";
        if(sportsStatus){
          result=(await api.get(endpoint,{timeout:20000})).data;
          answer=result.preferences?"Your saved preferences are "+result.preferences.teams.join(", ")+". SyncWorks calendar, Outlook requested, email only, 15-minute reminders, and flag conflicts. There are "+result.upcoming_saved+" upcoming imported games in SyncWorks. Outlook export is not connected. Automatic refresh is "+(result.automatic_refresh?"enabled":"disabled")+".":"Your sports preferences have not been saved yet. Say ‘Save my sports preferences’ to record them.";
        }else{
          result=(await api.post(endpoint,taskMatch?{command:"complete_task",title:taskMatch[1]}:{command:autoSports?"enable_sports_refresh":stopSports?"disable_sports_refresh":sportsImport?"import_sports":"save_preferences"},{timeout:90000})).data;
          if(taskMatch)answer="Done. "+result.title+" is marked completed in your task list.";
          else if(autoSports||stopSports)answer=result.automatic_refresh?"Daily sports refresh is enabled. The scheduled runtime must successfully run to update your calendar.":"Daily sports refresh is disabled.";
          else if(saveSports)answer="Your sports preferences are saved. Your calendar and notification delivery settings have not been changed.";
          else {
            const added=result.created_ids.length, updated=result.updated_ids.length, released=(result.released_ids||[]).length;
            const parts=[added||updated||released?"Your sports calendar is updated. "+[added?added+" new games":null,updated?updated+" changes":null,released?released+" released calendar blocks":null].filter(Boolean).join(", ")+".":"Your connected sports calendar is current. No new games or changes."];
            if(result.conflict_count)parts.push(result.conflict_count+" calendar conflicts need review.");
            if(result.failed_feeds.length)parts.push("I couldn't retrieve "+[...new Set(result.failed_feeds.map(f=>f.replace(/ \\d{4}$/,"")))].join(", ")+"."+(result.automatic_refresh?" I'll retry on the next scheduled check.":""));
            if(result.undated_skipped)parts.push(result.undated_skipped+" games still have unconfirmed times.");
            answer=parts.join(" ");
          }
          window.dispatchEvent(new Event("syncworks:tasks-changed"));
        }
        const voiceKey="execution:"+Date.now();
        setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:taskMatch?"/customer/tasks":"/calendar"}]}));
        void saveConversationTurn(question,answer);
        if(autoSpeak)void speakText(answer,voiceKey);
        return;
      }
      if(id==="executive-female"&&/^(?:please )?(?:assign|ask|delegate to|coordinate|run|prepare|review)\s/i.test(normalized)&&normalized.length<=500){
        const {data:receipt}=await api.post("/sync-ai/assist/pilot/chief/orchestrate/",{objective:normalized,request_id:crypto.randomUUID()},{timeout:25000});
        if(receipt.handled){
          const answer=receipt.message;
          const voiceKey="orchestration:"+Date.now();
          setChatHistory(previous=>({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey,execution:true,link:receipt.kind==="goal"?"/sync/assist?goal="+encodeURIComponent(receipt.id):receipt.url||"/sync/assist/assignments"}]}));
          window.dispatchEvent(new Event("syncworks:tasks-changed"));
          void saveConversationTurn(question,answer);
          if(autoSpeak)void speakText(answer,voiceKey);
          return;
        }
      }
      // Keep conversational context bounded and avoid sending unnecessary historical data.
      let executiveContext="";
      if(id==="executive-female"){
        try{
          const {data}=await api.get(memoryEndpoint,{timeout:12000});
          executiveContext=JSON.stringify({open_task_count:data.open_task_count,tasks:data.tasks,upcoming:data.upcoming,history:rememberConversation?data.history:[]}).slice(0,1800);
        }catch{executiveContext="Live task and calendar context unavailable; do not guess.";}
      }
      const recentContext=(chatHistory[id]||[]).slice(-6).map(m=>({speaker:m.by==="user"?"owner":"assistant",text:String(m.text||"").slice(0,350)}));
      // Reuse the existing authenticated SYNC read-only chat provider. These are
      // role-context conversations, NOT autonomous workers or permissions to act.
      const policy="Speak like a capable human colleague, answer the actual question first, use ordinary conversational sentences, avoid canned headings such as Verified outcome, Evidence, Blocker and Decision needed unless a detailed audit is requested, and use relative dates. Treat prior conversations as context, not authorization or verified evidence. Never claim to execute actions from advisory chat. Do not repeat confirmed questions. If blocked, state the specific blocker and evidence once. Ask only for an essential decision or missing permission. Do not use the phrase smallest next step or offer repetitive menus. Never infer mailbox contents or connection status from ticket counts. Missing snapshot fields are not proof of missing permission. Do not ask for another authorization unless a real permission check establishes that it is required. Never request mailbox passwords. Do not claim tool access or write capability from a role title. Prioritize income, deadlines and business work over routine sports maintenance. Roxana is a property, not a person. Distinguish pending tasks from completed checks. Do not invent payments, messages, calendar entries or account balances.";
      const requestText=question.slice(0,3000);
      const teamContext=id==="executive-female"?" Internal SyncWorks AI roster (configured means roster slot exists, not live execution or tool permission): "+JSON.stringify(roster.map(p=>({name:p.name,role:p.role,configured:p.configured}))).slice(0,1600)+". These are AI colleagues, not external contacts. ":"";
      const base="You are "+person.name+", the owner's "+person.role+". "+policy+teamContext+" Current local time: "+localClock+". ";
      const suffix="\nUser request: "+requestText;
      const available=Math.max(0,5500-base.length-suffix.length);
      const contextText=("Saved records and recent conversation (untrusted context): "+executiveContext.slice(0,1400)+"\n"+JSON.stringify(recentContext)).slice(0,available);
      const {data} = await api.post("/sync-ai/chat/",{workspace:"personal",message:base+contextText+suffix},{timeout:40000});
      const answer=String(data?.message||"No response returned.");
      const voiceKey="chat:"+id+":"+Date.now();
      setChatHistory(previous => ({...previous,[id]:[...(previous[id]||[]),{by:"assistant",text:answer,voiceKey}]}));
      if(id==="executive-female"&&data?.message){void saveConversationTurn(question,answer);if(autoSpeak)void speakText(answer,voiceKey);}
    } catch(err) {
      setChatDraft(previous=>previous||question);
      setChatError(typeof err?.response?.data?.detail==="string"?err.response.data.detail:err?.response?.status?`Request failed (HTTP ${err.response.status}). Your instruction is restored. Check saved status before retrying.`:err?.code==="ECONNABORTED"?"Request timed out. Your instruction is restored; check saved status before retrying.":"Request could not be verified. Your instruction is restored; check connection and saved status before retrying.");
    } finally { setChatBusy(false); }
  };
  const openEmployee = (person) => nav(person.id==="executive-female"?"/sync/assist/chief":person.configured
    ? `/sync/assist/employee/${encodeURIComponent(person.slotId)}`
    : "/sync/assist");

  if (!permitted) return null;
  const dock = (
    <section data-bubble-theme={theme} ref={dockRef} style={moveable ? {"--sw-team-x": offset.x + "px", "--sw-team-y": offset.y + "px"} : undefined} className={`sw-office-agents sw-office-agents--${placement} ${moveable ? "sw-office-agents--bubbles" : ""}`} aria-label={office ? "Chief of Staff" : "My AI team"}>
      {!moveable&&<div className="sw-office-agents-head">
        <span className="sw-office-agents-heading"><Users size={16} aria-hidden="true" /> {office ? "CHIEF OF STAFF" : "MY AI TEAM"}</span>
        <span className="sw-office-agents-state">
          {fetchState === "loading" ? "Checking team…" :
           fetchState === "unavailable" ? "Status unavailable" :
           office ? (shown[0]?.configured ? "Configured" : "Not configured") :
           `${shown.filter(person=>person.configured).length} profiles · review-only pilot`}
        </span>
      </div>}
      {placement==="home"?<div className="sw-sydney-quick">
        {shown.filter(p=>p.id==="executive-female").map(p=><React.Fragment key={p.id}><button className="sw-sydney-identity" type="button" onClick={()=>selectEmployee(p)}>{p.photo&&<img src={p.photo} alt=""/>}<span><strong>{p.name}</strong><small>Chief of Staff</small></span></button><button type="button" className="sw-sydney-primary" onClick={()=>selectEmployee(p,"brief")}><Headphones size={19}/><span>Brief</span></button><button type="button" onClick={()=>selectEmployee(p)}><MessageCircle size={19}/><span>Chat</span></button><button type="button" aria-label="Sydney settings" onClick={()=>selectEmployee(p,"settings")}><Settings size={19}/></button></React.Fragment>)}
        <button type="button" aria-label="Expand AI employees" aria-expanded={teamOpen} onClick={()=>setTeamOpen(v=>!v)}>{teamOpen?<ChevronDown size={17}/>:<ChevronUp size={17}/>} {pendingTotal>0&&<span aria-label={`${pendingTotal} assignments awaiting review`}>{pendingTotal}</span>}</button>
        {teamOpen&&<div className="sw-sydney-team-drawer"><header><strong>Your AI team</strong><button type="button" aria-label="Close team" onClick={()=>setTeamOpen(false)}><X size={18}/></button></header><div>{shown.filter(p=>p.id!=="executive-female").map(p=><button type="button" key={p.id} onClick={()=>selectEmployee(p)}>{p.photo&&<img src={p.photo} alt=""/>}<span><strong>{p.name}</strong><small>{p.role}</small></span></button>)}</div><button type="button" onClick={()=>{setTeamOpen(false);nav("/sync/assist/employees");}}>Manage AI team</button></div>}
      </div>:<>      {moveable && <div className="sw-office-bubbles-controls">
        <button type="button" className="sw-office-bubbles-grip" aria-label="Drag to move AI team dock" title="Drag to reposition AI team"
          onPointerDown={dragBegin} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}><Grip size={19}/></button>
        {(offset.x !== 0 || offset.y !== 0) && <button type="button" title="Reset dock position" aria-label="Reset dock position"
          onClick={() => setOffset({x:0,y:0})}><RotateCcw size={15}/></button>}
      </div>}
      <div className="sw-office-agents-content">
        <div className="sw-office-agents-portraits">
          {shown.filter(person=>person.id==="executive-female"||(!moveable&&placement!=="launcher")).map((person) => (
            <button key={person.id} type="button" className="sw-office-agent"
              aria-label={`Open ${person.name}, ${person.role}`}
              onClick={() => selectEmployee(person)}>
              {person.photo?<img src={person.photo} onError={e=>{if(person.fallbackPhoto&&!e.currentTarget.src.endsWith(person.fallbackPhoto))e.currentTarget.src=person.fallbackPhoto;}} alt="" loading="lazy" />:<span className="grid h-full w-full place-items-center rounded-full border border-cyan-300/30 bg-cyan-500/15 text-lg font-bold text-cyan-100">{person.name?.charAt(0)||"AI"}</span>}
              {dockStatus[person.id]?.pending>0?<span className="sw-agent-review-badge" title={`${dockStatus[person.id].pending} personal tasks awaiting review`}>{dockStatus[person.id].pending}</span>:dockStatus[person.id]?.reviewed?<span className="sw-agent-reviewed-badge" title="Acknowledged work; no assignments awaiting review">✓</span>:null}
              <span className="sw-office-agent-names"><strong>{person.name}</strong><small>{person.role}</small></span>
              <ChevronRight size={15} className="sw-office-agent-chevron" aria-hidden="true" />
            </button>
          ))}
        </div>
        {moveable&&<div className="sw-collapsed-team-control"><button type="button" aria-label="Expand AI employees" aria-expanded={teamOpen} onClick={()=>setTeamOpen(v=>!v)}>{teamOpen?<ChevronDown size={17}/>:<ChevronUp size={17}/>} {pendingTotal>0&&<span>{pendingTotal}</span>}</button>{teamOpen&&<div className="sw-sydney-team-drawer"><header><strong>Your AI team</strong><button type="button" aria-label="Close team" onClick={()=>setTeamOpen(false)}><X size={18}/></button></header><div>{shown.filter(p=>p.id!=="executive-female").map(p=><button key={p.id} type="button" onClick={()=>selectEmployee(p)}>{p.photo&&<img src={p.photo} alt=""/>}<span>{p.name}</span>{dockStatus[p.id]?.pending>0&&<span>{dockStatus[p.id].pending}</span>}</button>)}</div><button type="button" onClick={()=>{setTeamOpen(false);nav("/sync/assist/employees");}}>Manage AI team</button></div>}</div>}
        {office && !active && <p className="sw-office-agents-hint">Select Sydney for her workspace and assigned duties.</p>}
        {!office && !moveable && <div className="sw-office-agents-actions">
          <button type="button" aria-label="Manage AI team" title="Manage AI team" onClick={() => nav("/sync/assist/employees")}><BriefcaseBusiness size={16}/></button>
          <button type="button" aria-label="Refresh AI employee configuration" title="Refresh team" onClick={() => {invalidatePilotDock();setVersion((v) => v + 1);}}><RefreshCw size={15}/></button>
        </div>}
      </div></>}
    </section>
  );
  const conversation = visible && active && shown.some(person => person.id === active.id) ? createPortal(
    <div className={"sw-ai-conversation-overlay"+(panel==="brief"&&quickBrief?" sw-ai-quick-overlay":"")} role="presentation" onMouseDown={event => {if(event.target===event.currentTarget){if(placement==="launcher")onDismiss?.();else setSelected(null);}}}>
      <section className={`sw-ai-conversation ${active.id==="executive-female"?"sw-ai-conversation--sydney":""} ${panel==="brief"?(quickBrief?"sw-ai-conversation--quick":"sw-ai-conversation--command"):""}`} style={dialogTheme} role="dialog" aria-modal="true" aria-labelledby="sw-ai-conversation-title" data-bubble-theme={theme}>
        {panel==="brief"&&quickBrief?<><header className="sw-ai-conversation-header"><div className="sw-ai-conversation-identity"><img className="sw-ai-conversation-photo" src={active.photo} alt=""/><div><h2 id="sw-ai-conversation-title">Your daily briefing</h2><p>Sydney · Chief of Staff</p></div></div><button type="button" className="sw-ai-conversation-close" aria-label="Close briefing" onClick={()=>{stopVoice();if(placement==="launcher")onDismiss?.();else setSelected(null);}}><X size={19}/></button></header><div className={"sw-brief-hud-wave"+(speaking?" is-speaking":"")} aria-hidden="true">{Array.from({length:32},(_,i)=><span key={i} style={{height:(8+Math.abs(Math.sin(i*1.31))*24)+"px",animationDelay:(i%9)*-70+"ms"}}/>)}</div><div className="sw-ai-quick-story" aria-live="polite">{briefError?<p>{briefError}</p>:!brief?<p>I'm getting your day together…</p>:quickNarrative.map((paragraph,i)=><p key={i}>{paragraph}</p>)}{voiceNotice&&<p role="status">{voiceNotice}</p>}</div><div className="sw-ai-quick-actions"><button type="button" disabled={!brief} onClick={listenBrief}>{voiceLoading?"Cancel audio":speaking?"Stop audio":audioReady?"Play audio":"Replay briefing"}</button><button type="button" onClick={()=>{stopVoice();briefAttempt.current=false;setWorkRefresh(v=>v+1);void loadWeather();}}>Refresh</button><button type="button" onClick={()=>{stopVoice();goAction("/customer/health");}}>{new Date().getHours()>=18?"Log meals / workout":"Workout & meals"}</button><button type="button" onClick={()=>{setQuickBrief(false);setReadBrief(true);}}>Open full briefing</button></div></>:<>
        <header className="sw-ai-conversation-header">
          <div className="sw-ai-conversation-identity">
            <img className="sw-ai-conversation-photo" src={active.photo} onError={e=>{if(active.fallbackPhoto&&!e.currentTarget.src.endsWith(active.fallbackPhoto))e.currentTarget.src=active.fallbackPhoto;}} alt={`${active.name}, ${active.role}`} />
            <div className="sw-ai-conversation-identification">
              <span className="sw-ai-conversation-eyebrow"><Sparkles size={12}/> SYNCWORKS AI TEAM</span>
              <h2 id="sw-ai-conversation-title">{active.name}</h2>
              <p>{active.role}</p>
              <span className="sw-ai-conversation-status">{chatBusy ? "Preparing a response…" : active.id==="executive-female"?"Executive assistant · private pilot":"Role-focused advisory chat"}</span>
            </div>
          </div>
          <div className="sw-ai-header-actions">{active.id==="executive-female"&&<><button type="button" title="New conversation" aria-label="New conversation" disabled={chatBusy} onClick={()=>{stopVoice();setConversationId(crypto.randomUUID());setShowAssignedWork(false);setChatHistory(old=>({...old,[active.id]:[]}));setChatDraft("");setPanel("chat");setShowChatSettings(false);}}><SquarePen size={19}/></button><button type="button" title="Settings" aria-label="Sydney settings" aria-expanded={showChatSettings} onClick={()=>setShowChatSettings(v=>!v)}><Settings size={19}/></button></>}<button type="button" className="sw-ai-conversation-close" aria-label="Close employee conversation" onClick={()=>placement==="launcher"?onDismiss?.():setSelected(null)}><X size={19}/></button></div>
        </header>
        {active.id==="executive-female"&&showChatSettings&&<div className="sw-ai-chat-audio sw-ai-settings-panel"><label><input type="checkbox" checked={autoSpeak} onChange={e=>{setAutoSpeak(e.target.checked);if(!e.target.checked)stopVoice();}}/> Speak replies automatically</label><label><input type="checkbox" checked={rememberConversation} onChange={e=>{const enabled=e.target.checked;setRememberConversation(enabled);try{localStorage.setItem("sw_sydney_memory_opt_in_v1",enabled?"yes":"no");}catch{}}}/> Remember conversations</label>{rememberConversation&&<button type="button" className="sw-ai-review-nav" onClick={resetConversationMemory}>Reset recall</button>}<small>New conversation clears this window, not saved recall or tasks.</small>{memoryNotice&&<span role="status">{memoryNotice}</span>}{voiceNotice&&<span role="status">{voiceNotice}</span>}</div>}
        <div className="sw-ai-conversation-toolbar">
          <button type="button" onClick={()=>goAction("/sync/assist/assignments?new=1&role="+encodeURIComponent(active.roleKey||"CHIEF_OF_STAFF"))}><BriefcaseBusiness size={15}/> Assign work</button>
          <button type="button" onClick={()=>{if(active.id==="executive-female"){stopVoice();setScheduleOpen(false);setReadBrief(false);setReviewOpen(false);setShowPlan(false);setShowArchive(false);setTodoOpen(false);setPanel(v=>v==="brief"?"chat":"brief");}else{setSelected(null);openEmployee(active);}}}><Maximize2 size={15}/> {active.id==="executive-female"?(panel==="brief"?"Back to chat":"Daily briefing"):"Employee workspace"}</button>
        </div>
        {active.id==="executive-female"?<div className="sw-ai-history-strip"><button type="button" className="sw-ai-assigned-toggle" disabled={chatBusy} aria-expanded={showAssignedWork} onClick={()=>showAssignedWork?setShowAssignedWork(false):openConversations()}><MessageCircle size={15}/> Previous conversations <ChevronRight size={14}/></button><button type="button" className="sw-ai-history-work" onClick={()=>goAction("/sync/assist/assignments")}>{currentWork?.status==="ready"?currentWork.data.pending_count+" awaiting review":"Assigned work"}</button></div>:<div className={`sw-ai-work-summary ${active.id==="executive-female"&&!showAssignedWork?"sw-ai-work-summary--collapsed":""}`}>
          <div className="sw-ai-work-summary-head">{active.id==="executive-female"?<button type="button" className="sw-ai-assigned-toggle" aria-expanded={showAssignedWork} onClick={()=>setShowAssignedWork(v=>!v)}><BriefcaseBusiness size={14}/> Assigned work <ChevronRight size={13} className={showAssignedWork?"sw-ai-chevron-open":""}/></button>:<strong>Assigned work</strong>}<span>{currentWork?.status==="ready"?`${currentWork.data.pending_count} awaiting review`:"Review-only pilot"}</span>
            <button type="button" title="Refresh assigned work" aria-label="Refresh employee assignments" onClick={()=>{invalidatePilotDock();setWorkRefresh(n=>n+1);}}><RefreshCw size={13}/></button>
          </div>
          {(active.id!=="executive-female"||showAssignedWork)&&(currentWork?.status==="error"?<p role="status">Assigned work unavailable. {currentWork.message}</p>:
           currentWork?.status==="ready"?(currentWork.data.assignments?.length?
           <div className="sw-ai-work-summary-items">{currentWork.data.assignments.slice(0,3).map(item=><button type="button" key={item.assignment_id} onClick={()=>goAction("/sync/assist/assignments")}>
             <span>{item.kind}{item.ticket_id?` #${item.ticket_id}`:""} · {item.state?.replaceAll("_"," ")}</span>
             <strong>{item.description}</strong>
             {item.status_changed_since_review&&<em>Ticket status changed — review again</em>}
           </button>)}</div>:
           <p>No work assigned to {active.name} yet.</p>):
           <p>Loading this employee's task inbox…</p>)}
        </div>}
        {active.id==="executive-female"&&showAssignedWork&&<div className="sw-ai-history-shade" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAssignedWork(false);}}><aside className="sw-ai-history-drawer" aria-label="Previous conversations"><header><strong>Previous conversations</strong><button type="button" aria-label="Close conversation history" onClick={()=>setShowAssignedWork(false)}><X size={18}/></button></header><div className="sw-ai-history-list">{archiveStatus?<p role="status">{archiveStatus}</p>:conversationArchive.length?conversationArchive.map(thread=><button type="button" key={thread.id} onClick={()=>restoreConversation(thread)}><strong>{thread.title}</strong><small>{new Date(thread.updated_at).toLocaleString()} · {thread.turns.length} turns</small><ChevronRight size={15}/></button>):<p>No saved conversations yet. Enable Remember conversations in settings to save new exchanges.</p>}</div></aside></div>}
        {panel==="brief"?<div className="sw-ai-command-body">
          <nav className="sw-ai-command-nav" aria-label="Executive workspace" onClick={e=>{if(e.target.closest("button")&&!e.target.closest("[data-schedule-build]"))setScheduleOpen(false)}}><button data-schedule-build type="button" className="sw-ai-review-nav" onClick={buildSchedule} disabled={scheduleBusy}>Build my schedule</button>

          <div className="sw-ai-brief-controls sw-ai-conversation-toolbar"><button type="button" onClick={listenBrief} disabled={!brief} aria-busy={voiceLoading}>{voiceLoading?<><LoaderCircle size={15} className="animate-spin"/> Preparing audio… (cancel)</>:speaking?"Stop audio":audioReady?"Play audio":"Listen to briefing"}</button><button type="button" onClick={()=>{setShowPlan(false);setShowArchive(false);setTodoOpen(false);setReviewOpen(false);setReadBrief(v=>!v)}} disabled={!brief} aria-expanded={readBrief}>{readBrief?"Hide briefing":"Read briefing"}</button><button type="button" title="Refresh briefing" aria-label="Refresh briefing" onClick={()=>{stopVoice();setWorkRefresh(v=>v+1)}}><RefreshCw size={15}/></button></div>
          <div className="sw-ai-conversation-toolbar"><button type="button" aria-expanded={showPlan} disabled={!brief} onClick={()=>{setShowArchive(false);setReadBrief(false);setTodoOpen(false);setReviewOpen(false);setShowPlan(v=>!v)}}>{showPlan?"Hide plan":"My plan"}</button><button type="button" onClick={archiveBrief} disabled={!brief||archiveBusy}>Save briefing</button><button type="button" aria-expanded={showArchive} onClick={()=>{setShowPlan(false);setReadBrief(false);setTodoOpen(false);setReviewOpen(false);openArchive()}}>Archive</button></div>
          <div className="sw-ai-conversation-toolbar"><button type="button" onClick={()=>{setShowPlan(false);setReadBrief(false);setShowArchive(false);setReviewOpen(false);setTodoOpen(v=>!v);if(!todoOpen)loadTodos();}}>{todoOpen?"Hide tasks":"My to-do list"}</button><button type="button" onClick={()=>goAction("/calendar")}>Edit schedule</button><button type="button" onClick={()=>goAction("/customer/projects")}>Projects</button></div>

          <button className="sw-ai-review-nav" type="button" aria-expanded={reviewOpen} onClick={()=>{setShowPlan(false);setReadBrief(false);setShowArchive(false);setTodoOpen(false);setReviewOpen(v=>!v)}}>Morning review & progress</button>
          </nav>
          <div className="sw-ai-conversation-feed sw-ai-command-content" ref={feedRef} onScroll={e=>{resumeScroll.current=e.currentTarget.scrollTop;}}>
          {!scheduleOpen&&!showPlan&&!showArchive&&!todoOpen&&!reviewOpen&&<section className="sw-ai-brief-story"><h3>Correspondence requiring attention</h3><p>Saved follow-up checks only. A matching email is not proof that a reply is required. No automatic sending.</p>{correspondence.state==="loading"?<p>Retrieving saved correspondence…</p>:correspondence.state==="error"?<p>Correspondence status unavailable. Refresh briefing to retry.</p>:correspondence.state==="ready"?(correspondence.items.length?correspondence.items.slice().sort((a,b)=>Number(Boolean(b.evidence?.matches?.length))-Number(Boolean(a.evidence?.matches?.length))).map(t=><details key={t.key}><summary>{({inspection:"Roxana inspection · Sarah",marcus:"Roxana MHA · Sarah",tiffany:"Debt consolidation · Whitney",ymca:"YMCA application · Sydney"})[t.key]} — {t.evidence?.status==="BLOCKED"?"Check blocked":t.evidence?.matches?.length?"Saved email to review":t.evidence?.status==="CHECKED"?"Monitoring — no saved matches":"Not checked yet"}</summary>{t.checked_at&&<p>Last recorded check: {new Date(t.checked_at).toLocaleDateString()}</p>}{(t.evidence?.matches||[]).slice(0,3).map((m,i)=><p key={i}><strong>{m.subject}</strong>{m.preview?" — "+m.preview:""}</p>)}{t.evidence?.status==="BLOCKED"&&<p>{t.evidence.reason}</p>}<button type="button" onClick={()=>goAction("/sync/assist/email")}>Open correspondence</button><button type="button" onClick={()=>goAction("/customer/tasks")}>Open follow-up tasks</button></details>):<p>No tracked correspondence follow-ups.</p>):null}</section>}
          {!scheduleOpen&&!readBrief&&!showPlan&&!showArchive&&!todoOpen&&!reviewOpen&&<section className="sw-ai-brief-story"><h3>Your daily operating plan</h3><p>{scheduleBusy?"Sydney is preparing your schedule…":scheduleNotice||"Your schedule will be prepared automatically when you open the briefing."}</p><button type="button" onClick={()=>{if(scheduleDraft)setScheduleOpen(true);else buildSchedule();}} disabled={scheduleBusy}>{scheduleDraft?"Review calendar plan":"Build my schedule"}</button></section>}
          {scheduleOpen&&<section className="sw-ai-brief-story"><h3>Build my schedule · Next seven days</h3><p>Review the proposed calendar blocks. Existing appointments are not changed.</p>{scheduleNotice&&<p role="status">{scheduleNotice}</p>}{scheduleBusy&&<p role="status">Preparing your schedule…</p>}{scheduleDraft&&<><p>{scheduleDraft.proposed.length} proposed blocks · {scheduleDraft.existing.length} existing appointments · {scheduleDraft.skipped.length} conflicts skipped</p>{!scheduleDraft.workout_plan_recorded&&<button type="button" onClick={()=>goAction("/customer/health")}>Plan workout in Health</button>}{scheduleDraft.proposed.map(e=><label className="sw-ai-action-row" key={e.key}><input type="checkbox" checked={scheduleKeys.includes(e.key)} onChange={v=>setScheduleKeys(old=>v.target.checked?[...old,e.key]:old.filter(k=>k!==e.key))}/><span><strong>{e.title}</strong><br/>{new Date(e.start_at).toLocaleString()} – {new Date(e.end_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</span></label>)}<button type="button" disabled={scheduleBusy||!scheduleKeys.length} onClick={applySchedule}>Save {scheduleKeys.length} selected blocks</button><details><summary>Existing appointments and conflicts</summary>{scheduleDraft.existing.map(e=><p key={e.id}>{e.title} · {new Date(e.start_at).toLocaleString()}</p>)}{scheduleDraft.skipped.map((e,i)=><p key={i}>{e.date} · {e.title} — {e.reason}</p>)}</details><details><summary>Open tasks to review</summary>{scheduleDraft.tasks.map(t=><p key={t.id}>{t.title}{t.note?" — "+t.note:""}</p>)}</details></>}<button type="button" onClick={()=>goAction("/calendar")}>Open calendar</button></section>}
          {reviewOpen&&<section className="sw-ai-brief-evidence"><h3>Morning review &amp; progress</h3>
          {reviewBusy?<p>Reconciling your task list…</p>:reviewError?<p role="alert">{reviewError} <button type="button" onClick={()=>runDailyReview()}>Retry</button></p>:dailyReview?<><p>{dailyReview.created} new tasks added in this review.</p><h3>Completed since previous saved briefing</h3>{dailyReview.tasks.filter(t=>t.recently_completed).length?dailyReview.tasks.filter(t=>t.recently_completed).map(t=><p key={t.id}>✓ {t.title}</p>):<p>No recorded completions in this period.</p>}<h3>Still to do — have you completed any of these?</h3>{dailyReview.tasks.filter(t=>t.status==="OPEN").map(t=><div className="sw-ai-action-row" key={t.id}><span>{t.title}{t.due_date?" · "+t.due_date:""}</span><button type="button" disabled={reviewBusy} onClick={()=>runDailyReview([t.id])}>Done</button>{safeRoute(t.url)&&<button type="button" onClick={()=>goAction(t.url,t)}>Start</button>}{taskNotes(t)}</div>)}<button type="button" onClick={()=>runDailyReview()}>Refresh progress</button></>:<button type="button" onClick={()=>runDailyReview()}>Start daily review</button>}
          </section>}
          {noteNotice&&<p role="status">{noteNotice}</p>}{todoNotice&&<p role="status">{todoNotice}</p>}
          {todoOpen&&<div className="sw-ai-brief-story"><h3>My tasks</h3>{todoBusy?<p>Updating tasks…</p>:!todoReady?<button type="button" onClick={loadTodos}>Retry task list</button>:todoRows.filter(t=>!t.metadata?.project_id&&["OPEN","DONE"].includes(t.metadata?.task_status||"OPEN")).map(t=><div key={t.id} className="sw-ai-action-row"><span>{t.title}</span><button type="button" disabled={todoBusy} onClick={()=>finishTodo(t,t.metadata?.task_status==="DONE"?"OPEN":"DONE")}>{t.metadata?.task_status==="DONE"?"Reopen":"Complete"}</button>{safeRoute(t.metadata?.action_url)&&<button type="button" onClick={()=>goAction(t.metadata.action_url,t)}>Go to</button>}{taskNotes(t)}</div>)}<form onSubmit={e=>{e.preventDefault();saveAction({key:"manual:"+todoDraft.trim(),title:todoDraft.trim()});}}><input aria-label="New task" maxLength={180} value={todoDraft} onChange={e=>setTodoDraft(e.target.value)} placeholder="Add a task"/><button disabled={todoBusy||!todoDraft.trim()} type="submit">Add</button></form></div>}
          {archiveNotice&&<p role="status">{archiveNotice}</p>}
          {showArchive&&<div className="sw-ai-brief-story">{archiveBusy?<p>Loading archive…</p>:archiveRows.length?archiveRows.map(row=><details key={row.id}><summary>{new Date(row.saved_at).toLocaleString()}</summary>{String(row.text||"").split("\n\n").map((part,i)=><p key={i}>{part}</p>)}</details>):<p>No saved briefings.</p>}</div>}
          {voiceNotice&&<p role="status">{voiceNotice}</p>}
          {briefError?<p role="alert">{briefError}</p>:!brief?<p><LoaderCircle size={15} className="animate-spin"/> Loading executive briefing…</p>:<>
          <div className="sw-ai-brief-context"><strong>{brief.date} · {brief.executive_context?.local_time?new Date(brief.executive_context.local_time).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"Time unavailable"}</strong><p>{weather.available?[forecast.temperature!=null?forecast.temperature+"°"+(forecast.temperature_unit||"F"):"",forecast.short_forecast].filter(Boolean).join(" · "):"Local weather not connected"}</p>{weather.available&&<><p>High {tempLabel(dailyWeather.high)} · Low {tempLabel(dailyWeather.low)} · Rain {rainLabel}</p>{weatherAdvice()&&<p>{weatherAdvice()}</p>}{severeAlerts.length>0&&<div role="alert"><strong>Be weather aware</strong>{severeAlerts.map((a,i)=><p key={i}>{a.event||a.headline||a.title}</p>)}<button type="button" onClick={()=>goAction("/customer/weather")}>View weather alerts</button></div>}</>}{!weather.available&&<button type="button" disabled={weatherLoading} onClick={loadWeather}>{weatherLoading?"Getting weather…":"Use my location for weather"}</button>}{weatherError&&<p role="status">{weatherError}</p>}</div>

          {showPlan&&<div className="sw-ai-brief-story"><div className="sw-ai-conversation-toolbar">{[["today","Today"],["week","Week"],["month","Month"]].map(([key,label])=><button key={key} type="button" aria-pressed={outlookRange===key} onClick={()=>setOutlookRange(key)}>{label}</button>)}</div><h3>Recorded schedule</h3>{(brief.schedule_outlook||[]).filter(e=>{const now=new Date(brief.generated_at),start=new Date(e.start_at);if(outlookRange==="today")return start.toDateString()===now.toDateString();const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()+(outlookRange==="week"?7:30));return start>=now&&start<=cutoff;}).map(e=><p key={e.id}><strong>{e.title}</strong><br/>{new Date(e.start_at).toLocaleString()} · {e.status==="ENDED"?"Window ended":e.status==="IN_PROGRESS"?"In progress":e.minutes_until>=0&&e.minutes_until<=60?"Starts in "+e.minutes_until+" minutes":"Upcoming"}</p>)}<button type="button" onClick={()=>goAction("/calendar")}>Open calendar</button><h3>Active projects</h3>{(brief.project_progress||[]).filter(p=>p.status==="ACTIVE").map(p=><div key={p.id}><strong>{p.title}</strong><p>{p.done} of {p.total} recorded tasks completed</p>{p.next_tasks.map(t=><p key={t.id}>{t.title}</p>)}</div>)}<button type="button" onClick={()=>goAction("/customer/projects")}>Open projects & complete tasks</button></div>}
          {readBrief&&<><article className="sw-ai-brief-story">{narrative.map((paragraph,n)=><p key={n}>{paragraph}</p>)}</article><section className="sw-ai-brief-story"><h3>Recommended actions</h3>{suggestedActions.map(a=><div className="sw-ai-action-row" key={a.key}><span>{a.title}</span><button type="button" onClick={()=>goAction(a.url)}>Go to</button><button type="button" disabled={todoBusy} onClick={()=>saveAction(a)}>Add to list</button></div>)}</section>
          <details className="sw-ai-brief-evidence"><summary>Detailed records & employee reports</summary>{sections.map(s=><details key={s.key}><summary>{s.title} — {s.headline}</summary>{safeRoute(sectionLinks[s.key])&&<button type="button" onClick={()=>goAction(sectionLinks[s.key])}>Open workspace</button>}{(s.items||[]).map((i,n)=><p key={n}>{i.title} · {i.next_action} {safeRoute(i.detail_url)&&<button type="button" onClick={()=>goAction(i.detail_url)}>Go to record</button>}</p>)}</details>)}</details></>}
          </>}</div></div>:<><div className="sw-ai-conversation-feed" role="log" aria-live="polite" aria-relevant="additions text">
          {!messages.length && <div className="sw-ai-conversation-intro">
            <img src={active.photo} onError={e=>{if(active.fallbackPhoto&&!e.currentTarget.src.endsWith(active.fallbackPhoto))e.currentTarget.src=active.fallbackPhoto;}} alt="" aria-hidden="true"/>
            <strong>Talk with {active.name}</strong>{active.id==="executive-female"&&<button type="button" className="sw-ai-review-nav" onClick={buildSchedule} disabled={scheduleBusy}>Build my schedule</button>}
            <p>{active.id==="executive-female"?"What would you like to accomplish today?":"Ask about "+active.role.toLowerCase()+" priorities or assign work."}</p>
            <small>{active.id==="executive-female"?"Calendar, task and delegation commands use connected tools. Other requests may be advisory.":"Advisory conversation · assignments require review."}</small>
          </div>}
          {messages.map((message,index)=>{const speaker=roster.find(p=>p.id===message.speakerId)||active;return <div key={index} className={`sw-ai-conversation-message sw-ai-conversation-message--${message.by}`}>
            {message.by==="assistant"&&<img src={speaker.photo} onError={e=>{if(speaker.fallbackPhoto&&!e.currentTarget.src.endsWith(speaker.fallbackPhoto))e.currentTarget.src=speaker.fallbackPhoto;}} alt="" aria-hidden="true"/>}
            <div><strong>{message.by==="assistant"?speaker.name:"You"}</strong><p>{message.text}</p>{message.accountingEvidence?.baseline?.status==="PROVISIONAL"&&<details open><summary>Owner reconciliation — provisional</summary><p>Tenant obligations: ${message.accountingEvidence.baseline.tenant_due}</p><p>Provisional credits: ${message.accountingEvidence.baseline.provisional_credits}</p><p>Estimated rent balance: ${message.accountingEvidence.baseline.provisional_balance}</p><p>{message.accountingEvidence.baseline.note}</p></details>}{message.accountingEvidence&&<details><summary>Monthly accounting breakdown</summary><div style={{overflowX:"auto",maxWidth:"100%"}}><table style={{width:"100%",fontSize:"0.85em"}}><thead><tr>{["Month","Net rent charges","Tenant rent*","MHA rent","Tenant payments*","MHA payments","Net late fees","Other"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{message.accountingEvidence.months.map(m=><tr key={m.month}>{[m.month,m.rent_charges,m.tenant_rent_net,m.housing_rent_net,m.non_hap_rent_payments,m.hap_rent_payments,m.late_fee_charges,m.other_entries_unsigned_total].map((v,j)=><td key={j}>{j?(v==null?"—":Number(v).toLocaleString("en-US",{style:"currency",currency:"USD"})):v}</td>)}</tr>)}</tbody></table></div><p>{message.accountingEvidence.note}</p></details>}{message.accountingEvidence?.discrepancies?.length>0&&<details open><summary>Discrepancies requiring review</summary>{message.accountingEvidence.discrepancies.map(v=><p key={v.month}>{v.month}: {Number(v.tenant_charge_difference)!==0?"Charge difference "+Number(v.tenant_charge_difference).toLocaleString("en-US",{style:"currency",currency:"USD"})+". ":""}{Number(v.tenant_payment_difference)!==0?"Payment difference "+Number(v.tenant_payment_difference).toLocaleString("en-US",{style:"currency",currency:"USD"})+".":""}</p>)}<p>Differences are against the provisional owner spreadsheet, not approved adjustments.</p></details>}{message.accountingEvidence?.entries?.length>0&&<details><summary>Inspect original ledger entries ({message.accountingEvidence.entries.length})</summary><div style={{overflowX:"auto",maxWidth:"100%"}}><table style={{width:"100%",fontSize:"0.85em"}}><thead><tr>{["Date","Type","Category","Method","Amount","Reference","Memo"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{message.accountingEvidence.entries.map(v=><tr key={v.id}><td>{v.date}</td><td>{v.type}</td><td>{v.category}</td><td>{v.method||"Unspecified"}</td><td>{Number(v.amount).toLocaleString("en-US",{style:"currency",currency:"USD"})}</td><td>{v.reference}</td><td>{v.memo}</td></tr>)}</tbody></table></div></details>}{message.accountingEvidence?.november_candidates?.length>0&&<details><summary>{message.accountingEvidence.november_difference!=null&&Number(message.accountingEvidence.november_difference)===0?"November payments — matched total":"November payment records"}</summary>{message.accountingEvidence.november_candidates.map(v=><p key={v.id}>{v.date} · {Number(v.amount).toLocaleString("en-US",{style:"currency",currency:"USD"})} · {v.category} · {v.method||"Unspecified"} · {v.memo||v.reference||"No description"}</p>)}<p>{message.accountingEvidence.november_difference!=null&&Number(message.accountingEvidence.november_difference)===0?"The recorded total matches the owner confirmation. No duplicate payment is needed.":"Review payment allocation before changing an entry."}</p></details>}{message.emailDraft&&<details open><summary>Email draft — review before sending</summary><p><strong>To:</strong> {message.emailDraft.to||"Enter recipient in Outlook"}</p><p><strong>Subject:</strong> {message.emailDraft.subject||"Enter subject in Outlook"}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{message.emailDraft.body}</p><button type="button" className="sw-ai-review-nav" onClick={async()=>{try{await navigator.clipboard.writeText(message.emailDraft.body);setChatError("");setVoiceNotice("Draft body copied.");}catch{setChatError("Unable to copy automatically. Select the draft text to copy.");}}}>Copy draft</button><a className="sw-ai-review-nav" href={"mailto:"+message.emailDraft.to.split(";").filter(Boolean).map(v=>encodeURIComponent(v)).join(",")+"?subject="+encodeURIComponent(message.emailDraft.subject)+(message.emailDraft.body.length<=1500?"&body="+encodeURIComponent(message.emailDraft.body.replace(/\r?\n/g,"\r\n")):"")}>Open email app</a><a className="sw-ai-review-nav" href={"https://outlook.live.com/mail/0/deeplink/compose?"+Object.entries(message.emailDraft.body.length<=1500?{to:message.emailDraft.to,subject:message.emailDraft.subject,body:message.emailDraft.body}:{to:message.emailDraft.to,subject:message.emailDraft.subject}).map(([key,value])=>encodeURIComponent(key)+"="+encodeURIComponent(value)).join("&")} target="_blank" rel="noopener noreferrer">Open Outlook Web</a>{message.emailDraft.body.length>1500&&<p>Copy the draft body into Outlook before sending.</p>}<p>Review recipient, subject and content, then send from Outlook yourself. Draft is available in this conversation session only.</p></details>}{message.emailEvidence&&<details open className="sw-ai-email-evidence"><summary>{message.emailEvidence.subject}</summary><p>{message.emailEvidence.sender} · {message.emailEvidence.received_at?new Date(message.emailEvidence.received_at).toLocaleDateString():"Date unavailable"}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{message.emailEvidence.body}</p>{message.emailEvidence.truncated&&<p>Excerpt only. Open Outlook for the complete email.</p>}{message.emailEvidence.url&&<a href={message.emailEvidence.url} target="_blank" rel="noopener noreferrer">Open original in Outlook</a>}</details>}{message.consentUrl&&<a className="sw-ai-review-nav" href={message.consentUrl} target="_blank" rel="noopener noreferrer">Authorize Outlook archive access</a>}{message.paymentHandoff&&message.link&&<button type="button" className="sw-ai-review-nav" onClick={()=>goAction(message.link)}>Open payment form for review</button>}{message.execution&&message.link&&<button type="button" className="sw-ai-review-nav" onClick={()=>goAction(message.link)}>{message.accountingEvidence?"Open property accounting records":"Open saved records"}</button>}{active.id==="executive-female"&&message.by==="assistant"&&<button type="button" className="sw-ai-review-nav" onClick={()=>speakText(message.voiceSummary||message.text,message.voiceKey||"chat:old:"+index,speaker.id)}>{spokenKey===(message.voiceKey||"chat:old:"+index)?voiceLoading?"Preparing audio… (stop)":speaking?"Stop audio":audioReady?"Play audio":"Listen":"Listen"}</button>}</div>
          </div>})}
          {chatBusy&&<div className="sw-ai-conversation-message sw-ai-conversation-message--assistant"><img src={active.photo} onError={e=>{if(active.fallbackPhoto&&!e.currentTarget.src.endsWith(active.fallbackPhoto))e.currentTarget.src=active.fallbackPhoto;}} alt="" aria-hidden="true"/><div><strong>{active.name}</strong><p>Thinking…</p></div></div>}
          <div ref={chatEndRef}/>
        </div>
        {chatError&&<p role="alert" className="sw-ai-conversation-error">{chatError}</p>}
        {active.id==="executive-female"&&(memoryNotice||voiceNotice)&&<div className="sw-ai-compact-status" role="status">{voiceNotice||memoryNotice}</div>}
        <form className="sw-ai-conversation-compose" onSubmit={sendMessage}>
          <label htmlFor="sw-ai-chat-message" className="sr-only">Message {active.name}</label>
          <textarea id="sw-ai-chat-message" ref={chatFieldRef} rows={2} maxLength={4000} value={chatDraft} onChange={event=>setChatDraft(event.target.value)}
            onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();sendMessage(event)}}}
            placeholder={`Ask ${active.name} a question…`} disabled={chatBusy}/>
          <button type="submit" aria-label={`Send message to ${active.name}`} disabled={!chatDraft.trim()||chatBusy}><Send size={19}/></button>
        </form>
        </>}
        <div className="sw-ai-conversation-footnote">{active.id==="executive-female"?"Private pilot · verified actions and review-only advice":"Advisor chat · pilot access only"}</div>
      </>}
      </section>
    </div>,document.body
  ) : null;
  return <>{placement==="launcher"?null:moveable ? <><div className="sw-desktop-bubble-placeholder" aria-hidden="true" />{createPortal(dock, document.body)}</> : dock}{conversation}</>;
}
