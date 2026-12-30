// Founder-private deterministic demonstration only. No API, browser storage,
// current user data, calendar, payment, messaging, or provider availability.
import {ADVANCE_RIDE_DEMO,makeDemoRide,makeDemoHvac} from '../../pages/privateAdvanceRideModel.mjs';

const provider=(id,name,mode,service,zips,extra={})=>Object.freeze({id,name,mode,plan:mode,service,zips:Object.freeze(zips),active:true,coverage_verified:true,marketplace_enabled:service==='hvac',...extra});
export const DEMO_BUSINESS_PROVIDERS=Object.freeze([
 provider('saved-taxi','Silverline Taxi (FICTIONAL)','FULL_BUSINESS','advance-ride',['00001']),
 provider('network-taxi','Harbor Taxi (FICTIONAL)','LEADS_ONLY','advance-ride',['00001','00002']),
 provider('saved-hvac','Example HVAC (FICTIONAL)','FULL_BUSINESS','hvac',['00001']),
 provider('leads-hvac','Example HVAC Leads (FICTIONAL)','LEADS_ONLY','hvac',['00001']),
 provider('remote-hvac','Example Remote HVAC (FICTIONAL)','FULL_BUSINESS','hvac',['00002']),
 provider('wrong-plumbing','Example Plumbing (FICTIONAL)','FULL_BUSINESS','plumbing',['00001']),
 provider('inactive-hvac','Example Inactive HVAC (FICTIONAL)','FULL_BUSINESS','hvac',['00001'],{active:false}),
 provider('unverified-hvac','Example Unverified HVAC (FICTIONAL)','FULL_BUSINESS','hvac',['00001'],{coverage_verified:false}),
]);
const findProvider=id=>DEMO_BUSINESS_PROVIDERS.find(p=>p.id===id)||null;
const isEligible=(request,p)=>Boolean(request&&p&&p.active&&p.coverage_verified&&p.service===request.service&&p.zips.includes(request.coverage_zip));
const freeze=Object.freeze;
const start=()=>freeze({request:null,invoice:null,history:freeze([]),declined_provider_ids:freeze([])});
export const createDemoJourney=start;

// Regenerate the fixed sample from the existing demo validators rather than
// accepting arbitrary names, addresses, dates or account fields from callers.
function canonicalRequest(request,route){
 if(!request||request.status!=='REQUESTED'||!['DIRECT','MARKETPLACE'].includes(route))return null;
 if(request.request_id===ADVANCE_RIDE_DEMO.requestId){
  if(route!=='DIRECT'||(request.contact_phone&&request.contact_phone!==ADVANCE_RIDE_DEMO.phone))return null;
  const result=makeDemoRide({pickup:request.pickup_address,dropoff:request.dropoff_address,date:request.requested_date,time:request.requested_time,timezone:request.timezone,cutoff:request.preceding_day_cutoff,zip:request.coverage_zip,providerId:request.provider_id,includePhone:request.contact_phone===ADVANCE_RIDE_DEMO.phone,sharePhone:request.share_consent===true,luggage:request.luggage});
  return result?{...result,service:'advance-ride',target_provider_id:result.provider_id}:null;
 }
 if(request.request_id!=='DEMO-HVAC-01')return null;
 const result=makeDemoHvac({pickup:request.pickup_address,zip:request.coverage_zip,problem:request.problem,urgency:request.urgency,date:request.requested_date,time:request.requested_time});
 return result?{...result,rider:ADVANCE_RIDE_DEMO.rider,target_provider_id:route==='DIRECT'?'saved-hvac':null,provider_id:route==='DIRECT'?'saved-hvac':null,business_name:route==='DIRECT'?result.business_name:'Marketplace · no assigned provider'}:null;
}
const queueEligible=(state,p)=>Boolean(state.request?.status==='REQUESTED'&&isEligible(state.request,p)&&!state.declined_provider_ids.includes(p.id)&&(state.request.route==='DIRECT'?state.request.target_provider_id===p.id:p.marketplace_enabled===true));
const remainingMarket=(state,request=state.request)=>Boolean(request?.service==='hvac'&&DEMO_BUSINESS_PROVIDERS.some(p=>isEligible(request,p)&&p.marketplace_enabled===true&&!state.declined_provider_ids.includes(p.id)));
const businessOwner=(state,p)=>Boolean(p&&state.request?.assigned_provider_id===p.id);
const directOwner=(state,p)=>Boolean(p&&state.request?.route==='DIRECT'&&state.request?.target_provider_id===p.id);
const eventTime=n=>new Date(Date.parse(ADVANCE_RIDE_DEMO.clock)+n*60000).toISOString();
function record(state,event,request=state.request,{providerId=null,invoice=state.invoice,declined=state.declined_provider_ids}={}){
 const sequence=state.history.length+1;
 return freeze({request:freeze({...request}),invoice:invoice?freeze({...invoice}):null,declined_provider_ids:freeze([...declined]),history:freeze([...state.history,freeze({sequence,at:eventTime(sequence),event,request_id:request.request_id,provider_id:providerId,status:request.status})])});
}
function providerActions(state,p){
 if(!p||!state.request)return [];
 if(queueEligible(state,p))return ['ACCEPT','DECLINE'];
 if(!businessOwner(state,p))return [];
 const status=state.request.status;
 if(status==='ACCEPTED')return p.mode==='FULL_BUSINESS'?['SCHEDULE','DECLINE']:['DECLINE'];
 if(p.mode!=='FULL_BUSINESS')return [];
 return {SCHEDULED:['START'],IN_PROGRESS:['COMPLETE'],COMPLETED:['ISSUE_INVOICE']}[status]||[];
}
function customerActions(state){
 const r=state.request;if(!r)return ['SUBMIT','RESET'];
 if(r.status==='REQUESTED')return ['CANCEL','RESET'];
 if(r.status==='DECLINED')return [...(remainingMarket(state)?['REROUTE']:[]),'CANCEL','RESET'];
 if(r.status==='INVOICED'&&state.invoice?.status==='UNPAID')return ['REVIEW_INVOICE','RESET'];
 return ['RESET'];
}
function attention(state){
 const r=state.request;if(!r)return [];
 if(r.status==='DECLINED')return [{id:'demo-journey-declined',kind:'request',title:'A fictional provider declined your request',action:'Review request options',request_id:r.request_id,status:r.status}];
 if(state.invoice?.status==='UNPAID')return [{id:'demo-journey-unpaid',kind:'invoice',title:'A fictional unpaid invoice is ready for review',action:'Review invoice',request_id:r.request_id,status:'UNPAID'}];
 return [];
}
export function transitionDemoJourney(state,action){
 if(!state||!action||!['CUSTOMER','BUSINESS'].includes(action.role))return state;
 const {type,role}=action,r=state.request;
 if(role==='CUSTOMER'){
  if(type==='RESET')return start();
  if((type==='SUBMIT'||type==='CREATE_REQUEST')&&!r){
   const sample=canonicalRequest(action.request,action.route);if(!sample)return state;
   const target=findProvider(sample.target_provider_id);
   if(action.route==='DIRECT'&&!isEligible(sample,target))return state;
   if(action.route==='MARKETPLACE'&&!remainingMarket(state,sample))return state;
   return record(state,'REQUEST_CREATED',{...sample,route:action.route,assigned_provider_id:null,business_accepted:false,booking_confirmed:false,dispatch_confirmed:false,payment_processed:false,status:'REQUESTED'},{providerId:sample.target_provider_id});
  }
  if(type==='CANCEL'&&r&&['REQUESTED','DECLINED'].includes(r.status))return record(state,'CUSTOMER_CANCELLED',{...r,status:'CANCELLED',business_accepted:false});
  if(type==='REROUTE'&&r?.status==='DECLINED'&&remainingMarket(state))return record(state,'CUSTOMER_REROUTED',{...r,route:'MARKETPLACE',target_provider_id:null,assigned_provider_id:null,provider_id:null,provider_mode:null,business_name:'Marketplace · no assigned provider',status:'REQUESTED',business_accepted:false});
  return state;
 }
 const p=findProvider(action.providerId);
 if(!providerActions(state,p).includes(type))return state;
 if(type==='ACCEPT')return record(state,'PROVIDER_ACCEPTED',{...r,assigned_provider_id:p.id,provider_id:p.id,business_name:p.name,provider_mode:p.mode,status:'ACCEPTED',business_accepted:true},{providerId:p.id});
 if(type==='DECLINE'){
  const declined=[...new Set([...state.declined_provider_ids,p.id])];
  const pass=r.status==='REQUESTED'&&r.route==='MARKETPLACE';
  const more=pass&&remainingMarket({...state,declined_provider_ids:declined});
  return record(state,more?'MARKETPLACE_PASSED':'PROVIDER_DECLINED',{...r,status:more?'REQUESTED':'DECLINED',assigned_provider_id:null,business_accepted:false,...(!more?{declined_business_name:p.name,business_name:p.name}:{})},{providerId:p.id,declined});
 }
 if(type==='SCHEDULE')return record(state,'JOB_SCHEDULED',{...r,status:'SCHEDULED',scheduled_date:r.requested_date,scheduled_time:r.requested_time},{providerId:p.id});
 if(type==='START')return record(state,'JOB_STARTED',{...r,status:'IN_PROGRESS'},{providerId:p.id});
 if(type==='COMPLETE')return record(state,'JOB_COMPLETED',{...r,status:'COMPLETED'},{providerId:p.id});
 if(type==='ISSUE_INVOICE'){
  const invoice={invoice_id:r.service==='advance-ride'?'DEMO-INV-RIDE-01':'DEMO-INV-HVAC-01',request_id:r.request_id,business_name:p.name,amount_cents:r.service==='advance-ride'?2500:12500,status:'UNPAID',issued_at:eventTime(state.history.length+1),payment_processed:false};
  return record(state,'INVOICE_ISSUED',{...r,status:'INVOICED'},{providerId:p.id,invoice});
 }
 return state;
}
function marketPreview(r){return {request_id:r.request_id,status:r.status,service:r.service,route:r.route,coverage_zip:r.coverage_zip,problem:r.problem,urgency:r.urgency,requested_date:r.requested_date,requested_time:r.requested_time,business_name:'Marketplace · no assigned provider',customer_details_held:true,coverage_availability_verified:false,booking_confirmed:false,dispatch_confirmed:false,payment_processed:false};}
const empty=()=>({request:null,queue:[],invoice:null,attention:[],actions:[],history:[],provider:null});
export function selectDemoJourney(state,view){
 if(!state||!view||!['CUSTOMER','BUSINESS'].includes(view.role))return empty();
 if(view.role==='CUSTOMER')return {request:state.request,queue:[],invoice:state.invoice,attention:attention(state),actions:customerActions(state),history:state.history,provider:findProvider(state.request?.assigned_provider_id)||findProvider(state.request?.target_provider_id)};
 const p=findProvider(view.providerId);if(!p)return empty();
 const current=businessOwner(state,p),queued=queueEligible(state,p),named=directOwner(state,p);
 const full=current||(named&&state.request?.status==='REQUESTED');
 const request=full?state.request:queued?marketPreview(state.request):null;
 return {request,queue:queued?[request]:[],invoice:current&&p.mode==='FULL_BUSINESS'?state.invoice:null,attention:[],actions:providerActions(state,p),history:state.history.filter(event=>event.provider_id===p.id),provider:p};
}
