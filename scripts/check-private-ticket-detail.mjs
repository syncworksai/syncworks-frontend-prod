import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifiedTicketReceipt,ticketReadError,latestRecordedTicketEvent,providerDirectWorkAvailable,providerStartTab} from "../src/pages/ticketDetailRead.mjs";
import {boundedHomeRead} from "../src/components/customer/mobileHomeReads.mjs";
const permissions={is_customer:true,is_business_actor:false,can_manage:false,can_field_work:false};
const verified={id:19,customer:1,status:"SCHEDULED",workflow:{permissions}};
test("customer detail fails closed on other ticket, other account, malformed or provider receipt",()=>{
 assert.equal(verifiedTicketReceipt(verified,19,1,true),true);
 for(const row of [{...verified,id:20},{...verified,customer:2},{...verified,status:null},{...verified,workflow:null},{...verified,workflow:{permissions:{...permissions,is_business_actor:true}}}])assert.equal(verifiedTicketReceipt(row,19,1,true),false);
 assert.equal(verifiedTicketReceipt(verified,19,2,true),false);
 assert.equal(verifiedTicketReceipt({id:19,status:"NEW"},19,2,false),true);
});
test("last recorded event uses only valid existing lifecycle timestamps",()=>{
 assert.equal(latestRecordedTicketEvent({created_at:"2026-12-01T00:00:00Z",accepted_at:"2026-12-03T00:00:00Z",updated_at:"2026-12-29T00:00:00Z",scheduled_at:"bad"}),"2026-12-03T00:00:00Z");
 assert.equal(latestRecordedTicketEvent({}),null);
});
test("bounded ticket read rejects a nonsettling request and does not retry denied access",async()=>{
 let calls=0;await assert.rejects(boundedHomeRead(()=>{calls++;return new Promise(()=>{})},{attemptMs:5,retry:false}),/took too long/);assert.equal(calls,1);
 calls=0;await assert.rejects(boundedHomeRead(()=>{calls++;throw {response:{status:403}};},{attemptMs:20,retry:false}));assert.equal(calls,1);
 assert.match(ticketReadError({response:{status:404}}),/not available/);
});
test("detail and list use personal scope and token guard; unverified ticket does not mount panels",()=>{
 const file=readFileSync("src/pages/TicketDetail.jsx","utf8"),list=readFileSync("src/pages/CustomerTickets.jsx","utf8"),client=readFileSync("src/api/client.js","utf8"),css=readFileSync("src/pages/TicketDetailCockpit.css","utf8");
 assert.match(file,/params=isCustomer\?\{scope:"customer"\}/);
 assert.match(file,/expectedAuthToken:token/);
 assert.match(file,/verifiedTicketReceipt\(t.data,id,owner,isCustomer\)/);
 assert.match(file,/readController.current\?\.abort\(\)/);
 assert.match(file,/!ticket \? \(/);
 assert.match(file,/ticket&&!phone&&<TicketCommandCenter/);
 assert.match(file,/!isCustomer&&workflowDrawerOpen/);
 assert.match(list,/title = "My Requests"/);
 assert.ok(client.includes('^\\/tickets(?:\\/\\d+)?\\/?$'));
 assert.match(css,/inset:var\(--ticket-top,115px\) 0 var\(--ticket-bottom,84px\)/);
});

import {customerTicketProgress} from "../src/components/tickets/customerTicketProgress.mjs";
test("canonical quote, closed, payment and unknown phases never imply false milestones",()=>{
 for(const [status,label] of [["NEEDS_QUOTE","Quote needed"],["QUOTED","Quote ready"],["QUOTE_REJECTED","Quote revision needed"],["APPROVED","Quote approved"]]){
   const progress=customerTicketProgress({status,created_at:"2026-12-01T00:00:00Z",workflow:{status,phase_label:label}});
   assert.equal(progress.phase,label);
   assert.equal(progress.stages.some(row=>row.state==="current"),false);
   assert.equal(progress.stages.find(row=>row.key==="REQUESTED").state,"complete");
 }
 const closed=customerTicketProgress({status:"CLOSED",closed_at:"2026-12-01T00:00:00Z"});
 assert.equal(closed.phase,"Request closed");
 assert.equal(closed.stages.find(row=>row.key==="PAID").state,"upcoming");
 assert.equal(closed.stages.find(row=>row.key==="PAID").time,"");
 const paidBeforeClose=customerTicketProgress({status:"CLOSED",paid_at:"2026-10-01T00:00:00Z",closed_at:"2026-12-01T00:00:00Z"});
 assert.equal(paidBeforeClose.stages.find(row=>row.key==="PAID").state,"complete");
 const unknown=customerTicketProgress({status:"SURPRISE",workflow:{status:"SURPRISE",phase_label:"Paid"},created_at:"bad"});
 assert.equal(unknown.phase,"Status not recognized");
 assert.equal(unknown.stages.some(row=>row.state==="current"||row.state==="complete"),false);
 const paid=customerTicketProgress({status:"PAID",workflow:{status:"PAID",phase_label:"Payment received"}});
 assert.equal(paid.phase,"Payment received");
 assert.equal(paid.stages.find(row=>row.key==="PAID").state,"current");
 const payable=customerTicketProgress({status:"COMPLETED",completed_at:"2026-12-01T00:00:00Z",workflow:{status:"COMPLETED",phase:"PAYMENT",phase_label:"Payment due"}});
 assert.equal(payable.phase,"Payment due");
 assert.equal(payable.stages.find(row=>row.key==="INVOICED").state,"current");
 assert.equal(payable.stages.find(row=>row.key==="PAID").state,"upcoming");
});

test("mobile requests pagination reaches every loaded request without inflating totals",async()=>{
 const {requestPageSize,requestPage}=await import("../src/pages/customerRequestPagination.mjs");
 const rows=Array.from({length:12},(_,i)=>({id:i+1}));
 for(const [height,size] of [[196,1],[295,2],[472,3],[560,3],[0,1]]){
  assert.equal(requestPageSize(height),size);
  let result=[];for(let i=0;i<requestPage(rows,0,size).pageCount;i++)result.push(...requestPage(rows,i,size).rows);
  assert.deepEqual(result,rows);assert.equal(requestPage(rows,999,size).rows.at(-1).id,12);
 }
 assert.deepEqual(requestPage([],999,2),{pageCount:1,currentPage:0,first:0,rows:[]});
 const list=readFileSync("src/pages/CustomerTickets.jsx","utf8");
 assert.match(list,/currentRows\.map/);assert.match(list,/filtered\.map/);assert.match(list,/\[owner,q,status,pageSize\]/);
 assert.match(list,/params:\{scope:"customer"\},expectedAuthToken:token/);
 assert.match(list,/partial\?" loaded \(more may exist\)"/);
});

test("ticket Inbox uses loaded receipt pages and keeps unknown counts unknown",async()=>{
 const {inboxListCounts,inboxPageSize}=await import("../src/pages/inboxListPagination.mjs");
 assert.deepEqual(inboxListCounts({count:250,unread_total:12},12),{matches:250,unread:12});
 assert.deepEqual(inboxListCounts({count:2,unread_total:"3"},12),{matches:null,unread:null});
 assert.deepEqual(inboxListCounts({},0),{matches:null,unread:null});
 assert.equal(inboxPageSize(253),2);assert.equal(inboxPageSize(339),3);assert.equal(inboxPageSize(118),1);
 const inbox=readFileSync("src/pages/InboxPage.jsx","utf8");
 assert.match(inbox,/\(phone\?pageRows:threads\)\.map/);assert.match(inbox,/in loaded list/);assert.match(inbox,/matching conversations loaded/);
 assert.match(inbox,/onClick=\{\(\)=>setListPage\(currentPage\+1\)\}/);
 assert.match(inbox,/Merely opening Inbox must not open\/mark-read/);
});


test("starting accepted marketplace work stays on overview; direct tickets retain work notes",()=>{
 for(const status of ["NEW","ACCEPTED","IN_PROGRESS","COMPLETED"]){
  const marketplace={id:9,status,is_marketplace:true,assigned_business_id:status==="NEW"?null:2};
  const direct={...marketplace,is_marketplace:false};
  assert.equal(providerDirectWorkAvailable(marketplace),false);
  assert.equal(providerStartTab(marketplace),"overview");
  assert.equal(providerDirectWorkAvailable(direct),true);
  assert.equal(providerStartTab(direct),"work");
 }
 assert.equal(providerStartTab(null),"overview");
 const source=readFileSync("src/pages/TicketDetail.jsx","utf8");
 assert.match(source,/setActiveTab\(providerStartTab\(ticket\)\)/);
 assert.match(source,/directWorkAvailable\?\[\{ key: "work"/);
 assert.match(source,/directWorkAvailable\?\[\{ key: "quote"/);
 assert.match(source,/activeTab === "work" && !isCustomer && directWorkAvailable/);
 assert.match(source,/activeTab === "quote" && !isCustomer && directWorkAvailable/);
 assert.match(source,/notes: \[isCustomer \? "messages" : directWorkAvailable \? "work" : "overview"/);
});

import {customerLifecycle,customerLifecycleAction,providerDeclineAllowed} from "../src/components/tickets/customerRequestLifecycle.mjs";
test("declined request lifecycle actions require exact ticket, explicit confirmation, and pre-work state",()=>{
 const ticket={id:42,status:"NEW",customer_request_lifecycle:{state:"needs_attention",can_cancel:true,can_reroute:true,requires_review_for_changes:false,events:[{type:"declined",at:"2026-12-30T12:00:00Z",label:"Provider declined",business_name:"Synthetic business",ticket_number:42,private_note:"not projected"}]}};
 assert.equal(customerLifecycle(ticket).label,"Needs Attention");
 assert.equal(customerLifecycle(ticket).events[0].private_note,undefined);
 assert.equal(customerLifecycleAction(ticket,"cancel",true),"cancel");
 assert.equal(customerLifecycleAction(ticket,"reroute",true),"send-to-marketplace");
 assert.equal(customerLifecycleAction(ticket,"reroute",false),null);
 assert.equal(customerLifecycleAction({...ticket,status:"IN_PROGRESS"},"cancel",true),null);
 assert.equal(customerLifecycleAction({...ticket,en_route_at:"2026-12-30T12:00:00Z"},"cancel",true),null);
 assert.equal(customerLifecycleAction({...ticket,id:43},"cancel",true),null);
 assert.equal(customerLifecycleAction({id:42,status:"NEW"},"cancel",true),null);
 assert.equal(customerLifecycleAction({...ticket,customer_request_lifecycle:{...ticket.customer_request_lifecycle,state:"review_required"}},"cancel",true),null);
 assert.equal(providerDeclineAllowed({...ticket,provider_can_decline_assigned:true},"capacity",true),true);
 assert.equal(providerDeclineAllowed({...ticket,provider_can_decline_assigned:true},"capacity",false),false);
 assert.equal(providerDeclineAllowed({...ticket,provider_can_decline_assigned:true,status:"ON_SITE"},"capacity",true),false);
 assert.equal(providerDeclineAllowed(ticket,"capacity",true),false);
 const active={...ticket,status:"SCHEDULED",customer_request_lifecycle:{...ticket.customer_request_lifecycle,state:"active",requires_review_for_changes:true}};
 assert.equal(customerLifecycle(active).attention,false);
 assert.equal(customerLifecycle(active).label,null);
 assert.equal(customerLifecycle(active).requiresReviewForChanges,true);
 assert.equal(customerLifecycleAction(active,"cancel",true),null);
 assert.equal(customerLifecycleAction({...ticket,customer_request_lifecycle:{...ticket.customer_request_lifecycle,requires_review_for_changes:true}},"reroute",true),null);
 assert.equal(customerLifecycle({...ticket,customer_request_lifecycle:{...ticket.customer_request_lifecycle,requires_review_for_changes:undefined}}),null);
 assert.equal(providerDeclineAllowed({...ticket,provider_can_decline_assigned:true},"private note",true),false);
});
test("new lifecycle UI requires explicit review and server receipt",()=>{
 const component=readFileSync("src/components/tickets/CustomerLifecycleAttention.jsx","utf8");
 const detail=readFileSync("src/pages/TicketDetail.jsx","utf8");
 const list=readFileSync("src/pages/CustomerTickets.jsx","utf8");
 assert.match(component,/Confirm return to Marketplace/);
 assert.match(component,/Changes or cancellation require review with your provider/);
 assert.match(component,/Confirm cancellation/);
 assert.match(component,/Confirm decline/);
 assert.match(component,/expectedAuthToken:token/);
 assert.match(detail,/CustomerLifecycleAttention/);
 assert.doesNotMatch(detail,/providerAction\("cancel"\)/);
 assert.match(list,/Needs Attention/);
});

import {satisfactionReceipt,satisfactionSubmission} from "../src/components/tickets/customerSatisfactionReceipt.mjs";
test("customer satisfaction accepts only exact owned receipt and explicit one-rating submission",()=>{
 const raw={ticket_id:42,eligible:true,submitted:false,rating:null};
 const receipt=satisfactionReceipt(raw,42);
 assert.deepEqual(satisfactionSubmission(receipt,42,5,true),{rating:5});
 assert.equal(satisfactionSubmission(receipt,43,5,true),null);
 assert.equal(satisfactionSubmission(receipt,42,5,false),null);
 assert.equal(satisfactionSubmission(receipt,42,6,true),null);
 assert.equal(satisfactionSubmission(receipt,42,"5",true),null);
 assert.equal(satisfactionSubmission(satisfactionReceipt({...raw,eligible:false},42),42,5,true),null);
 assert.equal(satisfactionReceipt(raw,43),null);
 assert.equal(satisfactionReceipt({...raw,submitted:true,rating:null},42),null);
 assert.equal(satisfactionReceipt({...raw,rating:4},42),null);
 assert.equal(satisfactionReceipt({...raw,submitted:true,rating:4},42),null);
 const saved=satisfactionReceipt({...raw,eligible:false,submitted:true,rating:4},42);
 assert.equal(saved.rating,4);
 assert.equal(satisfactionSubmission(saved,42,4,true),null);
 assert.equal(satisfactionSubmission(saved,42,5,true),null);
 assert.equal(satisfactionSubmission(null,42,5,true),null);
 const ui=readFileSync("src/components/tickets/CustomerCompletionReviewCard.jsx","utf8");
 assert.match(ui,/satisfactionSubmission/);
 assert.match(ui,/Confirm rating/);
 assert.match(ui,/Report a service issue/);
 assert.match(ui,/ticket-messages/);
 assert.match(ui,/expectedAuthToken:token/);
 assert.doesNotMatch(ui,/localStorage|Customer service feedback:/);
});

import {customerRequestGroups,customerArchiveLabel,providerArchiveAction} from "../src/components/tickets/customerRequestHistory.mjs";
test("request history keeps archived, completed, paid, closed and cancelled distinct from active billing",()=>{
 for(const status of ["COMPLETED","PAID","CLOSED","CANCELLED"]){assert.deepEqual(customerRequestGroups({id:7,status}),["HISTORY"]);assert.equal(customerArchiveLabel({id:7,status}),status[0]+status.slice(1).toLowerCase());}
 assert.deepEqual(customerRequestGroups({id:7,status:"INVOICED"}),["PAYMENT"]);
 assert.deepEqual(customerRequestGroups({id:7,status:"INVOICED",paid_at:"2026-12-30T12:00:00Z"}),["HISTORY"]);
 assert.deepEqual(customerRequestGroups({id:7,status:"NEW",is_archived:true}),["HISTORY"]);
 assert.equal(customerArchiveLabel({id:7,status:"CANCELLED",is_archived:true}),"Cancelled · Archived");
 assert.deepEqual(customerRequestGroups({id:7,status:"SCHEDULED"}),["SCHEDULED"]);
 assert.equal(providerArchiveAction({id:7,status:"COMPLETED"}),null);
 assert.equal(providerArchiveAction({id:7,status:"COMPLETED",provider_can_archive:true}),"archive");
 assert.equal(providerArchiveAction({id:7,is_archived:true,provider_can_archive:true}),null);
 assert.equal(providerArchiveAction({id:7,is_archived:true,provider_can_unarchive:true}),"unarchive");
 assert.equal(providerArchiveAction({id:0,provider_can_archive:true}),null);
 const list=readFileSync("src/pages/CustomerTickets.jsx","utf8"),board=readFileSync("src/pages/TicketsBoard.jsx","utf8"),card=readFileSync("src/components/tickets/TicketArchiveToolsCard.jsx","utf8");
 assert.match(list,/label: "History"/);
 assert.match(list,/label: "Payment Due"/);
 assert.match(board,/providerArchiveAction\(ticket\)/);
 assert.match(card,/providerArchiveAction\(ticket\)/);
 assert.doesNotMatch(board,/archived_at: archived \? null : new Date/);
});
