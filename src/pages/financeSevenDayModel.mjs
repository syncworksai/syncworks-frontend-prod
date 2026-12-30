// Read-only seven-day personal cash review. Nothing is inferred from cadence,
// a past date, household totals or a recorded balance. Amounts may be incomplete.
import {knownAmount,dateKey,addCalendarDays,localYmd,calendarRowCategory} from "./financeOverviewModel.mjs";
const list=v=>Array.isArray(v)?v:[];
const cents=v=>{const n=knownAmount(v);return n!==null&&Math.abs(n)<=Number.MAX_SAFE_INTEGER/100?Math.round(n*100):null;};
const nonnegative=v=>{const c=cents(v);return c===null||c<0?null:c/100;};
const sumKnown=rows=>{const amounts=rows.map(r=>cents(r.amount)).filter(v=>v!==null);return amounts.length?amounts.reduce((a,b)=>a+b,0)/100:null;};
const essential=new Set(["HOUSING","MORTGAGE","UTILITIES","PHONE","INTERNET","INSURANCE","VEHICLE","TRANSPORTATION","GROCERIES","CHILDCARE","HEALTH"]);
const id=v=>typeof v==="number"||typeof v==="string"?String(v).trim():"";
function kind(row){
 if(row.type==="DEBT"){
  if(["MORTGAGE","AUTO_LOAN"].includes(row.category))return "Essential housing / transport";
  return "Debt minimum / payment";
 }
 if(essential.has(row.category))return "Essential to review";
 if(row.category==="DEBT")return "Debt minimum / payment";
 return "Other listed expense";
}
function linkedAccount(row){return id(row.type==="DEBT"?row.item?.account:row.item?.linked_account);}
const ordered=(rows)=>rows.sort((a,b)=> (a.date||"9999-12-31").localeCompare(b.date||"9999-12-31")||a.name.localeCompare(b.name));
export function buildSevenDayCashReview(model={},today=dateKey(model.today)||localYmd()){
 const start=dateKey(today)||localYmd(),end=addCalendarDays(start,6);
 const scheduled=[],arrears=[],review=[],income=[],incomeReview=[],cashRows=[],laterIncome=[];
 const paymentRows=[...list(model.scheduled),...list(model.review),...list(model.paidRows)];
 // A linked bill and liability (or multiple linked bills) may be the same
 // scheduled payment. Keep each for review; do not add them twice.
 const linked=new Map();
 for(const row of paymentRows){
  if(row.markedPaid||row.reason)continue;
  const key=linkedAccount(row);if(!key)continue;
  linked.set(key,[...(linked.get(key)||[]),row.id]);
 }
 const seen=new Set();
 for(const row of paymentRows){
  if(!row||seen.has(row.id))continue;seen.add(row.id);
  const date=dateKey(row.date),amount=nonnegative(row.amount),recordedArrears=nonnegative(row.item?.past_due_amount??row.item?.metadata?.past_due_amount);
  const overlaps=(linked.get(linkedAccount(row))||[]).length>1;
  const item={id:row.id,name:row.name,type:row.type,item:row.item,date,amount,group:kind(row),category:calendarRowCategory(row),detail:""};
  if(row.reason){review.push({...item,detail:row.reason});continue;}
  if(row.markedPaid){
   if(recordedArrears!==null&&recordedArrears>0)review.push({...item,amount:recordedArrears,detail:"Paid flag conflicts with recorded arrears — verify"});
   continue;
  }
  if(overlaps){review.push({...item,detail:"Possible linked-account payment overlap — verify before counting"});continue;}
  if(recordedArrears!==null&&recordedArrears>0){
   // Scheduled amount can include arrears. Do not also count it as upcoming.
   arrears.push({...item,amount:recordedArrears,detail:"Recorded arrears — verify amount and payment status"});continue;
  }
  if(!date||date<start){
   review.push({...item,detail:date?"Past date — verify, not confirmed overdue":"Date not recorded"});continue;
  }
  if(date>end)continue;
  if(amount===null){review.push({...item,detail:"Due within seven days — amount not recorded"});continue;}
  scheduled.push({...item,detail:"Recorded due date — verify before paying"});
 }
 for(const row of list(model.inventory)){
  if(row.type==="INCOME"){
   const date=dateKey(row.item?.next_income_date),amount=nonnegative(row.amount);
   const item={id:row.id,name:row.name,type:row.type,item:row.item,date,amount,group:"Expected income",category:"Income",detail:""};
   if(!date||date<start){incomeReview.push({...item,detail:date?"Past deposit date — not confirmed received":"Expected deposit date not recorded"});continue;}
   if(date>end){laterIncome.push(item);continue;}
   if(amount===null){incomeReview.push({...item,detail:"Expected amount not recorded"});continue;}
   income.push({...item,detail:"Expected only — not received or available"});
  }else if(row.type==="ACCOUNT"&&["CHECKING","SAVINGS"].includes(row.item?.kind)){
   // Credit limits/HELOC availability, investments, and partner totals aren't cash.
   // Currency missing or not USD is not safely aggregatable.
   const usd=row.item?.currency==="USD";
   cashRows.push({id:row.id,name:row.name,type:row.type,item:row.item,group:"Recorded cash",category:row.item.kind==="SAVINGS"?"Savings":"Checking",date:null,amount:usd&&cents(row.item.current_balance)!==null?cents(row.item.current_balance)/100:null,available:usd&&cents(row.item.available_balance)!==null?cents(row.item.available_balance)/100:null,detail:usd?"Recorded only — check pending debits and actual available balance":"Currency not verified as USD"});
  }
 }
 const due=ordered(scheduled),overdue=ordered(arrears),needsReview=ordered(review),expected=ordered(income),incomeChecks=ordered(incomeReview);
 return {start,end,due,overdue,needsReview,expected,incomeChecks,cashRows,nextOutside:ordered(laterIncome)[0]||null,
   totals:{due:sumKnown(due),arrears:sumKnown(overdue),expected:sumKnown(expected),recordedCash:sumKnown(cashRows),recordedAvailable:sumKnown(cashRows.map(r=>({...r,amount:r.available})))},
   cashUnknown:cashRows.filter(r=>r.amount===null).length,availableUnknown:cashRows.filter(r=>r.available===null).length,
   essentialsDue:due.filter(r=>r.group.startsWith("Essential")).length};
}
