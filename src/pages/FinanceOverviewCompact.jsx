import React,{useEffect,useState} from "react";
import {CalendarClock,ChevronLeft,ChevronRight,CreditCard,DollarSign,Pencil,Wallet,Users} from "lucide-react";
import {knownMoney,readableDate,debtReviewReason,knownAmount} from "./financeOverviewModel.mjs";
import "./FinanceOverviewCompact.css";

const amountKnown=value=>knownAmount(value)!==null;
function useRowsPerPage(phone,desktop,phoneCompact=phone,desktopCompact=desktop,desktopShort=desktopCompact){
 const read=()=>typeof window==="undefined"?desktop:window.matchMedia("(max-width: 767px)").matches?(window.innerHeight<880?phoneCompact:phone):(window.innerHeight<760?desktopShort:window.innerHeight<850?desktopCompact:desktop);
 const [size,setSize]=useState(read);
 useEffect(()=>{const handle=()=>setSize(read());window.addEventListener("resize",handle);handle();return()=>window.removeEventListener("resize",handle)},[phone,desktop,phoneCompact,desktopCompact,desktopShort]);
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
function SchedulePanel({model,onEdit}){
 const [view,setView]=useState(()=>model.review.length?"review":"scheduled");
 const lists={scheduled:model.scheduled,review:model.review,paid:model.paidRows};
 const rows=lists[view]||[],pageSize=useRowsPerPage(2,3,1,2,1),page=usePage(rows,pageSize,view);
 return <section className="sw-finance-panel sw-finance-scheduled">
   <header><h2>Payment dates & review</h2><span>Recorded only</span></header>
   <div className="sw-finance-segment" aria-label="Payment date filters">{[["review","Review"],["scheduled","Scheduled"],["paid","Marked paid"]].map(([key,label])=><button type="button" key={key} aria-pressed={view===key} onClick={()=>setView(key)}>{label} ({lists[key].length})</button>)}</div>
   {rows.length?<div className="sw-finance-compact-rows">{page.items.map(row=><button key={row.id} type="button" className="sw-finance-compact-row" onClick={()=>onEdit(row.type,row.item)}>
    <span className="sw-finance-row-name"><strong>{row.name}</strong><small>{readableDate(row.date)} · {row.label}</small></span><span>{knownMoney(row.amount)}</span><Pencil size={15}/></button>)}</div>:<p className="sw-finance-empty">No records in this view. Add dates or verify payment status before deciding what is due.</p>}
   <Pager {...page} label="Payment date pages"/>
   <p className="sw-finance-note">A passed date alone does not prove an unpaid balance.</p>
 </section>;
}
export default function FinanceOverview({model,onAdd,onEdit,onCategory,onDetails,onHousehold,onPlan}) {
 return <div className="sw-finance-compact-overview" data-finance-overview="true">
   <div className="sw-finance-scope-line"><span>Personal · your records</span><button type="button" onClick={onHousehold}><Users size={16}/>Household</button></div>
   <div className="sw-finance-metric-grid">{model.metrics.map(metric=><div className="sw-finance-metric" key={metric.label}><small>{metric.label}</small><strong>{knownMoney(metric.value)}</strong><span>{metric.detail}</span></div>)}</div>
   <FinanceQuickActions onAdd={onAdd}/>
   <div className="sw-finance-overview-columns">
     <SchedulePanel model={model} onEdit={onEdit}/>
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
 const page=usePage(rows,useRowsPerPage(4,8,4,5),category);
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
export function FinancePlanRows({comparison,onEdit}){
 const [view,setView]=useState(()=>comparison.review.length?"review":"compare");
 const rows=view==="review"?comparison.review:comparison.priority,page=usePage(rows,useRowsPerPage(4,8,4,3),view);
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
