import {buildTaskViews,localTaskDay} from "../../pages/taskViews.mjs";
// Preserve established customer layout boundary; desktop remains the existing cockpit.
export function isCustomerPhoneViewport(width,height,phoneUa=false,coarse=false){
  return width<768 || ((phoneUa||coarse)&&width<900&&height>=width);
}
export const APPROVED_PERSONAL_DOCK=["home","brief","concierge","tasks","apps"];
export function homeGreeting(now){const hour=now.getHours();return hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";}
export const SIMPLE_CUSTOMER_TABS=["home","concierge","apps"];
export const SIMPLE_CONTEXT_CHOICES=["schedule","inbox","requests","tasks","settings"];
export function simpleCustomerTabs(saved){const valid=Array.isArray(saved)&&saved.length===2&&saved.every(id=>SIMPLE_CONTEXT_CHOICES.includes(id))&&saved[0]!==saved[1];const [left,right]=valid?saved:["schedule","inbox"];return [SIMPLE_CUSTOMER_TABS[0],left,SIMPLE_CUSTOMER_TABS[1],right,SIMPLE_CUSTOMER_TABS[2]];}
export function matchesMobileApp(name,path,query){
  const aliases={"/pm":"property management rentals real estate","/customer/health":"health fitness gym syncfit","/connect/sports":"sports softball syncsports","/customer/inbox":"inbox messages email","/sync":"sydney ai assistant","/customer/tickets":"requests tickets","/customer/new-request":"concierge need someone"};
  const haystack=[name,path,aliases[String(path||"").split("?")[0]]].filter(Boolean).join(" ").toLowerCase();
  return String(query||"").trim().toLowerCase().split(/\s+/).filter(Boolean).every(word=>haystack.includes(word));
}

export function quickUpdateLabel(status,count,singular,plural){
  if(status==="ready"&&Number.isFinite(count))return `${count} ${count===1?singular:plural}`;
  if(status==="partial"&&Number.isFinite(count)&&count>0)return `${count}+ ${plural}`;
  return status==="loading"?"Loading…":"Open to check";
}

// Pure projection of the already-authorized personal-calendar read. No fetch, write,
// cache, or external lookup. Start-day convention matches the existing Calendar.
export function todayCalendarSnapshot(rows,now,status){
 if(!["ready","stale"].includes(status))return {state:status==="loading"?"loading":"unavailable",events:[]};
 const today=now.toDateString();
 const events=(Array.isArray(rows)?rows:[]).filter(event=>{
  if(!event?.start_at||String(event.status||"ACTIVE").toUpperCase()!=="ACTIVE"||["TASK","PROJECT"].includes(String(event.metadata?.entity_type||"").toUpperCase()))return false;
  return new Date(event.start_at).toDateString()===today;
 });
 const upcoming=events.filter(event=>event.all_day||new Date(event.start_at)>=now||(event.end_at&&new Date(event.end_at)>now)).sort((a,b)=>new Date(a.start_at)-new Date(b.start_at));
 return {state:upcoming.length?"ready":events.length?"finished":"empty",events:upcoming.slice(0,3)};
}

export function verifiedSydneyAccess(response,owner,tokenMatches,isAuthenticated){
 return Boolean(isAuthenticated&&tokenMatches&&owner&&response?.access===true&&String(response.user_id)===String(owner));
}

/* Explicit migrated phone routes; specialized and business/PM routes retain
   their existing navigation. Avoid broad prefix matching. */
export function simpleCustomerModule(pathname,navMode){
 if(navMode!=="CUSTOMER")return "";
 const path=String(pathname||"").toLowerCase().replace(/\/+$/,"")||"/";
 return ({
   "/calendar":"calendar", "/customer/tasks":"tasks",
   "/customer/inbox":"inbox", "/inbox":"inbox",
   "/customer/tickets":"requests", "/customer/settings":"settings",
   "/settings":"settings-hub", "/profile":"identity", "/support":"support", "/learn":"help",
   "/customer/weather":"weather", "/customer/finance":"finance", "/customer/projects":"projects",
   "/connect":"social", "/connect/sports":"sports-hub",
   "/customer/marketplace":"marketplace", "/customer/games":"games-catalog",
   "/customer/new-request":"new-request", "/customer/appointments":"appointments",
   "/customer/rolodex":"rolodex", "/customer/business-cards":"rolodex", "/customer/invoices":"invoices", "/customer/plans":"plans", "/customer/vision-board":"vision-board", "/customer/command-center":"command-center"
 })[path]||"";
}

/* Anchor the phone catalog between its measured persistent chrome. A shortened
   visual viewport (keyboard) gets a scrollable fallback rather than clipped UI. */
export function mobileAppsBounds(height,headerBottom,navTop,visualTop=0,visualHeight){
 const full=Math.max(0,Number(height)||0);
 const vt=Number.isFinite(visualTop)?Math.max(0,visualTop):0;
 const vbottom=Math.min(full,vt+(Number.isFinite(visualHeight)?Math.max(0,visualHeight):full));
 const top=Math.min(vbottom,Math.max(vt,Number.isFinite(headerBottom)?headerBottom:115));
 const end=Math.max(top,Math.min(vbottom,Number.isFinite(navTop)?navTop-6:full-78));
 return {top:Math.round(top),bottom:Math.max(0,Math.round(full-end)),short:end-top<310};
}
export function mobileAppTone(path){
 const value=String(path||"").split("?")[0];
 if(value==="/customer/tasks"||value==="/customer/health"||value==="/customer/finance")return "mint";
 if(value==="/calendar"||value==="/customer/weather"||value==="/customer/traffic")return "sky";
 if(value==="/customer/inbox"||value==="/connect"||value==="/customer/games"||value==="/connect/sports"||value.startsWith("/sync/"))return "violet";
 if(value==="/customer/new-request"||value==="/customer/tickets"||value==="/sbo"||value==="/pm"||value==="/customer/marketplace"||value==="/customer/projects")return "amber";
 return "neutral";
}

// Use only explicit deadlines / priority from the already verified task rows.
export function homeTaskGlance(rows,now,status){
 if(status!=="ready"||!Array.isArray(rows))return {overdue:0,urgent:0,verified:false};
 const open=rows.filter(row=>String(row?.metadata?.entity_type||"").toUpperCase()==="TASK"&&String(row?.status||"ACTIVE").toUpperCase()==="ACTIVE"&&String(row?.metadata?.task_status||"OPEN").toUpperCase()==="OPEN");
 return {verified:true,urgent:open.filter(row=>String(row?.metadata?.task_priority||"").toUpperCase()==="URGENT").length,overdue:open.filter(row=>{const raw=row?.metadata?.task_deadline;if(typeof raw!=="string"||!/^\d{4}-\d{2}-\d{2}T/.test(raw))return false;const deadline=Date.parse(raw);return Number.isFinite(deadline)&&deadline<now.getTime();}).length};
}

export const MOBILE_APP_GROUPS=["All","Personal","Business","Property","Other"];
export function mobileAppGroupForPath(path){const [clean,query]=String(path||"").split("?");if(clean==="/customer/projects"&&new URLSearchParams(query||"").get("scope")==="personal")return "Personal";if(clean==="/pm"||clean.startsWith("/pm/")||clean==="/onboarding/property-management")return "Property";if(["/sbo","/customer/freelance","/customer/projects","/tickets","/onboarding/business"].some(prefix=>clean===prefix||clean.startsWith(prefix+"/")))return "Business";if(["/connect/sports","/customer/games","/customer/store","/customer/weather","/customer/traffic","/customer/discover"].some(prefix=>clean===prefix||clean.startsWith(prefix+"/")))return "Other";return "Personal";}
export function mobileBusinessChoices(members){const seen=new Set();return (Array.isArray(members)?members:[]).flatMap(member=>{const business=member?.business&&typeof member.business==="object"?member.business:member;const id=String(member?.business?.id??member?.business_id??business?.id??"").trim();const name=business?.name||business?.business_name||member?.business_name;if(!id||!name||seen.has(id))return [];seen.add(id);return [{id,name:String(name)}]});}
export function mobileSelectedBusiness(choices,selected,active){if(choices.some(row=>row.id===String(selected||"")))return String(selected);if(choices.some(row=>row.id===String(active||"")))return String(active);return choices.length===1?choices[0].id:"";}

export function homeTodayTaskCount(remote,local,now,status){
 const tasks=(remote||[]).filter(row=>String(row?.status||"ACTIVE").toUpperCase()==="ACTIVE"&&String(row?.metadata?.entity_type||"").toUpperCase()==="TASK").map(row=>({raw:row,done:String(row.metadata?.task_status||"OPEN").toUpperCase()==="DONE",archived:String(row.metadata?.task_status||"OPEN").toUpperCase()==="ARCHIVED"}));
 const count=buildTaskViews([...tasks,...(Array.isArray(local)?local:[])],localTaskDay(now)).today.length;
 if(status==="ready")return count+" to do today";
 if(status==="stale")return count+" to do today · last check";
 if(status==="partial"&&count>0)return count+"+ to do today";
 return status==="loading"?"Loading…":"Open to check";
}

export function nextHomeAppointment(rows,now,status){
 if(!["ready","stale"].includes(status))return null;
 const today=now.toDateString();
 return (Array.isArray(rows)?rows:[]).filter(event=>event?.start_at&&String(event.status||"ACTIVE").toUpperCase()==="ACTIVE"&&!["TASK","PROJECT"].includes(String(event.metadata?.entity_type||"").toUpperCase())&&new Date(event.start_at)>now&&new Date(event.start_at).toDateString()!==today).sort((a,b)=>new Date(a.start_at)-new Date(b.start_at))[0]||null;
}
