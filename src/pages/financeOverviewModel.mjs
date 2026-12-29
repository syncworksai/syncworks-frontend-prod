// Pure read-only display helpers. Missing values never become confirmed zero.
export const knownAmount=value=>{
 if(value===null||value===undefined||typeof value==="boolean"||!["number","string"].includes(typeof value)||String(value).trim()==="")return null;
 const n=Number(value);return Number.isFinite(n)?n:null;
};
export const knownMoney=value=>knownAmount(value)===null?"Not recorded":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(knownAmount(value));
const list=value=>Array.isArray(value)?value:[];
const sumKnown=values=>{const found=values.map(knownAmount).filter(v=>v!==null);return found.length?found.reduce((a,b)=>a+b,0):null;};
const countUnknown=values=>values.filter(v=>knownAmount(v)===null).length;
export function localYmd(now=new Date()){
 return [String(now.getFullYear()),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
}
export function dateKey(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+"T12:00:00Z");return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===value?value:null;
}
export function readableDate(value){
 const date=dateKey(value);if(!date)return "Date not recorded";
 return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
}
export function debtReviewReason(item={}){
 const meta=item.metadata||{},status=String(meta.account_status||item.account_status||"").trim().toUpperCase();
 if(item.review_reason)return String(item.review_reason);
 if(meta.disputed===true||["DISPUTED","OPEN","PENDING","UNDER_INVESTIGATION"].includes(String(meta.dispute_status||"").toUpperCase())||status==="DISPUTED"||/\bdisputed\b/i.test(item.name||""))return "Disputed · verify resolution";
 if(status==="CLOSED")return "Closed · verify balance";
 if(["COLLECTION","COLLECTIONS"].includes(status))return "Collection · verify obligation";
 return "";
}
const typeLabels={MORTGAGE:"Mortgages",AUTO_LOAN:"Car loans",CREDIT_CARD:"Credit cards",OTHER:"Other debts"};
const debtCategory=item=>["MORTGAGE","AUTO_LOAN","CREDIT_CARD"].includes(item.kind)?item.kind:"OTHER";
const active=item=>item?.active!==false;
const billValue=item=>knownAmount(item.expected_amount);
const debtMinimum=item=>knownAmount(item.next_payment_amount)??knownAmount(item.minimum_payment);
const arrears=item=>knownAmount(item.past_due_amount??item.metadata?.past_due_amount);
const label=(item,date,today,amount,reason)=>reason||(
 (arrears(item)??0)>0?"Recorded arrears "+knownMoney(arrears(item))+" · verify":
 (item.metadata?.paid_this_cycle===true||item.paid_this_cycle===true)?"Marked paid · verify cycle":!date?"Date not recorded":date<today?"Past date · verify":amount===null?"Amount not recorded":"Scheduled · verify");
const paid=item=>item.metadata?.paid_this_cycle===true||item.paid_this_cycle===true;
function scheduleRow(item,type,today){
 const isDebt=type==="DEBT",amount=isDebt?debtMinimum(item):billValue(item),date=dateKey(isDebt?item.next_payment_date:item.next_due_date);
 const reason=isDebt?debtReviewReason(item):"";
 return {id:type+"-"+item.id,name:String(item.name||"Unnamed record"),type,category:isDebt?debtCategory(item):String(item.category||"BILL"),
  amount,date,reason,label:label(item,date,today,amount,reason),item,
  review:!!reason||(arrears(item)??0)>0||(!paid(item)&&(!date||date<today||amount===null)),markedPaid:paid(item)};
}
export function buildFinanceOverview({accounts,liabilities,obligations,incomeSources,planned,householdFinance,credit,today=localYmd()}={}){
 const allAccounts=list(accounts).filter(item=>!item.is_hidden),cash=allAccounts.filter(item=>["CHECKING","SAVINGS"].includes(item.kind));
 const debts=list(liabilities),bills=list(obligations).filter(active),income=list(incomeSources).filter(active);
 const rows=[...bills.map(item=>scheduleRow(item,"BILL",today)),...debts.filter(item=>knownAmount(item.outstanding_balance)!==0).map(item=>scheduleRow(item,"DEBT",today))];
 const ordered=rows.sort((a,b)=> (a.date||"9999-12-31").localeCompare(b.date||"9999-12-31")||a.name.localeCompare(b.name));
 const scheduled=ordered.filter(item=>!item.review&&!item.markedPaid),review=ordered.filter(item=>item.review),paidRows=ordered.filter(item=>item.markedPaid&&!item.review);
 const nextIncome=income.map(item=>({name:String(item.name||"Income"),date:dateKey(item.next_income_date),amount:knownAmount(item.amount)}))
  .filter(item=>item.date&&item.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0]||null;
 const metrics=[
   {label:"Recorded cash",value:sumKnown(cash.map(item=>item.current_balance)),detail:cash.length?cash.length+" accounts · "+countUnknown(cash.map(item=>item.current_balance))+" unknown":"No cash balances recorded"},
   {label:"Planned inflow",value:income.some(i=>knownAmount(i.amount)!==null)?knownAmount(planned?.expected_income):null,detail:income.length?income.length+" sources · estimate":"Add income sources"},
   {label:"Listed outflow",value:bills.some(i=>billValue(i)!==null)||debts.some(i=>debtMinimum(i)!==null)?knownAmount(planned?.expected_outflow):null,detail:"Monthly estimates · verify gaps / overlap"},
   {label:"Recorded debt",value:sumKnown(debts.map(item=>item.outstanding_balance)),detail:debts.length?debts.length+" records · "+countUnknown(debts.map(item=>item.outstanding_balance))+" unknown":"No debt balances recorded"},
 ];
 const categories=Object.entries(typeLabels).map(([key,name])=>{
   const debtRows=debts.filter(item=>debtCategory(item)===key);
   const expenseRows=bills.filter(item=>key==="MORTGAGE"&&item.category==="MORTGAGE"||key==="AUTO_LOAN"&&item.category==="VEHICLE");
   return {key,name,count:debtRows.length+expenseRows.length,value:sumKnown(debtRows.map(row=>row.outstanding_balance)),
     unknown:countUnknown(debtRows.map(row=>row.outstanding_balance)),label:"Recorded loan balance",expenseCount:expenseRows.length};
 });

 categories.push({key:"CASH",name:"Cash / income",count:cash.length+income.length,value:metrics[0].value,unknown:countUnknown(cash.map(i=>i.current_balance)),label:"Recorded cash"});
 categories.push({key:"BILLS",name:"Recurring bills",count:bills.length,value:bills.some(item=>billValue(item)!==null)?knownAmount(planned?.expected_bills):null,unknown:countUnknown(bills.map(billValue)),label:"Listed monthly bill plan"});
 const inventory=[
  ...income.map(item=>({id:"INCOME-"+item.id,name:String(item.name||"Income"),type:"INCOME",category:"INCOME",amount:knownAmount(item.amount),detail:[item.cadence,readableDate(item.next_income_date)].filter(Boolean).join(" · "),item})),
  ...ordered,
  ...debts.filter(item=>knownAmount(item.outstanding_balance)===0).map(item=>scheduleRow(item,"DEBT",today)),
  ...allAccounts.filter(item=>item.kind!=="CREDIT_CARD").map(item=>({id:"ACCOUNT-"+item.id,name:String(item.name||"Account"),type:"ACCOUNT",category:"CASH",amount:knownAmount(item.current_balance),detail:item.is_manual?"Manual balance":"Recorded balance",item})),
 ];
 const household=householdFinance?.household&&householdFinance?.summary&&Array.isArray(householdFinance.members)?{
   name:String(householdFinance.household.name||"Household"),
   activeMembers:householdFinance.summary.active_members??null,
   summaryMembers:householdFinance.summary.shared_summary_members??null,
   hasOtherVisible:householdFinance.members.some(member=>!member.is_self&&member.summary&&Object.keys(member.summary).length>0),
 }:null;
 return {today,metrics,categories,scheduled,review,paidRows,inventory,nextIncome,household,creditUtilization:knownAmount(credit?.utilization_percent),counts:{unknownDates:rows.filter(r=>!r.date&&!r.reason).length,unknownAmounts:rows.filter(r=>r.amount===null&&!r.reason).length,passedDates:rows.filter(r=>r.date&&r.date<today&&!r.markedPaid&&!r.reason).length}};
}
export function planComparison(plan={},liabilities=[]){
 const rows=list(liabilities),lookup=new Map(rows.map(item=>[String(item.id),item]));
 const review=list(plan.review_only).filter(item=>item&&item.id!==undefined);
 const knownReview=new Set(review.map(item=>String(item.id)));
 const incomplete=rows.some(item=>knownAmount(item.outstanding_balance)===null&&!debtReviewReason(item)||
   knownAmount(item.outstanding_balance)>0&&!debtReviewReason(item)&&(knownAmount(item.apr??item.interest_rate)===null||knownAmount(item.minimum_payment??item.next_payment_amount)===null));
 for(const item of rows){
   const reason=debtReviewReason(item)||(
    knownAmount(item.outstanding_balance)===null?"Balance not recorded":
    knownAmount(item.outstanding_balance)>0&&(knownAmount(item.apr??item.interest_rate)===null||knownAmount(item.minimum_payment??item.next_payment_amount)===null)?"APR or minimum not recorded":"");
   if(reason&&!knownReview.has(String(item.id))&&knownAmount(item.outstanding_balance)!==0){
     review.push({...item,balance:knownAmount(item.outstanding_balance),review_reason:reason});
     knownReview.add(String(item.id));
   }
 }
 const eligible=item=>{
   const current=lookup.get(String(item?.id));
   return !!current&&!knownReview.has(String(item.id))&&!debtReviewReason(item)&&!debtReviewReason(current)&&knownAmount(current.outstanding_balance)>0&&knownAmount(current.apr??current.interest_rate)!==null&&knownAmount(current.minimum_payment??current.next_payment_amount)!==null;
 };
 const priority=list(plan.priority).filter(eligible).map((item,index)=>({...item,rank:index+1}));
 const first= !incomplete&&!plan.comparison_incomplete&&eligible(plan.first_target)?plan.first_target:null;
 return {priority,review,first,comparisonIncomplete:incomplete||plan.comparison_incomplete===true};
}

/* Read-only calendar dates use UTC arithmetic on recorded YYYY-MM-DD values,
 * avoiding local-time/DST shifts and never creating a payment record. */
export function addCalendarDays(value,amount){
 const key=dateKey(value);if(!key||!Number.isInteger(amount))return null;
 const day=new Date(key+"T12:00:00Z");day.setUTCDate(day.getUTCDate()+amount);
 return day.toISOString().slice(0,10);
}
export function calendarWeek(value){
 const key=dateKey(value);if(!key)return [];
 const weekday=new Date(key+"T12:00:00Z").getUTCDay();
 const first=addCalendarDays(key,-weekday);
 return Array.from({length:7},(_,i)=>addCalendarDays(first,i));
}
export function calendarRowCategory(row){
 if(row.type==="DEBT")return ({CREDIT_CARD:"Credit card",AUTO_LOAN:"Car loan",MORTGAGE:"Mortgage",OTHER:"Other debt"})[row.category]||"Other debt";
 if(row.category==="MORTGAGE")return "Mortgage bill";
 if(row.category==="VEHICLE")return "Car / vehicle bill";
 const category=String(row.category||"").replaceAll("_"," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
 return !category||category==="Bill"?"Bill":category+" bill";
}
export function calendarDateEntries(model,date){
 const key=dateKey(date);if(!key)return [];
 return [["review",model.review],["scheduled",model.scheduled],["paid",model.paidRows]].flatMap(([status,rows])=>list(rows).filter(row=>row.date===key).map(row=>({...row,calendarStatus:status})));
}
