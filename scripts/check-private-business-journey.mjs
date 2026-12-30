import test from 'node:test';
import assert from 'node:assert/strict';
import {ADVANCE_RIDE_DEMO as D,makeDemoHvac,makeDemoRide,defaultDemoRidePolicy,demoRideCancellationBoundary,demoRideReviewClock} from '../src/pages/privateAdvanceRideModel.mjs';
import {createDemoJourney,transitionDemoJourney as change,selectDemoJourney as select,DEMO_BUSINESS_PROVIDERS} from '../src/components/private/demoBusinessJourney.mjs';
const C={role:'CUSTOMER'};
const B=providerId=>({role:'BUSINESS',providerId});
const hvac=()=>makeDemoHvac({pickup:D.places[0],zip:'00001',problem:'No cooling',urgency:'Routine appointment',date:D.date,time:D.time});
const ride=(providerId='saved-taxi',zip='00001',consent=false)=>makeDemoRide({pickup:D.places[0],dropoff:D.places[1],date:D.date,time:D.time,timezone:D.timezone,cutoff:D.cutoff,zip,providerId,includePhone:consent,sharePhone:consent});
const submit=(request=hvac(),route='MARKETPLACE')=>change(createDemoJourney(),{...C,type:'SUBMIT',request,route});
const as=(state,type,providerId)=>change(state,{...B(providerId),type});

test('initial and reset are deterministic and demo-only unknown roles cannot mutate or read',()=>{
 const s=createDemoJourney();assert.equal(select(s,C).request,null);assert.deepEqual(select(s,C).actions,['SUBMIT','RESET']);assert.strictEqual(change(s,{type:'SUBMIT',role:'BUSINESS',providerId:'saved-hvac',request:hvac(),route:'MARKETPLACE'}),s);
 assert.equal(select(submit(),{role:'UNKNOWN'}).request,null);assert.equal(select(submit(),B('unknown')).request,null);
 const done=change(submit(),{...C,type:'RESET'});assert.deepEqual(done,s);assert.equal(done.history.length,0);
});

test('Marketplace request requires explicit action, exact service/zip and no unassigned personal details',()=>{
 const initial=createDemoJourney(),r=hvac();assert.strictEqual(change(initial,{...C,type:'SUBMIT',request:r}),initial);
 const s=submit(r);assert.equal(s.request.route,'MARKETPLACE');assert.equal(s.request.assigned_provider_id,null);assert.equal(s.request.target_provider_id,null);assert.equal(select(s,C).attention.length,0);
 for(const id of ['saved-hvac','leads-hvac']){const v=select(s,B(id));assert.deepEqual(v.actions,['ACCEPT','DECLINE']);assert.equal(v.queue.length,1);assert.equal(v.request.customer_details_held,true);assert.equal(v.request.coverage_zip,'00001');assert.ok(!('pickup_address' in v.request));assert.ok(!('rider' in v.request));}
 for(const p of DEMO_BUSINESS_PROVIDERS.filter(p=>!['saved-hvac','leads-hvac'].includes(p.id))){const v=select(s,B(p.id));assert.equal(v.queue.length,0,p.id);assert.equal(v.request,null,p.id);assert.strictEqual(as(s,'ACCEPT',p.id),s,p.id);}
 assert.strictEqual(change(s,{...C,type:'SUBMIT',request:r,route:'MARKETPLACE'}),s);
});

test('first eligible Marketplace acceptance wins; full business completes and issues unpaid invoice only',()=>{
 const pending=submit(),accepted=as(pending,'ACCEPT','saved-hvac');assert.equal(accepted.request.status,'ACCEPTED');assert.equal(accepted.request.assigned_provider_id,'saved-hvac');assert.equal(select(accepted,B('saved-hvac')).request.pickup_address,D.places[0]);assert.equal(select(accepted,B('leads-hvac')).request,null);assert.strictEqual(as(accepted,'ACCEPT','leads-hvac'),accepted);assert.strictEqual(as(accepted,'ISSUE_INVOICE','saved-hvac'),accepted);assert.equal(select(accepted,C).attention.length,0);
 const scheduled=as(accepted,'SCHEDULE','saved-hvac');assert.equal(scheduled.request.scheduled_date,D.date);assert.equal(scheduled.request.scheduled_time,D.time);assert.strictEqual(as(scheduled,'DECLINE','saved-hvac'),scheduled);assert.strictEqual(as(scheduled,'COMPLETE','saved-hvac'),scheduled);
 const working=as(scheduled,'START','saved-hvac'),completed=as(working,'COMPLETE','saved-hvac');assert.equal(completed.request.status,'COMPLETED');assert.equal(completed.invoice,null);assert.equal(select(completed,C).attention.length,0);
 const invoiced=as(completed,'ISSUE_INVOICE','saved-hvac');assert.equal(invoiced.request.status,'INVOICED');assert.equal(invoiced.invoice.amount_cents,12500);assert.equal(invoiced.invoice.status,'UNPAID');assert.equal(invoiced.invoice.payment_processed,false);assert.equal(invoiced.request.payment_processed,false);assert.equal(invoiced.request.booking_confirmed,false);assert.equal(invoiced.request.dispatch_confirmed,false);assert.deepEqual(select(invoiced,C).actions,['REVIEW_INVOICE','RESET']);assert.equal(select(invoiced,C).attention[0].kind,'invoice');assert.equal(select(invoiced,B('leads-hvac')).invoice,null);assert.equal(select(invoiced,B('saved-hvac')).invoice.status,'UNPAID');
 assert.strictEqual(as(invoiced,'ISSUE_INVOICE','saved-hvac'),invoiced);assert.strictEqual(change(invoiced,{...C,type:'PAY'}),invoiced);assert.strictEqual(as(invoiced,'PAY','saved-hvac'),invoiced);
 assert.deepEqual(invoiced.history.map(h=>h.event),['REQUEST_CREATED','PROVIDER_ACCEPTED','JOB_SCHEDULED','JOB_STARTED','JOB_COMPLETED','INVOICE_ISSUED']);assert.deepEqual(invoiced.history.map(h=>h.sequence),[1,2,3,4,5,6]);assert.equal(pending.history.length,1);assert.equal(pending.request.status,'REQUESTED');assert.ok(Object.isFrozen(invoiced.history));
});

test('Leads-only acceptance shows independent arrangement and cannot access full business tools',()=>{
 const accepted=as(submit(),'ACCEPT','leads-hvac');assert.equal(accepted.request.provider_mode,'LEADS_ONLY');assert.equal(accepted.request.business_name,'Example HVAC Leads (FICTIONAL)');assert.deepEqual(select(accepted,B('leads-hvac')).actions,['DECLINE']);assert.equal(select(accepted,C).provider.mode,'LEADS_ONLY');assert.equal(select(accepted,B('saved-hvac')).request,null);
 for(const action of ['SCHEDULE','START','COMPLETE','ISSUE_INVOICE','PAY'])assert.strictEqual(as(accepted,action,'leads-hvac'),accepted);assert.equal(accepted.invoice,null);
});

test('per-provider pass does not decline entire request; final pass generates attention only once',()=>{
 let s=submit();s=as(s,'DECLINE','saved-hvac');assert.equal(s.request.status,'REQUESTED');assert.equal(select(s,C).attention.length,0);assert.equal(select(s,B('saved-hvac')).queue.length,0);assert.strictEqual(as(s,'DECLINE','saved-hvac'),s);assert.equal(select(s,B('leads-hvac')).queue.length,1);
 s=as(s,'DECLINE','leads-hvac');assert.equal(s.request.status,'DECLINED');assert.equal(select(s,C).attention.length,1);assert.deepEqual(select(s,C).actions,['CANCEL','RESET']);assert.strictEqual(change(s,{...C,type:'REROUTE'}),s);
 const cancelled=change(s,{...C,type:'CANCEL'});assert.equal(cancelled.request.status,'CANCELLED');assert.equal(select(cancelled,C).attention.length,0);assert.strictEqual(as(cancelled,'ACCEPT','saved-hvac'),cancelled);
});

test('direct named owner before acceptance; declined pre-work HVAC may explicitly reroute, never silently',()=>{
 let s=submit(hvac(),'DIRECT');assert.equal(s.request.target_provider_id,'saved-hvac');assert.equal(select(s,B('saved-hvac')).request.pickup_address,D.places[0]);assert.equal(select(s,B('leads-hvac')).request,null);assert.strictEqual(as(s,'ACCEPT','leads-hvac'),s);
 s=as(s,'ACCEPT','saved-hvac');s=as(s,'DECLINE','saved-hvac');assert.equal(s.request.status,'DECLINED');assert.equal(s.request.route,'DIRECT');assert.equal(select(s,C).attention.length,1);assert.deepEqual(select(s,C).actions,['REROUTE','CANCEL','RESET']);
 const rerouted=change(s,{...C,type:'REROUTE'});assert.equal(rerouted.request.request_id,s.request.request_id);assert.equal(rerouted.request.route,'MARKETPLACE');assert.equal(rerouted.request.status,'REQUESTED');assert.equal(rerouted.request.provider_mode,null);assert.equal(select(rerouted,B('saved-hvac')).queue.length,0);assert.equal(select(rerouted,B('leads-hvac')).queue.length,1);assert.equal(select(rerouted,C).attention.length,0);assert.deepEqual(rerouted.history.map(h=>h.event),['REQUEST_CREATED','PROVIDER_ACCEPTED','PROVIDER_DECLINED','CUSTOMER_REROUTED']);
});

test('advance ride stays direct; callback is only sample and no automatic booking or payment',()=>{
 const request=ride('saved-taxi','00001',true),empty=createDemoJourney();assert.strictEqual(change(empty,{...C,type:'SUBMIT',request,route:'MARKETPLACE'}),empty);
 let s=submit(request,'DIRECT');assert.equal(s.request.service,'advance-ride');assert.equal(select(s,B('saved-taxi')).request.contact_phone,D.phone);assert.equal(select(s,B('network-taxi')).request,null);assert.strictEqual(as(s,'ACCEPT','network-taxi'),s);
 s=as(s,'DECLINE','saved-taxi');assert.equal(s.request.status,'DECLINED');assert.deepEqual(select(s,C).actions,['CANCEL','RESET']);assert.strictEqual(change(s,{...C,type:'REROUTE'}),s);
 const leads=as(submit(ride('network-taxi','00002'),'DIRECT'),'ACCEPT','network-taxi');assert.equal(leads.request.provider_mode,'LEADS_ONLY');assert.equal(leads.request.booking_confirmed,false);assert.equal(leads.request.dispatch_confirmed,false);assert.equal(leads.invoice,null);assert.strictEqual(as(leads,'SCHEDULE','network-taxi'),leads);
 const invalid={...request,contact_phone:'205-555-1234'};assert.strictEqual(change(empty,{...C,type:'SUBMIT',request:invalid,route:'DIRECT'}),empty);
 const extra=submit({...request,rider:'Not the sample',business_name:'Not the sample',private_note:'wrong'},'DIRECT');assert.equal(extra.request.rider,D.rider);assert.equal(extra.request.business_name,D.business);assert.ok(!('private_note' in extra.request));
});

test('optional luggage remains scoped to sample ride and named owner without capacity or payment claims',()=>{
 const request=ride('saved-taxi','00001'),empty=createDemoJourney();
 assert.equal('luggage' in request,false);
 const pending=submit({...request,luggage:'2'},'DIRECT');
 assert.equal(select(pending,C).request.luggage,'2');assert.equal(select(pending,B('saved-taxi')).request.luggage,'2');assert.equal(select(pending,B('network-taxi')).request,null);
 assert.equal(as(pending,'ACCEPT','saved-taxi').request.luggage,'2');assert.equal(pending.request.booking_confirmed,false);assert.equal(pending.request.dispatch_confirmed,false);assert.equal(pending.request.payment_processed,false);
 assert.equal(submit({...request,luggage:'0'},'DIRECT').request.luggage,'0');assert.equal(submit({...request,luggage:'7+'},'DIRECT').request.luggage,'7+');assert.equal('luggage' in submit({...request,luggage:''},'DIRECT').request,false);
 for(const luggage of ['invalid',-1,{},'medical visit'])assert.strictEqual(change(empty,{...C,type:'SUBMIT',request:{...request,luggage},route:'DIRECT'}),empty);
 assert.equal('luggage' in submit({...hvac(),luggage:'2'},'DIRECT').request,false);
});

test('owner-local policy is captured in the immutable sample ride before submission; priority is requested only',()=>{
 const policy=defaultDemoRidePolicy('saved-taxi'),other=defaultDemoRidePolicy('network-taxi');
 assert.equal(policy.timezone,'America/Chicago');assert.equal(other.timezone,'America/New_York');assert.equal(policy.cancelCutoff,'08:00');
 const request=makeDemoRide({pickup:D.places[0],dropoff:D.places[1],date:D.date,time:D.time,timezone:'America/New_York',cutoff:'17:30',cancelCutoff:'07:30',priority:'TIME_SENSITIVE',luggage:'2',zip:'00001',providerId:'saved-taxi'});
 const s=submit(request,'DIRECT');assert.equal(s.request.cancellation_cutoff,'07:30');assert.equal(s.request.requested_priority,'TIME_SENSITIVE');assert.equal(s.request.luggage,'2');assert.equal(s.request.timezone,'America/New_York');assert.deepEqual(demoRideCancellationBoundary(s.request),{date:D.date,time:'07:30',timezone:'America/New_York'});
 assert.equal(demoRideReviewClock(s.request,'BEFORE_CUTOFF').time,'07:29');assert.equal(demoRideReviewClock(s.request,'AT_OR_AFTER_CUTOFF').time,'07:30');assert.equal(demoRideReviewClock(s.request,'unknown'),null);
 assert.equal(demoRideCancellationBoundary({...s.request,requested_time:'07:00'}).time,'07:00');
 for(const patch of [{cancellation_cutoff:'invalid'},{requested_priority:'guaranteed'}])assert.equal(submit({...request,...patch},'DIRECT').request,null);
});
test('timely pre-acceptance withdrawal is terminal, disappears from active queue, remains named owner history until acknowledged',()=>{
 const pending=submit(ride(),'DIRECT'),cancelled=change(pending,{...C,type:'CANCEL',phase:'BEFORE_CUTOFF'});assert.equal(cancelled.request.status,'CANCELLED');assert.equal(cancelled.request.ride_review.status,'PENDING_ACK');assert.equal(select(cancelled,B('saved-taxi')).queue.length,0);assert.equal(select(cancelled,B('network-taxi')).request,null);assert.deepEqual(select(cancelled,B('saved-taxi')).actions,['ACK_CANCEL']);assert.equal(select(cancelled,C).request.status,'CANCELLED');assert.strictEqual(as(cancelled,'ACCEPT','saved-taxi'),cancelled);assert.strictEqual(as(cancelled,'ACK_CANCEL','network-taxi'),cancelled);
 const acknowledged=as(cancelled,'ACK_CANCEL','saved-taxi');assert.equal(acknowledged.request.status,'CANCELLED');assert.equal(acknowledged.request.ride_review.status,'ACKNOWLEDGED');assert.equal(select(acknowledged,B('saved-taxi')).queue.length,0);assert.deepEqual(acknowledged.history.map(h=>h.event),['REQUEST_CREATED','CUSTOMER_CANCELLED','CANCELLATION_ACKNOWLEDGED']);assert.equal(acknowledged.invoice,null);assert.equal(acknowledged.request.payment_processed,false);assert.strictEqual(as(acknowledged,'ACK_CANCEL','saved-taxi'),acknowledged);
});
test('accepted or scheduled cancellation waits for manual owner acknowledgment; late review never charges or auto-dispatches',()=>{
 for(const phase of ['BEFORE_CUTOFF','AT_OR_AFTER_CUTOFF']){
  const accepted=as(submit(ride(),'DIRECT'),'ACCEPT','saved-taxi'),scheduled=as(accepted,'SCHEDULE','saved-taxi'),review=change(scheduled,{...C,type:'CANCEL',phase});
  assert.equal(review.request.status,'SCHEDULED');assert.equal(review.request.ride_review.status,'PENDING_REVIEW');assert.equal(review.request.ride_review.phase,phase);assert.equal(select(review,B('saved-taxi')).queue.length,0);assert.strictEqual(as(review,'START','saved-taxi'),review);assert.strictEqual(as(review,'ACK_CANCEL','network-taxi'),review);assert.strictEqual(change(review,{...C,type:'CANCEL',phase}),review);
  const cancelled=as(review,'ACK_CANCEL','saved-taxi');assert.equal(cancelled.request.status,'CANCELLED');assert.equal(cancelled.invoice,null);assert.equal(cancelled.request.payment_processed,false);assert.equal(cancelled.request.dispatch_confirmed,false);assert.equal(select(cancelled,B('saved-taxi')).queue.length,0);
  if(phase==='AT_OR_AFTER_CUTOFF'){const kept=as(review,'KEEP_REQUEST','saved-taxi');assert.equal(kept.request.status,'SCHEDULED');assert.equal(kept.request.ride_review.status,'NOT_APPROVED');assert.equal(kept.invoice,null);}
 }
 const pending=submit(ride(),'DIRECT'),late=change(pending,{...C,type:'CANCEL',phase:'AT_OR_AFTER_CUTOFF'});assert.equal(late.request.status,'REQUESTED');assert.equal(select(late,B('saved-taxi')).queue.length,0);assert.strictEqual(as(late,'ACCEPT','saved-taxi'),late);assert.equal(as(late,'ACK_CANCEL','saved-taxi').request.status,'CANCELLED');
});
test('explicit change review retains original scheduled time and blocks silent edits; post-work cannot change or cancel',()=>{
 const accepted=as(submit(ride(),'DIRECT'),'ACCEPT','saved-taxi'),scheduled=as(accepted,'SCHEDULE','saved-taxi');
 assert.strictEqual(change(scheduled,{...C,type:'CHANGE',requested_date:D.date,requested_time:D.time}),scheduled);
 const review=change(scheduled,{...C,type:'CHANGE',requested_date:'2027-01-01',requested_time:'10:00',phase:'AT_OR_AFTER_CUTOFF'});
 assert.equal(review.request.ride_review.kind,'CHANGE');assert.equal(review.request.ride_review.requested_date,'2027-01-01');assert.equal(review.request.requested_date,D.date);assert.equal(review.request.scheduled_time,D.time);assert.strictEqual(as(review,'START','saved-taxi'),review);assert.equal(select(review,B('network-taxi')).request,null);
 const ack=as(review,'ACK_CHANGE','saved-taxi');assert.equal(ack.request.ride_review.status,'ACKNOWLEDGED');assert.equal(ack.request.requested_date,D.date);assert.equal(ack.request.scheduled_time,D.time);assert.equal(ack.request.booking_confirmed,false);assert.equal(ack.invoice,null);
 const working=as(scheduled,'START','saved-taxi');for(const type of ['CHANGE','CANCEL'])assert.strictEqual(change(working,{...C,type,requested_date:'2027-01-01',requested_time:'10:00'}),working);assert.strictEqual(as(working,'ACK_CANCEL','saved-taxi'),working);
});
