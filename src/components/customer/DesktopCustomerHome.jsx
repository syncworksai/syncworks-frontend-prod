import React,{useEffect,useState,useRef} from "react";
import {Bell,BriefcaseBusiness,Building2,CalendarDays,ChevronRight,ClipboardCheck,CloudSun,ContactRound,Dumbbell,Home,Inbox,LayoutGrid,ListChecks,MessageCircle,Mic,MoreHorizontal,NotebookText,RefreshCw,Send,Sparkles,Target,Trophy,TrendingUp,UserRound,Users,Wallet,Wrench} from "lucide-react";
import {useAuth} from "../../auth/AuthContext";
import {getToken} from "../../api/client";
import {quickUpdateLabel,homeTodayTaskCount} from "./customerMobileLayout.mjs";
import {homeWeatherGlance} from "./homeWeatherGlance.mjs";
import {HOME_CARD_CHOICES,readHomeCards} from "./homeCardPreferences.mjs";
import useSydneyLauncherAccess from "./useSydneyLauncherAccess";
import SydneyQuickChat from "./SydneyQuickChat";
import WorkspaceDrawer from "../shell/WorkspaceDrawer";
import useDesktopWorkspaceSummary from "./useDesktopWorkspaceSummary";
import {desktopTodayRows,desktopWeekRows,desktopExtraPinnedIds,desktopHomeVisibility} from "./desktopHomeReferenceModel.mjs";
import "./DesktopCustomerHome.css";
import HomeProfilePhoto from "./HomeProfilePhoto";

const cardIcons={fitness:Dumbbell,finance:Wallet,sports:Trophy,projects:BriefcaseBusiness,weather:CloudSun,contacts:ContactRound,inbox:Inbox};
const countText=value=>value==null?"—":String(value);
const moneyText=value=>value==null?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(value);
const calendarTime=event=>event.all_day?"All day":new Date(event.start_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
const dateShort=value=>new Date(value).toLocaleDateString([],{month:"short",day:"numeric"});
function ToolButton({label,icon:Icon,action,active=false,detail}){return <button type="button" className="sw-desktop-home-tool" onClick={action} aria-current={active?"page":undefined}><Icon size={19} aria-hidden="true"/><span>{label}{detail&&<small>{detail}</small>}</span><ChevronRight size={15} aria-hidden="true"/></button>}
function Metric({label,value,icon:Icon,action}){return <button type="button" onClick={action} className="sw-desktop-home-metric"><Icon size={18} aria-hidden="true"/><small>{label}</small><strong>{value}</strong></button>}
export default function DesktopCustomerHome({name,theme,brief,snapshotStatus,calendarEvents,taskRows,openTickets,notifications,weather,weatherState,dayTradingEnabled,onNavigate,onOpenWorkspace,onRefresh}){
 const {user,isAuthed,setMode,setActiveBusinessId,canAccessGrowthOs,hasEntitlement}=useAuth();
 const owner=String(user?.id||""),session=getToken();
 const {visible:sydneyVisible,verify:verifySydney}=useSydneyLauncherAccess();
 const [now,setNow]=useState(()=>new Date()),[refresh,setRefresh]=useState(0);
 const workspace=useDesktopWorkspaceSummary(refresh);
 const [cards,setCards]=useState(()=>readHomeCards(owner,window.localStorage));
 useEffect(()=>{const update=()=>setCards(readHomeCards(owner,window.localStorage));update();const changed=e=>{if(String(e.detail?.owner)===owner)update()};window.addEventListener("sw:home-cards-change",changed);window.addEventListener("storage",update);return()=>{window.removeEventListener("sw:home-cards-change",changed);window.removeEventListener("storage",update)};},[owner]);

 const [chat,setChat]=useState(null),[message,setMessage]=useState(""),[detail,setDetail]=useState("");
 const detailOpener=useRef(null);
 const openDetail=(value,event)=>{detailOpener.current=event?.currentTarget||document.activeElement;setDetail(value)};
 const dismissDetail=()=>{setDetail("");window.setTimeout(()=>{if(detailOpener.current?.isConnected)detailOpener.current.focus()},0)};
 const currentChat=chat?.owner===owner&&chat?.session===session?chat:null;
 const portrait=sydneyVisible?"/brands/sydney-desktop-portrait.webp":null;
 const [portraitFailed,setPortraitFailed]=useState(false);
 useEffect(()=>{setChat(null);setMessage("");setPortraitFailed(false);setDetail("")},[owner,session,portrait]);
 useEffect(()=>{const tick=()=>setNow(new Date());const interval=window.setInterval(tick,30000);window.addEventListener("focus",tick);return()=>{window.clearInterval(interval);window.removeEventListener("focus",tick)};},[]);
 let localTasks=[];try{if(owner){const raw=JSON.parse(localStorage.getItem("syncworks.personal.tasks.v2."+encodeURIComponent(owner))||"[]");if(Array.isArray(raw))localTasks=raw;}}catch{}
 const today=desktopTodayRows(calendarEvents,now,snapshotStatus.calendar);
 const week=desktopWeekRows(calendarEvents,taskRows,now,snapshotStatus);
 const forecast=homeWeatherGlance(weatherState,weather,now.getTime());
 const greeting=now.getHours()<12?"Good morning":now.getHours()<17?"Good afternoon":"Good evening";
 const visibility=desktopHomeVisibility(workspace,{finance:isAuthed&&hasEntitlement?.("finance")===true,fitness:isAuthed&&hasEntitlement?.("fitness")===true,growth:isAuthed&&canAccessGrowthOs===true,trading:isAuthed&&dayTradingEnabled===true});
 const business=visibility.business?workspace.businesses.find(row=>row.id===workspace.businessId):null;
 const kpi=workspace.businessKpis,pm=visibility.property?workspace.pm:null,pmMetrics=workspace.pmMetrics;
 const open=(path)=>()=>onNavigate(path);
 const apps=()=>onOpenWorkspace("apps");
 const openBusiness=(id=business?.id,path="/sbo")=>{
  if(session!==getToken()||!owner)return;
  if(workspace.businessStatus==="none"){onNavigate("/onboarding/business");return;}
  if(!workspace.businesses.some(row=>row.id===id)){onOpenWorkspace("business");return;}
  setActiveBusinessId?.(id);setMode?.("SBO");onNavigate(path);
 };
 const openProperty=(path="/pm")=>{
  if(session!==getToken()||!owner)return;
  if(workspace.pmStatus==="none"){onNavigate("/onboarding/property-management");return;}
  if(pm?.id&&workspace.pmStatus==="ready"){setMode?.("PM");onNavigate(path);return;}
  onNavigate("/pm");
 };
 const fullSydney=(draft="")=>{if(!sydneyVisible||!session||session!==getToken())return;onNavigate("/sync?return=%2Fcustomer",{state:draft?{victoriaPrompt:draft}:undefined})};
 const openChat=(draft="")=>{if(!sydneyVisible||!session||session!==getToken()||!owner)return;setChat(current=>current?.owner===owner&&current?.session===session?{...current,open:true,draft:current.draft||draft}:{owner,session,open:true,draft,receipt:null});};
 const closeChat=()=>setChat(current=>current?{...current,open:false}:null);
 const submitSydney=e=>{e.preventDefault();if(message.trim()&&sydneyVisible){openChat(message.trim());setMessage("")}};
 const updateTiles=[
  ["Tasks",homeTodayTaskCount(taskRows,localTasks,now,snapshotStatus.tasks||snapshotStatus.calendar),ListChecks,open("/customer/tasks")],
  ["Calendar",["ready","stale"].includes(snapshotStatus.calendar)?today.length+" today"+(snapshotStatus.calendar==="stale"?" · last check":""):"Open to check",CalendarDays,open("/calendar")],
  ["Inbox","Messages & email",Inbox,open("/customer/inbox")],
  ["Requests",quickUpdateLabel(snapshotStatus.tickets,openTickets,"active request","active requests"),ClipboardCheck,open("/customer/tickets")]
 ];
 const sidebar=[
  ["Personal",UserRound,()=>onOpenWorkspace("personal")],
  ...(visibility.business?[["Business",BriefcaseBusiness,()=>openBusiness()]]:[]),
  ...(visibility.property?[["Property Management",Building2,()=>openProperty()]]:[]),
  ...(visibility.finance?[["Finance",Wallet,open("/customer/finance")]]:[]),
  ...(visibility.trading?[["Trading",TrendingUp,open("/customer/day-trading-futures")]]:[]),
  ...(visibility.fitness?[["SYNCFIT / Health",Dumbbell,open("/customer/health")]]:[]),
  ["Projects",ClipboardCheck,open("/customer/projects?scope=personal")],["Contacts / Rolodex",ContactRound,open("/customer/rolodex")],
  ["Social",Users,open("/connect")],["Inbox",Inbox,open("/customer/inbox")],["Calendar",CalendarDays,open("/calendar")],["Tasks",ListChecks,open("/customer/tasks")]
 ];
 const baseQuick=[
  ...(visibility.business?[["Business OS",BriefcaseBusiness,()=>openBusiness()]]:[]),
  ...(visibility.property?[["Property Management",Building2,()=>openProperty()]]:[]),
  ...(visibility.fitness?[["SYNCFIT",Dumbbell,open("/customer/health")]]:[]),
  ...(visibility.finance?[["Finance",Wallet,open("/customer/finance")]]:[]),
  ...(visibility.growth&&business?[["Growth OS",TrendingUp,()=>openBusiness(business.id,"/sbo/growth")]]:[]),
  ["Projects",ClipboardCheck,open("/customer/projects?scope=personal")],["Contacts",ContactRound,open("/customer/rolodex")],["Social",Users,open("/connect")],["All Apps",LayoutGrid,apps]
 ];
 // Explicit personal pins remain preferences, never proof of access. Core
 // inbox/contact shortcuts already exist; unknown paid or optional apps
 // remain discoverable in All Apps without being presented as activated.
 const pinnedQuick=desktopExtraPinnedIds(cards).filter(id=>id==="weather").map(id=>{const item=HOME_CARD_CHOICES.find(row=>row.id===id);return item?[item.label,cardIcons[id]||LayoutGrid,open(item.route),"Pinned"]:null}).filter(Boolean);
 const quick=[...baseQuick.slice(0,-1),...pinnedQuick,baseQuick.at(-1)];
 const quickPreview=quick.length>9?[...quick.slice(0,8),["All Apps",LayoutGrid,event=>openDetail("quick",event)]]:quick;
 const refreshHome=()=>{onRefresh();setRefresh(value=>value+1)};
 return <main className="sw-desktop-home" data-desktop-home-theme={theme==="light"?"light":"glass"} aria-label="Personal desktop home">
  <div className="sw-desktop-home-inner">
   <aside className="sw-desktop-home-sidebar" aria-label="Workspace navigation">
    <nav><ToolButton label="Home" icon={Home} active action={open("/customer")}/><ToolButton label="Sydney" icon={Sparkles} action={sydneyVisible?()=>openChat():open("/customer/plans")}/><ToolButton label="Concierge" icon={Sparkles} action={open("/customer?concierge=1")}/><ToolButton label="Apps" icon={LayoutGrid} action={apps}/></nav>
    <nav aria-label="My workspaces"><p>My workspaces</p>{sidebar.slice(0,8).map(([label,icon,action])=><ToolButton key={label} label={label} icon={icon} action={action}/>)}{sidebar.length>8&&<ToolButton label="More tools" icon={MoreHorizontal} action={event=>openDetail("tools",event)}/>}</nav>
    <div className="sw-desktop-home-sidebar-brand"><img src="/brands/syncworks-metallic-s-desktop.webp" alt=""/><span>SyncWorks</span></div>
   </aside>
   <div className="sw-desktop-home-main">
    <header className="sw-desktop-home-hero sw-desktop-home-panel">
     <div className="sw-desktop-home-hero-text"><time dateTime={now.toISOString()}>{now.toLocaleDateString([],{weekday:"short",month:"short",day:"numeric",year:"numeric"})} · {now.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</time><h1>{greeting}, <span className="sw-home-name-row"><span title={name}>{name}</span><HomeProfilePhoto name={name} owner={owner} onOpen={open("/profile")}/></span></h1><p>Let's keep things moving.</p></div>
     <button type="button" className="sw-desktop-home-weather" onClick={open(weatherState==="location_required"?"/profile?panel=location&return=%2Fcustomer":"/customer/weather")} aria-label={forecast.label} title={forecast.label}>
      <CloudSun size={28} aria-hidden="true"/><span className="sw-desktop-home-weather-temp"><strong>{forecast.temperature||"Weather"}</strong><small>{[forecast.source||forecast.condition,forecast.temperature&&forecast.source?forecast.condition:null,forecast.period,forecast.precip].filter(Boolean).join(" · ")}</small></span>{forecast.moisture?.humidity&&<span className="sw-desktop-home-moisture"><small>Humidity</small><strong>{forecast.moisture.humidity}</strong></span>}{forecast.moisture?.dewPoint&&<span className="sw-desktop-home-moisture"><small>Dew point</small><strong>{forecast.moisture.dewPoint}</strong></span>}
     </button>
    </header>
    <section className="sw-desktop-home-panel sw-desktop-home-concierge"><Sparkles size={36} aria-hidden="true"/><div><h2>Need Someone?</h2><p>Find, hire or request a service.</p></div><button type="button" className="sw-desktop-home-primary" onClick={open("/customer?concierge=1")}>Start a Request <ChevronRight size={18}/></button></section>
    <section className="sw-desktop-home-grid" aria-label="Quick updates">{updateTiles.map(([label,detail,Icon,action])=><button key={label} type="button" className="sw-desktop-home-panel sw-desktop-home-tile" onClick={action}><Icon size={25} aria-hidden="true"/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={16} aria-hidden="true"/></button>)}</section>
    {(visibility.business||visibility.property)&&<div className="sw-desktop-home-workspaces" data-workspace-count={Number(visibility.business)+Number(visibility.property)}>
     {visibility.business&&<section className="sw-desktop-home-panel sw-desktop-home-workspace"><header><BriefcaseBusiness size={26}/><div><h2>My Businesses</h2><small>Manage operations, leads and clients.</small></div><button type="button" onClick={()=>openBusiness()}>View Business OS <ChevronRight size={15}/></button></header>
      {business?<><div className="sw-desktop-home-company"><BriefcaseBusiness size={22}/><span><strong>{business.name}</strong><small>Verified business workspace</small></span>{workspace.businesses.length>1&&<select aria-label="Open another verified business" value={business.id} onChange={event=>openBusiness(event.target.value)}>{workspace.businesses.map(row=><option value={row.id} key={row.id}>{row.name}</option>)}</select>}</div><div className="sw-desktop-home-metric-grid"><Metric label="Open jobs" value={countText(kpi?.open)} icon={ClipboardCheck} action={()=>openBusiness(business.id)}/><Metric label="Completed · 30d" value={countText(kpi?.completed)} icon={ListChecks} action={()=>openBusiness(business.id)}/><Metric label="Paid invoices · 30d" value={countText(kpi?.paidInvoices)} icon={NotebookText} action={()=>openBusiness(business.id,"/sbo/invoices")}/><Metric label="Collected · 30d" value={moneyText(kpi?.collectedCents==null?null:kpi.collectedCents/100)} icon={Wallet} action={()=>openBusiness(business.id,"/sbo/finance")}/></div>{!kpi&&<small className="sw-desktop-home-scope-note">Metrics not verified. Open Business OS for details.</small>}</>:<div className="sw-desktop-home-company-list">{workspace.businesses.slice(0,4).map(row=><button type="button" key={row.id} onClick={()=>openBusiness(row.id)}>{row.name}<ChevronRight size={15}/></button>)}</div>}
     </section>}
     {visibility.property&&<section className="sw-desktop-home-panel sw-desktop-home-workspace"><header><Building2 size={26}/><div><h2>Property Management</h2><small>Units, tenants, rent and maintenance.</small></div><button type="button" onClick={()=>openProperty()}>Open PM <ChevronRight size={15}/></button></header>
      {pm?<><div className="sw-desktop-home-company"><Building2 size={22}/><span><strong>{pm.name}</strong><small>{pmMetrics?.propertyName||"Verified property workspace"}</small></span></div><div className="sw-desktop-home-metric-grid"><Metric label="Collected · month" value={moneyText(pmMetrics?.collected)} icon={Wallet} action={()=>openProperty("/pm/payments")}/><Metric label="Units" value={countText(pmMetrics?.units)} icon={Building2} action={()=>openProperty("/pm/properties")}/><Metric label="Work orders" value={countText(pmMetrics?.openWorkOrders)} icon={Wrench} action={()=>openProperty("/pm/work-orders")}/><Metric label="Occupied units" value={countText(pmMetrics?.occupied)} icon={Users} action={()=>openProperty("/pm/tenants")}/></div>{!pmMetrics&&<small className="sw-desktop-home-scope-note">Portfolio metrics not verified. Open PM for details.</small>}</>:null}
     </section>}
    </div>}
    <section className="sw-desktop-home-panel sw-desktop-home-quick"><header><LayoutGrid size={24}/><div><h2>Quick Access</h2><small>{visibility.unknown?(visibility.pending?"Checking your connected workspaces…":"Some workspace checks could not finish. Refresh in Daily Brief."):"Your personal tools and verified workspaces."}</small></div><button type="button" onClick={apps}>All Apps <ChevronRight size={15}/></button></header><div className="sw-desktop-home-quick-grid" style={{"--desktop-quick-count":quickPreview.length,"--desktop-quick-narrow-count":Math.min(5,quickPreview.length),"--desktop-quick-compact-count":Math.min(4,quickPreview.length)}}>{quickPreview.map(([label,Icon,action,detail])=><button type="button" key={label+(detail||"")} onClick={action} title={detail?label+" · "+detail:label}><Icon size={23} aria-hidden="true"/><span>{label}</span>{detail&&<small>{detail}</small>}</button>)}</div></section>
   </div>
   <aside className="sw-desktop-home-side" aria-label="Sydney, schedule and reminders">
    <section className="sw-desktop-home-panel sw-desktop-home-sydney">
     <div className="sw-desktop-home-sydney-profile">{portrait&&!portraitFailed?<img src={portrait} alt="Sydney virtual assistant" onError={()=>setPortraitFailed(true)}/>:<span className="sw-desktop-home-sydney-placeholder"><Sparkles size={35}/></span>}<div><h2><Sparkles size={19}/> Sydney</h2><p>Your AI Executive Assistant</p><small className="sw-desktop-home-status" role="status">{sydneyVisible?"Access verified · Open conversation to check readiness":"Access not yet verified"}</small></div></div>
     {sydneyVisible?<><div className="sw-desktop-home-sydney-actions"><button type="button" onClick={()=>fullSydney()} title="Open Sydney to check voice controls"><Mic size={21}/>Talk</button><button type="button" onClick={()=>openChat()}><MessageCircle size={21}/>Chat</button><button type="button" onClick={()=>fullSydney("Help me prepare a task.")} title="Prepare a task draft for review"><ClipboardCheck size={21}/>Assign</button><button type="button" onClick={()=>String(user?.email||"").toLowerCase()==="jacoblord7@outlook.com"?window.dispatchEvent(new Event("syncworks:victoria-open")):fullSydney()}><MoreHorizontal size={21}/>More</button></div><form onSubmit={submitSydney}><label className="sr-only" htmlFor="desktop-sydney-draft">Draft a message to Sydney</label><input id="desktop-sydney-draft" value={message} onChange={event=>setMessage(event.target.value)} maxLength={6000} placeholder="Ask Sydney anything…"/><button type="submit" aria-label="Review draft with Sydney" disabled={!message.trim()}><Send size={18}/></button></form></>:<div className="sw-desktop-home-sydney-actions"><button type="button" onClick={verifySydney}><RefreshCw size={18}/>Check access</button><button type="button" onClick={open("/customer/plans")}><Sparkles size={18}/>View plans</button></div>}
    </section>
    <section className="sw-desktop-home-panel sw-desktop-home-calendar"><header><CalendarDays size={23}/><h2>Today at a Glance</h2><button type="button" onClick={open("/calendar")}>Open <ChevronRight size={15}/></button></header>{snapshotStatus.calendar==="stale"&&<small>Last checked calendar · refreshing when available</small>}{today.length?<ul>{today.slice(0,2).map((event,index)=><li key={event.id||event.start_at+"-"+index}><small>{calendarTime(event)}</small><span title={event.title||"Untitled event"}>{event.title||"Untitled event"}</span></li>)}</ul>:<p role="status">{snapshotStatus.calendar==="loading"?"Loading your calendar…":!["ready","stale"].includes(snapshotStatus.calendar)?"Calendar unavailable. Open calendar to check.":"No events scheduled today."}</p>}{today.length>2&&<button className="sw-desktop-home-more" type="button" onClick={event=>openDetail("today",event)}>View all {today.length} events <ChevronRight size={14}/></button>}</section>
    <section className="sw-desktop-home-panel sw-desktop-home-reminders"><header><NotebookText size={23}/><div><h2>This Week</h2><small>Upcoming dates from your verified records.</small></div><button type="button" onClick={event=>openDetail("week",event)} aria-label="View all upcoming deadlines">View all <ChevronRight size={15}/></button></header>{["stale"].some(state=>[snapshotStatus.calendar,snapshotStatus.tasks].includes(state))&&<small>Last checked schedule · refreshing when available</small>}{week.length?<ul>{week.slice(0,2).map(item=><li key={item.id} data-week-kind={item.kind}><button type="button" onClick={open(item.route)}>{item.kind==="task"?<ListChecks size={17}/>:<CalendarDays size={17}/>}<span title={item.title}>{item.title}</span><small>{item.kind==="task"?"Due ":""}{dateShort(item.date)}</small></button></li>)}</ul>:<p role="status">{["ready","stale"].includes(snapshotStatus.calendar)&&["ready","stale"].includes(snapshotStatus.tasks)?"No upcoming dated items in the next seven days.":["loading"].includes(snapshotStatus.calendar)||["loading"].includes(snapshotStatus.tasks)?"Checking upcoming dates from your records.":"Upcoming dates not fully verified."}</p>}</section>
    <section className="sw-desktop-home-panel sw-desktop-home-brief"><header><Bell size={20}/><h2>Daily Brief</h2><button type="button" onClick={refreshHome}><RefreshCw size={15}/> Refresh</button></header><p>{brief}</p>{notifications.length>0&&<ul>{notifications.slice(0,1).map(item=><li key={item.id}><button type="button" onClick={open(item.route)}>{item.label}<ChevronRight size={15}/></button></li>)}</ul>}<button type="button" className="sw-desktop-home-all-alerts" onClick={event=>openDetail("brief",event)}>Full brief & alerts <ChevronRight size={15}/></button></section>
   </aside>
  </div>
  {detail&&<WorkspaceDrawer label={{tools:"Workspace navigation",quick:"Quick access",today:"Today’s calendar",week:"This week",brief:"Daily brief and alerts"}[detail]||"Home details"} variant="side" onDismiss={dismissDetail}><section className="sw-desktop-home-detail"><header><h2>{{tools:"Workspace navigation",quick:"Quick access",today:"Today’s calendar",week:"This week",brief:"Daily brief and alerts"}[detail]}</h2><button type="button" onClick={dismissDetail} aria-label="Close Home details">Close</button></header><div className="sw-desktop-home-detail-body">
  {detail==="tools"&&sidebar.map(([label,Icon,action])=><ToolButton key={label} label={label} icon={Icon} action={()=>{setDetail("");action()}}/>)}
  {detail==="quick"&&quick.map(([label,Icon,action,description])=><ToolButton key={label+(description||"")} label={label} icon={Icon} detail={description} action={()=>{setDetail("");action()}}/>)}
  {detail==="today"&&<><ul>{today.map((event,i)=><li key={event.id||i}><small>{calendarTime(event)}</small><span>{event.title||"Untitled event"}</span></li>)}</ul><button type="button" onClick={()=>{setDetail("");onNavigate("/calendar")}}>Open calendar <ChevronRight size={15}/></button></>}
  {detail==="week"&&<>{week.length?<ul>{week.map(item=><li key={item.id}><button type="button" onClick={()=>{setDetail("");onNavigate(item.route)}}><span>{item.title}</span><small>{dateShort(item.date)}</small></button></li>)}</ul>:<p>{["ready","stale"].includes(snapshotStatus.calendar)&&["ready","stale"].includes(snapshotStatus.tasks)?"No upcoming dated items.":"Upcoming dates not fully verified."}</p>}<button type="button" onClick={()=>{setDetail("");onNavigate("/calendar")}}>Open calendar <ChevronRight size={15}/></button><button type="button" onClick={()=>{setDetail("");onNavigate("/customer/tasks")}}>Open tasks <ChevronRight size={15}/></button></>}
  {detail==="brief"&&<><p>{brief}</p>{notifications.map(item=><button type="button" key={item.id} onClick={()=>{setDetail("");onNavigate(item.route)}}>{item.label}<ChevronRight size={15}/></button>)}<small>Based on your records. No AI credits used.</small><button type="button" onClick={()=>{setDetail("");window.dispatchEvent(new Event("sync-assistant:open-alerts"))}}>All Sydney alerts<ChevronRight size={15}/></button></>}
  </div></section></WorkspaceDrawer>}
  {sydneyVisible&&currentChat?.open&&<SydneyQuickChat owner={owner} session={session} draft={currentChat.draft} setDraft={draft=>setChat(value=>value?{...value,draft}:null)} receipt={currentChat.receipt} setReceipt={receipt=>setChat(value=>value?{...value,receipt}:null)} onDismiss={closeChat} onExpand={fullSydney} portrait={portrait}/>}
 </main>
}
