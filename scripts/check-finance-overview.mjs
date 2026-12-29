import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildFinanceOverview,knownAmount,knownMoney,dateKey,planComparison,calendarWeek,addCalendarDays,calendarDateEntries,calendarRowCategory} from "../src/pages/financeOverviewModel.mjs";
const today="2027-02-01";
const liabilities=[
 {id:1,name:"Test mortgage",kind:"MORTGAGE",outstanding_balance:"25000",minimum_payment:"200",apr:"5",next_payment_date:"2027-02-03"},
 {id:2,name:"Test car",kind:"AUTO_LOAN",outstanding_balance:"5000",minimum_payment:"50",apr:"7",next_payment_date:"2027-01-25"},
 {id:3,name:"Test card",kind:"CREDIT_CARD",outstanding_balance:"1234",minimum_payment:null,apr:null,next_payment_date:null},
 {id:4,name:"Closed fixture",kind:"CREDIT_CARD",outstanding_balance:"100",minimum_payment:"0",apr:"30",metadata:{account_status:"CLOSED"}},
 {id:5,name:"Test disputed record",kind:"CREDIT_CARD",outstanding_balance:"200",minimum_payment:"30",apr:"35",next_payment_date:"2027-01-30"},
 {id:6,name:"Paid fixture",kind:"CREDIT_CARD",outstanding_balance:"700",minimum_payment:"25",apr:"20",metadata:{paid_this_cycle:true},next_payment_date:"2027-01-30"},
 {id:7,name:"Recorded arrears",kind:"OTHER",outstanding_balance:"0.01",minimum_payment:"0",apr:"5",past_due_amount:"5",next_payment_date:"2027-02-10"},
 {id:8,name:"Unverified balance",kind:"OTHER",outstanding_balance:null,minimum_payment:"10",apr:"5"},
];
const fixture={today,accounts:[{id:1,kind:"CHECKING",current_balance:"10"},{id:2,kind:"SAVINGS",current_balance:null},{id:3,kind:"CREDIT_CARD",current_balance:"99999"},{id:4,kind:"INVESTMENT",current_balance:"77777"}],incomeSources:[{id:10,name:"Expected pay",amount:"500",next_income_date:"2027-02-02",active:true}],obligations:[{id:2,name:"Bill fixture",expected_amount:"31",next_due_date:"2027-02-01"},{id:3,name:"Unknown amount",expected_amount:null,next_due_date:"2027-02-07"},{id:4,name:"No date",expected_amount:"0",next_due_date:"2027-02-31"},{id:6,name:"Mortgage bill fixture",category:"MORTGAGE",expected_amount:"125"}],liabilities,planned:{expected_income:"500",expected_outflow:"300",expected_bills:"31"},credit:{utilization_percent:48.1}};
test("recorded cash excludes cards and investments, missing data is never represented as confirmed zero",()=>{
 const empty=buildFinanceOverview({today,planned:{expected_income:0,expected_outflow:0}});
 assert.ok(empty.metrics.every(m=>m.value===null));
 assert.equal(knownMoney(null),"Not recorded");
 assert.equal(knownMoney("0"),"$0.00");
 assert.equal(knownAmount(" "),null);assert.equal(knownAmount(false),null);
 assert.equal(dateKey("2027-02-31"),null);
 const m=buildFinanceOverview(fixture);
 assert.equal(m.metrics[0].value,10);
 assert.equal(m.metrics[1].value,500);
 assert.equal(m.metrics[2].value,300);
 assert.equal(m.categories.find(c=>c.key==="MORTGAGE").value,25000);
 assert.equal(m.categories.find(c=>c.key==="MORTGAGE").count,2);
 assert.equal(m.categories.find(c=>c.key==="MORTGAGE").expenseCount,1);
 assert.equal(m.categories.find(c=>c.key==="CREDIT_CARD").count,4);
 assert.equal(m.creditUtilization,48.1);
 assert.equal(m.nextIncome.amount,500);
 assert.equal(m.household,null);
 assert.equal(m.inventory.length,16);
});
test("pay date review separates scheduled, passed date not confirmed overdue, explicit arrears, unknown, closed and paid",()=>{
 const m=buildFinanceOverview(fixture);
 assert.deepEqual(m.scheduled.map(r=>r.name),["Bill fixture","Test mortgage"]);
 assert.ok(m.review.some(r=>r.name==="Test car"&&r.label==="Past date · verify"));
 assert.ok(m.review.some(r=>r.name==="Recorded arrears"&&r.label.includes("Recorded arrears")));
 assert.ok(m.review.some(r=>r.name==="Unknown amount"&&r.amount===null));
 assert.ok(m.review.some(r=>r.name==="No date"&&r.date===null&&r.amount===0));
 assert.ok(m.review.some(r=>r.name==="Closed fixture"&&r.reason.includes("Closed")));
 assert.ok(m.review.some(r=>r.name==="Test disputed record"&&r.reason.includes("Disputed")));
 assert.deepEqual(m.paidRows.map(r=>r.name),["Paid fixture"]);
});
test("household summary remains separate and never fills a personal amount",()=>{
 const m=buildFinanceOverview({...fixture,householdFinance:{household:{name:"Fictional home"},summary:{active_members:2,shared_summary_members:1,visible_total_debt:"777777"},members:[{is_self:true,summary:{total_debt:"100"}},{is_self:false,summary:null}]}});
 assert.equal(m.metrics[0].value,10);
 assert.equal(m.household.hasOtherVisible,false);
 assert.equal(m.household.summaryMembers,1);
 const shared=buildFinanceOverview({...fixture,householdFinance:{household:{name:"Fictional home"},summary:{active_members:2,shared_summary_members:2},members:[{is_self:true,summary:{}},{is_self:false,summary:{total_debt:0}}]}});
 assert.equal(shared.household.hasOtherVisible,true);
});
test("frontend rejects stale unsafe payoff targets before backend upgrade",()=>{
 const stalePlan={first_target:{id:5,name:"Test disputed record"},priority:liabilities.map(item=>({id:item.id,name:item.name,balance:item.outstanding_balance,rank:1})),missing_data:[]};
 const compared=planComparison(stalePlan,liabilities);
 assert.equal(compared.first,null);assert.equal(compared.comparisonIncomplete,true);
 assert.deepEqual(compared.priority.map(r=>r.id),[1,2,6,7]);
 assert.deepEqual(compared.review.map(r=>r.id),[3,4,5,8]);
 const safeOnly=planComparison({first_target:{id:1,name:"Test mortgage"},priority:[{id:1,name:"Test mortgage"}]},[liabilities[0]]);
 assert.equal(safeOnly.first.id,1);
});
test("actual personal Finance route integrates compact read-only components, preserves operations",()=>{
 const source=readFileSync("src/pages/CustomerFinanceBase.jsx","utf8"),ui=readFileSync("src/pages/FinanceOverviewCompact.jsx","utf8"),css=readFileSync("src/pages/FinanceOverviewCompact.css","utf8");
 for(const key of ["FinanceOverview model={overviewModel}","FinanceInventory model={overviewModel}","FinancePlanRows comparison={comparison}","HouseholdFinanceOverview finance={householdFinance}","FinanceQuickActions onAdd={quickAdd}","const currentTarget=comparison.first"])assert.ok(source.includes(key),key);
 for(const label of ["Add finance record","Edit debt","Edit financial record","Match accounts","Import debt list","Bank connections","Recent transactions"])assert.ok(source.includes('<FinanceFormDrawer label="'+label+'"'),label);
 assert.match(source,/if \(!hasFinanceAccess\) return/);
 assert.doesNotMatch(ui,/api\.|createPayment|transferFunds|navigator\.share/);
 assert.match(ui,/A passed date alone does not prove an unpaid balance/);
 assert.match(css,/sw-finance-overview-columns/);assert.match(css,/@media\(max-width:767px\)/);
});

test("calendar dates remain read-only, consistent across month boundaries, and retain categories and status",()=>{
 const m=buildFinanceOverview(fixture);
 assert.deepEqual(calendarWeek("2027-02-01"),["2027-01-31","2027-02-01","2027-02-02","2027-02-03","2027-02-04","2027-02-05","2027-02-06"]);
 assert.equal(addCalendarDays("2027-01-01",-1),"2026-12-31");
 assert.equal(addCalendarDays("invalid",1),null);
 assert.deepEqual(calendarDateEntries(m,"2027-01-25").map(r=>[r.calendarStatus,calendarRowCategory(r)]),[["review","Car loan"]]);
 assert.deepEqual(calendarDateEntries(m,"2027-02-03").map(r=>[r.calendarStatus,calendarRowCategory(r)]),[["scheduled","Mortgage"]]);
 assert.equal(calendarDateEntries(m,"2027-01-30").find(r=>r.name==="Paid fixture")?.calendarStatus,"paid");
 assert.equal(calendarDateEntries(m,null).length,0);
 assert.ok(m.review.some(r=>r.date===null));
 assert.equal(m.today,today);
});
