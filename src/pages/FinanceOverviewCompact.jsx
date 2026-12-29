import React,{useEffect,useState} from "react";
import {CalendarClock,ChevronLeft,ChevronRight,CreditCard,DollarSign,Pencil,Wallet,Users,Plus,X} from "lucide-react";
import {knownMoney,readableDate,debtReviewReason,knownAmount,calendarWeek,addCalendarDays,calendarDateEntries,calendarRowCategory,dateKey,localYmd} from "./financeOverviewModel.mjs";
import "./FinanceOverviewCompact.css";
import WorkspaceDrawer from "../components/shell/WorkspaceDrawer";

const amountKnown=value=>knownAmount(value)!==null;
function useRowsPerPage(phone,desktop,phoneCompact=phone,desktopCompact=desktop,desktopShort=desktopCompact,phoneShort=phoneCompact){
 const read=()=>typeof window==="undefined"?desktop:window.matchMedia("(max-width: 767px)").matches?(window.innerHeight<760?phoneShort:window.innerHeight<880?phoneCompact:phone):(window.innerHeight<760?desktopShort:window.innerHeight<850?desktopCompact:desktop);
 const [size,setSize]=useState(read);
 useEffect(()=>{const handle=()=>setSize(read());window.addEventListener("resize",handle);handle();return()=>window.removeEventListener("resize",handle)},[phone,desktop,phoneCompact,desktopCompact,desktopShort,phoneShort]);
 return size;
}
function usePage(rows,size,view){
 // Key the cursor to the selected view and responsive page size. An effect
 // resetting state after render could overwrite a quick user's first click.
 const [cursor,setCursor]=useState({view,size,page:0});
 const pages=Math.max(1,Math.ceil(rows.length/size));
 const current=cursor.view===view&&cursor.size===size?Math.min(cursor.page,pages-1):0;
 const setPage=page=>setCursor({view,size,page:Math.max(0,Math.min(page,pages-1))});
 return {items:rows.slice(current*size,current*size+size),current,pages,setPage};
}
function Pager({current,pages,setPage,label}){
 if(pages<=1)return null;
 return <nav className="sw-finance-pager" aria-label={label}><button type="button" aria-label="Previous page" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={16}/></button><span>Page {current+1} of {pages}</span><button type="button" aria-label="Next page" disabled={current+1>=pages} onClick={()=>setPage(current+1)}><ChevronRight size={16}/></button></nav>;
}
export function FinanceQuickActions({onAdd}){
 return <div className="sw-finance-quick" aria-label="Add financial records">
   {[[DollarSign,"INCOME","Income"],[CalendarClock,"BILL","Bill"],[CreditCard,"DEBT","Debt"],[Wallet,"ACCOUNT","Account"]].map(([Icon,type,name])=><button type="button" key={type} onClick={()=>onAdd(type)} aria-label={"Add "+name.toLowerCase()}><Icon size={18}/><span>{name}</span></button>)}
 </div>;
}
export function FinanceOverviewCategories({model,onCategory}){
 return <div className="sw-finance-category-grid">{model.categories.map(category=><button type="button" className="sw-finance-category" key={category.key} onClick={()=>onCategory(category.key)}><strong>{category.name}</strong><span>{knownMoney(category.value)}</span><small>{category.label} · {category.count} records{category.expenseCount?" incl. "+category.expenseCount+" bills":""}{category.unknown?" · "+category.unknown+" unknown":""}</small></button>)}</div>;
}
const calendarShortDay=value=>new Intl.DateTimeFormat("en-US",{weekday:"short",timeZone:"UTC"}).format(new Date(value+"T12:00:00Z"));
const calendarShortDate=value=>new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(value+"T12:00:00Z"));
const statusLabels={review:"Review",scheduled:"Scheduled",paid:"Marked paid"};
function SchedulePanel({model,onEdit,onAdd}){
 const today=dateKey(model.today)||localYmd(),[anchor,setAnchor]=useState(today),[drawer,setDrawer]=useState(null),[noDate,setNoDate]=useState(false);
 const days=calendarWeek(anchor),lists={review:model.review,scheduled:model.scheduled,paid:model.paidRows};
 const allRows=drawer?.kind==="day"?calendarDateEntries(model,drawer.date):drawer?.kind==="status"?(lists[drawer.status]||[]).map(row=>({...row,calendarStatus:drawer.status})):[];
 const rows=noDate&&drawer?.status==="review"?allRows.filter(row=>!row.date):allRows;
 const page=usePage(rows,useRowsPerPage(4,7,4,5,4),(drawer?.kind||"closed")+"-"+(drawer?.date||drawer?.status||"")+"-"+noDate);
 const missing=model.review.filter(row=>!row.date).length;
 const close=()=>{setDrawer(null);setNoDate(false)};
 const openStatus=status=>{setNoDate(false);setDrawer({kind:"status",status})};
 const beginAdd=date=>{setNoDate(false);setDrawer({kind:"add",date})};
 const add=(type,date)=>{close();onAdd(type,{due_date:dateKey(date)||""})};
 const title=drawer?.kind==="day"?readableDate(drawer.date):drawer?.kind==="add"?"Add a payment date":statusLabels[drawer?.status]||"Payment dates";
 return <section className="sw-finance-panel sw-finance-scheduled" data-finance-calendar="true">
  <header><h2>Payment dates & review</h2><button className="sw-finance-calendar-add" type="button" onClick={()=>beginAdd(null)} aria-label="Add a payment date"><Plus size={17}/>Add</button></header>
  <div className="sw-finance-week-nav" aria-label="Payment calendar week">
   <button type="button" onClick={()=>setAnchor(addCalendarDays(anchor,-7))} aria-label="Previous week"><ChevronLeft size={18}/></button>
   <strong>{calendarShortDate(days[0])} – {calendarShortDate(days[6])}<small>{days[6].slice(0,4)}</small></strong>
   <button type="button" className="sw-finance-calendar-today" onClick={()=>setAnchor(today)}>Today</button>
   <button type="button" onClick={()=>setAnchor(addCalendarDays(anchor,7))} aria-label="Next week"><ChevronRight size={18}/></button>
  </div>
  <div className="sw-finance-week-grid" aria-label="Recorded payment dates">
   {days.map(date=>{const entries=calendarDateEntries(model,date),counts={review:0,scheduled:0,paid:0};entries.forEach(row=>counts[row.calendarStatus]++);return <button key={date} type="button" data-calendar-date={date} aria-current={date===today?"date":undefined} aria-label={readableDate(date)+": "+counts.scheduled+" scheduled, "+counts.review+" review, "+counts.paid+" marked paid"} onClick={()=>{setNoDate(false);setDrawer({kind:"day",date})}}><small>{calendarShortDay(date)}</small><strong>{Number(date.slice(8))}</strong><span className="sw-finance-day-marks">{Object.entries(counts).filter(([,count])=>count).map(([status,count])=><span key={status} data-calendar-status={status} aria-hidden="true">{count}</span>)}</span></button>})}
  </div>
  <div className="sw-finance-segment sw-finance-calendar-filters" aria-label="Payment date filters">{Object.entries(statusLabels).map(([key,label])=><button type="button" key={key} data-calendar-status={key} onClick={()=>openStatus(key)}>{label} ({lists[key].length}){key==="review"&&missing>0?<small>{missing} no date</small>:null}</button>)}</div>
  <p className="sw-finance-note">Recorded dates only. Past date ≠ confirmed unpaid.</p>
  {drawer&&<WorkspaceDrawer label={title} onDismiss={close} variant="side" data-finance-calendar-drawer="true">
   <div className="sw-finance-calendar-drawer" data-flow-content>
    <header><div><small>Personal Finance · recorded only</small><h2>{title}</h2></div><button type="button" onClick={close} aria-label="Close payment calendar"><X size={20}/></button></header>
    {drawer.kind==="add"?<div className="sw-finance-calendar-drawer-body">
      <p className="sw-finance-note">{drawer.date?"Selected date: "+readableDate(drawer.date)+". ":""}Add a bill or debt record with a date you choose. No funds will be moved.</p>
      <button className="sw-finance-calendar-choice" type="button" onClick={()=>add("BILL",drawer.date)}><CalendarClock size={18}/>Add bill / recurring expense</button>
      <button className="sw-finance-calendar-choice" type="button" onClick={()=>add("DEBT",drawer.date)}><CreditCard size={18}/>Add debt / payment date</button>
     </div>:<>
      <div className="sw-finance-calendar-drawer-toolbar">{drawer.kind==="day"?<button type="button" onClick={()=>beginAdd(drawer.date)} className="sw-finance-calendar-add"><Plus size={17}/>Add for this date</button>:<button type="button" onClick={()=>beginAdd(null)} className="sw-finance-calendar-add"><Plus size={17}/>Add record</button>}
       {drawer.status==="review"&&<button type="button" className="sw-finance-calendar-add" aria-pressed={noDate} onClick={()=>setNoDate(v=>!v)}>{noDate?"All review records":"No date ("+missing+")"}</button>}
      </div>
      <div className="sw-finance-calendar-drawer-body">
       {rows.length?<div className="sw-finance-compact-rows">{page.items.map(row=><button key={row.id} type="button" className="sw-finance-compact-row sw-finance-calendar-record" onClick={()=>{close();onEdit(row.type,row.item)}}>
        <span className="sw-finance-row-name"><strong>{row.name}</strong><small>{calendarRowCategory(row)} · {readableDate(row.date)}</small><small>{statusLabels[row.calendarStatus]} · {row.label}</small></span><span>{knownMoney(row.amount)}</span><Pencil size={15}/></button>)}</div>:<p className="sw-finance-empty">Nothing recorded in this view. Add or verify dates, amounts and status as needed.</p>}
       <p className="sw-finance-note">A passed date alone does not prove an unpaid balance. Editing a record never sends funds.</p>
      </div><Pager {...page} label="Payment date pages"/>
     </>}
   </div>
  </WorkspaceDrawer>}
 </section>;
}
export default function FinanceOverview({model,onAdd,onEdit,onCategory,onDetails,onHousehold,onPlan}) {
 return <div className="sw-finance-compact-overview" data-finance-overview="true">
   <div className="sw-finance-scope-line"><span>Personal · your records</span><button type="button" onClick={onHousehold}><Users size={16}/>Household</button></div>
   <div className="sw-finance-metric-grid">{model.metrics.map(metric=><div className="sw-finance-metric" key={metric.label}><small>{metric.label}</small><strong>{knownMoney(metric.value)}</strong><span>{metric.detail}</span></div>)}</div>
   <FinanceQuickActions onAdd={onAdd}/>
   <div className="sw-finance-overview-columns">
     <SchedulePanel model={model} onEdit={onEdit} onAdd={onAdd}/>
     <section className="sw-finance-panel sw-finance-categories-panel"><header><h2>Financial categories</h2><span>{model.creditUtilization!==null?model.creditUtilization+"% recorded utilization":"Private"}</span></header><FinanceOverviewCategories model={model} onCategory={onCategory}/>
       {model.nextIncome?<p className="sw-finance-note">Expected income: {model.nextIncome.name} · {readableDate(model.nextIncome.date)} · {knownMoney(model.nextIncome.amount)} (not confirmed received)</p>:<p className="sw-finance-note">Next income date not recorded.</p>}
       <p className="sw-finance-note">{model.household?.hasOtherVisible?"A separate consented household summary is available.": "Household records are separate; no partner data is assumed."}</p>
     </section>
   </div>
   <div className="sw-finance-overview-actions"><button type="button" onClick={onDetails}>Cash-flow details & categories <ChevronRight size={16}/></button><button type="button" onClick={onPlan}>Review debt plan <ChevronRight size={16}/></button></div>
 </div>;
}
const inventoryFilters=[["ALL","All records"],["MORTGAGE","Mortgages"],["AUTO_LOAN","Car loans"],["CREDIT_CARD","Credit cards"],["OTHER","Other debts"],["INCOME","Income"],["CASH","Cash & income"],["BILLS","Recurring bills"],["CONNECTIONS","Connections"]];
const filterInventory=(row,key)=>key==="ALL"||key==="BILLS"&&row.type==="BILL"||key==="INCOME"&&row.type==="INCOME"||key==="CASH"&&["ACCOUNT","INCOME"].includes(row.type)||row.type==="DEBT"&&row.category===key||row.type==="BILL"&&(key==="MORTGAGE"&&row.category==="MORTGAGE"||key==="AUTO_LOAN"&&row.category==="VEHICLE");
export function FinanceInventory({model,category,onCategory,onEdit}){
 const rows=category==="CONNECTIONS"?[]:model.inventory.filter(row=>filterInventory(row,category));
 const page=usePage(rows,useRowsPerPage(7,7,6,5,5,3),category);
 return <section className="sw-finance-panel sw-finance-inventory"><header><h2>Personal records</h2><span>{model.creditUtilization!==null?model.creditUtilization+"% recorded utilization":"Manual / recorded"}</span></header>
   <label className="sw-finance-inventory-filter"><span>Category</span><select value={category} onChange={e=>onCategory(e.target.value)}>{inventoryFilters.map(([key,label])=><option key={key} value={key}>{label}{key==="CONNECTIONS"?"":" ("+model.inventory.filter(row=>filterInventory(row,key)).length+")"}</option>)}</select></label>
   {category!=="CONNECTIONS"&&(rows.length?<div className="sw-finance-compact-rows">{page.items.map(row=>{
     const debt=row.type==="DEBT",balance=debt?knownAmount(row.item.outstanding_balance):row.amount;
     const detail=debt?[row.item.kind?.replaceAll("_"," "),amountKnown(row.item.apr??row.item.interest_rate)?(row.item.apr??row.item.interest_rate)+"% APR":"APR not recorded","min "+knownMoney(row.amount),row.label].filter(Boolean).join(" · "):row.detail||row.label;
     return <button key={row.id} className="sw-finance-compact-row" type="button" onClick={()=>onEdit(row.type,row.item)}><span className="sw-finance-row-name"><strong>{row.name}</strong><small>{detail}</small></span><span>{knownMoney(balance)}</span><Pencil size={15}/></button>;
   })}</div>:<p className="sw-finance-empty">Nothing recorded in this category yet. Use a quick-add action above.</p>)}
   {category!=="CONNECTIONS"&&<Pager {...page} label="Financial record pages"/>}
 </section>;
}
export function FinancePlanRows({comparison,onEdit,hasScenario=false}){
 const [view,setView]=useState(()=>comparison.review.length?"review":"compare");
 const rows=view==="review"?comparison.review:comparison.priority,baseSize=useRowsPerPage(4,5,3,4,3,2),page=usePage(rows,Math.max(1,baseSize-(hasScenario?1:0)),view);
 return <div className="sw-finance-plan-list"><div className="sw-finance-segment" aria-label="Debt planning views"><button type="button" aria-pressed={view==="review"} onClick={()=>setView("review")}>Needs review ({comparison.review.length})</button><button type="button" aria-pressed={view==="compare"} onClick={()=>setView("compare")}>Recorded-rate comparison ({comparison.priority.length})</button></div>
   {rows.length?<div className="sw-finance-compact-rows">{page.items.map(item=><button type="button" key={item.id} className="sw-finance-compact-row" onClick={()=>onEdit(item.id)}><span className="sw-finance-row-name"><strong>{item.name}</strong><small>{view==="review"?(item.review_reason||debtReviewReason(item)||"Verify information"):(item.priority_reason||"Recorded comparison only")}</small></span><span>{knownMoney(item.balance??item.outstanding_balance)}</span><Pencil size={15}/></button>)}</div>:<p className="sw-finance-empty">No records in this view.</p>}
   <Pager {...page} label="Debt plan pages"/>
 </div>;
}
export function HouseholdFinanceOverview({finance}){
 if(!finance?.summary||!Array.isArray(finance.members))return null;
 const summary=finance.summary;
 const shares=key=>finance.members.some(member=>member.is_self||member.sharing?.[key]===true);
 const values=[["Visible recorded debt","visible_total_debt","summary"],["Visible recorded cash","visible_available_cash","summary"],["Visible known minimums","visible_known_minimum_payments","summary"],["Recorded month income","visible_month_income","income"],["Recorded month spending","visible_month_spending","transactions"],["Visible 30-day obligations","visible_30_day_obligations","bills"]];
 return <><div className="sw-finance-scope-line"><span>Household · authorized visible summary only</span><small>{summary.shared_summary_members??"Unknown"} summary members</small></div><div className="sw-finance-metric-grid sw-finance-household-grid">{values.map(([label,key,scope])=><div className="sw-finance-metric" key={key}><small>{label}</small><strong>{shares(scope)?knownMoney(summary[key]):"Not shared"}</strong><span>Visible records only</span></div>)}</div><p className="sw-finance-note">These totals include only data owners' authorized categories; they may not represent all household income, spending or debts. A shared balance is not permission to move money.</p></>;
}

/* Planning and household details stay paged or in native read-only drawers.
 * Existing manual entry callbacks and sharing route remain the only mutations. */
export function FinancePlanningGroups({budgets,goals,onAdd}){
 const [view,setView]=useState("budgets"),lists={budgets,goals},rows=lists[view]||[];
 const page=usePage(rows,useRowsPerPage(6,7,5,5,4,3),view);
 return <section className="sw-finance-panel sw-finance-planning-groups">
   <header><h2>Budgets & goals</h2><button type="button" className="sw-finance-calendar-add" aria-label={view==="budgets"?"Add budget":"Add goal"} onClick={()=>onAdd(view==="budgets"?"BUDGET":"GOAL")}><Plus size={16}/>Add</button></header>
   <div className="sw-finance-segment" aria-label="Budget and goal views"><button type="button" aria-pressed={view==="budgets"} onClick={()=>setView("budgets")}>Budgets ({budgets.length})</button><button type="button" aria-pressed={view==="goals"} onClick={()=>setView("goals")}>Goals ({goals.length})</button></div>
   <p className="sw-finance-note">{view==="budgets"?"Recorded monthly category guardrails.":"Recorded savings, emergency fund and purchase targets."}</p>
   {rows.length?<div className="sw-finance-compact-rows">{page.items.map(item=><div className="sw-finance-compact-row sw-finance-readonly-row" key={item.id}><span className="sw-finance-row-name"><strong>{item.name}</strong><small>{view==="budgets"?"Monthly limit":"Current / target"}</small></span><span>{view==="budgets"?knownMoney(item.monthly_limit):knownMoney(item.current_amount)+" / "+knownMoney(item.target_amount)}</span></div>)}</div>:<p className="sw-finance-empty">No {view} recorded yet.</p>}
   <Pager {...page} label="Budget and goal pages"/>
 </section>;
}
export function FinancePlanScenario({value,onChange,onRefresh}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="sw-finance-tab-action" onClick={()=>setOpen(true)}>Optional read-only comparison <ChevronRight size={16}/></button>
 {open&&<WorkspaceDrawer label="Optional read-only comparison" onDismiss={()=>setOpen(false)} variant="side" data-finance-tab-drawer="true"><div className="sw-finance-calendar-drawer" data-flow-content><header><div><small>Planning only</small><h2>Compare a hypothetical amount</h2></div><button type="button" onClick={()=>setOpen(false)} aria-label="Close comparison"><X size={20}/></button></header><div className="sw-finance-calendar-drawer-body"><p className="sw-finance-note">This model compares a hypothetical extra monthly amount. It never reserves, moves or pays funds. Verify all essential spending and cash first.</p><label className="sw-finance-inventory-filter">Hypothetical extra amount<input type="number" min="0" step="25" value={value} onChange={e=>onChange(e.target.value)} /></label><button type="button" className="sw-finance-calendar-choice" onClick={()=>{setOpen(false);onRefresh(value)}}>Refresh comparison</button></div></div></WorkspaceDrawer>}
 </>;
}
export function FinanceHouseholdActions({finance,onManage}){
 const [drawer,setDrawer]=useState(null),members=Array.isArray(finance?.members)?finance.members:[],page=usePage(members,useRowsPerPage(6,8,5,6,4,3),"members");
 const close=()=>setDrawer(null);
 return <>
   <div className="sw-finance-household-actions">
    {finance&&<button type="button" className="sw-finance-tab-action" onClick={()=>setDrawer("members")}><Users size={16}/>Members & privacy ({members.length}) <ChevronRight size={15}/></button>}
    <button type="button" className="sw-finance-tab-action" onClick={()=>setDrawer("help")}>How sharing works <ChevronRight size={15}/></button>
    <button type="button" className="sw-finance-tab-action sw-finance-household-manage" onClick={onManage}>Manage family & sharing <ChevronRight size={15}/></button>
   </div>
   {drawer&&<WorkspaceDrawer label={drawer==="members"?"Household members and privacy":"How household Finance works"} onDismiss={close} variant="side" data-finance-tab-drawer="true"><div className="sw-finance-calendar-drawer" data-flow-content>
    <header><div><small>Read-only · consent required</small><h2>{drawer==="members"?"Members & privacy":"How household Finance works"}</h2></div><button type="button" onClick={close} aria-label="Close household details"><X size={20}/></button></header>
    <div className="sw-finance-calendar-drawer-body">{drawer==="members"?<>
      <p className="sw-finance-note">Only existing membership and sharing status are shown here. Private financial details are never displayed.</p>
      {page.items.length?<div className="sw-finance-compact-rows">{page.items.map(member=><div className="sw-finance-compact-row sw-finance-readonly-row" key={member.user_id}><span className="sw-finance-row-name"><strong>{member.display_name}{member.is_self?" · You":""}</strong><small>{member.privacy_status==="PRIVATE"?"Finance private":member.privacy_status==="SHARED"?"Finance summary shared":member.is_self?"Your finance":"Sharing not verified"}</small></span></div>)}</div>:<p className="sw-finance-empty">No member details recorded.</p>}
    </>:<>
      <section className="sw-finance-help-item"><strong>1. Separate profiles</strong><p>Your accounts stay yours. Your family members keep their own profiles.</p></section>
      <section className="sw-finance-help-item"><strong>2. Choose sharing</strong><p>Each person chooses whether to share summary, bills, income, budgets or transactions independently. Connection is not permission.</p></section>
      <section className="sw-finance-help-item"><strong>3. Build a household plan</strong><p>SYNC combines only information that each owner authorized. This is read-only planning; nobody can move funds from another account.</p></section>
    </>}</div>
    {drawer==="members"&&<Pager {...page} label="Household member pages"/>}
    <button type="button" className="sw-finance-calendar-choice" onClick={()=>{close();onManage()}}>Manage family & sharing <ChevronRight size={16}/></button>
   </div></WorkspaceDrawer>}
 </>;
}
