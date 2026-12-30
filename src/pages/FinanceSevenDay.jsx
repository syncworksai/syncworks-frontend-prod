import React,{useState} from "react";
import {ChevronLeft,ChevronRight,Pencil,X} from "lucide-react";
import WorkspaceDrawer from "../components/shell/WorkspaceDrawer";
import {knownMoney,readableDate} from "./financeOverviewModel.mjs";
import {buildSevenDayCashReview} from "./financeSevenDayModel.mjs";
import "./FinanceOverviewCompact.css";

const groups=[
 ["due","Recorded due"],["overdue","Recorded arrears"],["expected","Expected deposits"],
 ["needsReview","Payment review"],["incomeChecks","Deposit review"],["cashRows","Cash records"]
];
const short=value=>new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(value+"T12:00:00Z"));
export default function FinanceSevenDay({model,onEdit}){
 const review=buildSevenDayCashReview(model);
 const [cursor,setCursor]=useState(null);
 const group=cursor?.group||"due",rows=review[group]||[],size=3,pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(cursor?.page||0,pages-1);
 const close=()=>setCursor(null),open=(key)=>setCursor({group:key,page:0});
 const items=[
  ["Recorded cash",review.totals.recordedCash,"cashRows",review.cashUnknown?review.cashUnknown+" unknown · verify balances":"Checking & savings · unverified"],
  ["Recorded due",review.totals.due,"due",review.due.length+" dated records · "+review.essentialsDue+" essentials"],
  ["Recorded arrears",review.totals.arrears,"overdue",review.overdue.length+" records · verify"],
  ["Expected deposits",review.totals.expected,"expected",review.expected.length?review.expected.length+" records · not received":review.nextOutside?"Next date "+short(review.nextOutside.date)+" · outside window":"No dated deposit in window"]
 ];
 return <section className="sw-finance-panel sw-finance-planning-groups" data-finance-seven-day="true">
 <header><h2>Next seven days</h2><span>{short(review.start)} – {short(review.end)}</span></header>
 <p className="sw-finance-note">Personal records only · review essentials before extra debt payments.</p>
 <div className="sw-finance-metric-grid sw-finance-household-grid">
 {items.map(([label,amount,key,note])=><button key={key} type="button" className="sw-finance-metric" onClick={()=>open(key)}><small>{label}</small><strong>{knownMoney(amount)}</strong><span>{note}</span></button>)}
 </div>
 <button type="button" className="sw-finance-tab-action" onClick={()=>open("needsReview")}>Verify payments ({review.needsReview.length}) & deposits ({review.incomeChecks.length}) <ChevronRight size={16}/></button>
 <p className="sw-finance-note">Available cash is not verified. Pending debits, overlapping bills, missing dates, and unrecorded essentials may change the picture. Totals are partial, not a safe-to-spend amount.</p>
 {cursor&&<WorkspaceDrawer label="Seven-day personal cash review" onDismiss={close} variant="side" data-finance-tab-drawer="true">
 <div className="sw-finance-calendar-drawer" data-flow-content>
  <header><div><small>Personal · read-only review</small><h2>Seven-day cash review</h2></div><button type="button" onClick={close} aria-label="Close seven-day review"><X size={20}/></button></header>
  <div className="sw-finance-segment" aria-label="Seven-day review category"><label className="sw-finance-inventory-filter"><span>Review group</span><select value={group} onChange={e=>open(e.target.value)}>{groups.map(([key,label])=><option key={key} value={key}>{label} ({review[key].length})</option>)}</select></label></div>
  <div className="sw-finance-calendar-drawer-body">
   {group==="cashRows"&&<p className="sw-finance-note">Recorded available amount: {knownMoney(review.totals.recordedAvailable)}{review.availableUnknown?" · "+review.availableUnknown+" unknown":""}. Verify with your bank after pending debits; credit limits and partner balances are not cash here.</p>}
   {group==="due"&&<p className="sw-finance-note">Review essentials (housing, transport, utilities, groceries, insurance, health, childcare) before extra debt payments. Missing or overlapping records are in Payment review.</p>}
   {group==="overdue"&&<p className="sw-finance-note">Only explicit recorded arrears appear here. A past date alone is not an unpaid balance. Do not add this to the scheduled amount without verifying overlap.</p>}
   {group==="expected"&&<p className="sw-finance-note">Expected next deposits only; not confirmed received. No recurrence is guessed.{review.nextOutside?" Next recorded date outside this window: "+readableDate(review.nextOutside.date)+" · "+knownMoney(review.nextOutside.amount)+".":""}</p>}
   {rows.length?<div className="sw-finance-compact-rows">{rows.slice(page*size,page*size+size).map(row=><button type="button" key={row.id} className="sw-finance-compact-row" onClick={()=>{close();onEdit(row.type,row.item)}}><span className="sw-finance-row-name"><strong>{row.name}</strong><small>{row.group} · {row.date?readableDate(row.date):row.category}</small><small>{row.detail}</small></span><span>{knownMoney(row.amount)}</span><Pencil size={15}/></button>)}</div>:<p className="sw-finance-empty">No records in this group. This does not verify that no money is due or available.</p>}
   <p className="sw-finance-note">Household members' individual records are not included. Editing opens your existing manual record; nothing is transferred, paid, or reserved.</p>
  </div>
  {pages>1&&<nav className="sw-finance-pager" aria-label="Seven-day record pages"><button type="button" aria-label="Previous page" disabled={page===0} onClick={()=>setCursor({group,page:page-1})}><ChevronLeft size={16}/></button><span>Page {page+1} of {pages}</span><button type="button" aria-label="Next page" disabled={page+1===pages} onClick={()=>setCursor({group,page:page+1})}><ChevronRight size={16}/></button></nav>}
 </div></WorkspaceDrawer>}
 </section>;
}
