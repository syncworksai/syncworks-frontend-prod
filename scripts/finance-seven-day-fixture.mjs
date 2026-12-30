import {buildFinanceOverview} from "../src/pages/financeOverviewModel.mjs";
export const sevenFixture=buildFinanceOverview({
 today:"2026-12-29",
 accounts:[
  {id:1,name:"Synthetic checking",kind:"CHECKING",currency:"USD",current_balance:"325.11",available_balance:"150.00"},
  {id:2,name:"Synthetic savings",kind:"SAVINGS",currency:"USD",current_balance:"75.00",available_balance:null},
  {id:3,name:"Synthetic HELOC",kind:"OTHER",currency:"USD",current_balance:"1000",available_balance:"9999"},
  {id:4,name:"Non-USD cash",kind:"CHECKING",currency:"CAD",current_balance:"900"},
  {id:5,name:"Unknown cash",kind:"CHECKING",currency:"USD",current_balance:null},
  {id:6,name:"Hidden cash",kind:"CHECKING",currency:"USD",current_balance:"9999",is_hidden:true},
 ],
 liabilities:[
  {id:10,name:"Mortgage due",kind:"MORTGAGE",outstanding_balance:"25000",next_payment_amount:"200",next_payment_date:"2026-12-31"},
  {id:11,name:"Card minimum",kind:"CREDIT_CARD",outstanding_balance:"1000",minimum_payment:"40",next_payment_date:"2027-01-04"},
  {id:12,name:"Explicit arrears",kind:"CREDIT_CARD",outstanding_balance:"1000",minimum_payment:"50",next_payment_date:"2027-01-02",metadata:{past_due_amount:"35"}},
  {id:13,name:"Stale statement",kind:"CREDIT_CARD",outstanding_balance:"1000",minimum_payment:"70",next_payment_date:"2026-12-24"},
  {id:14,name:"Disputed debt",kind:"CREDIT_CARD",outstanding_balance:"5000",minimum_payment:"100",next_payment_date:"2027-01-02",metadata:{disputed:true}},
  {id:15,name:"Paid this cycle",kind:"CREDIT_CARD",outstanding_balance:"100",minimum_payment:"30",next_payment_date:"2027-01-03",metadata:{paid_this_cycle:true}},
  {id:16,name:"Linked liability",kind:"AUTO_LOAN",account:70,outstanding_balance:"500",minimum_payment:"65",next_payment_date:"2027-01-01"},
  {id:17,name:"Conflicting status",kind:"CREDIT_CARD",outstanding_balance:"100",minimum_payment:"15",next_payment_date:"2027-01-01",metadata:{paid_this_cycle:true,past_due_amount:"20"}},
 ],
 obligations:[
  {id:20,name:"Groceries due",category:"GROCERIES",expected_amount:"80.25",next_due_date:"2026-12-29"},
  {id:21,name:"Insurance amount missing",category:"INSURANCE",expected_amount:null,next_due_date:"2027-01-01"},
  {id:22,name:"Fuel without date",category:"TRANSPORTATION",expected_amount:"40",next_due_date:null},
  {id:23,name:"After window",category:"UTILITIES",expected_amount:"60",next_due_date:"2027-01-05"},
  {id:24,name:"Linked vehicle bill",category:"VEHICLE",linked_account:70,expected_amount:"65",next_due_date:"2027-01-01"},
  {id:25,name:"Inactive bill",category:"OTHER",expected_amount:"9999",next_due_date:"2027-01-01",active:false},
  {id:26,name:"Negative correction",category:"OTHER",expected_amount:"-5",next_due_date:"2027-01-01"},
 ],
 incomeSources:[
  {id:31,name:"Expected payroll",amount:"500",cadence:"BIWEEKLY",next_income_date:"2027-01-02"},
  {id:32,name:"Future deposit",amount:"1000",next_income_date:"2027-01-06"},
  {id:33,name:"Past income date",amount:"1000",next_income_date:"2026-12-24"},
  {id:34,name:"Missing income date",amount:"1000"},
  {id:35,name:"Missing income amount",amount:null,next_income_date:"2027-01-03"},
 ],
 householdFinance:{household:{name:"Synthetic household"},summary:{active_members:2,shared_summary_members:2,visible_available_cash:"555555"},members:[{is_self:false,display_name:"Partner PRIVATE",summary:{cash:"555555"}}]}
});
