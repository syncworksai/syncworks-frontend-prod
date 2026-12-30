const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = /^\d{4}-\d{2}-\d{2}$/;
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const text = (value, max = 240) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const stamp = (value) => typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
export const validRideId = value => typeof value === 'string' && uuid.test(value);
export const validBusinessId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value);
const timezone = value => text(value, 80) && value.includes('/') && (()=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true;}catch{return false;}})();
const fail = () => { throw new Error('Unverified advance ride response'); };
export function readRidePolicy(data, owner = false) {
  if (!data || !text(data.business_name) || data.advance_only!==true || data.request_only!==true || data.booking_confirmed!==false) fail();
  if(owner){
    if(typeof data.enabled!=='boolean'||typeof data.pilot_approved!=='boolean'||typeof data.ready!=='boolean'||(data.public_id!==null&&!validRideId(data.public_id))) fail();
    if(data.ready && (!data.enabled || !data.pilot_approved || !validRideId(data.public_id))) fail();
    if(!data.ready && data.public_id===null) return data;
  }
  if(!timezone(data.timezone)||!clock.test(data.preceding_day_cutoff)||data.coverage_availability_verified!==false||!text(data.privacy_notice,1000)||!text(data.journey_notice,1000)) fail();
  return data;
}
export const validZip = value => typeof value==='string' && /^\d{5}$/.test(value);
export function readCandidates(data){
 if(!data||!['SAVED','NETWORK','NONE'].includes(data.match_type)||data.coverage_availability_verified!==false||!Array.isArray(data.candidates)||data.candidates.length>100||(data.match_type==='NONE')!==(data.candidates.length===0))fail();
 const rows=data.candidates.map(row=>{if(!row||!Number.isSafeInteger(row.business_id)||row.business_id<1||!text(row.business_name)||!validRideId(row.policy_id)||!stamp(row.policy_revision)||!timezone(row.timezone)||!clock.test(row.preceding_day_cutoff)||row.source!==data.match_type)fail();return row;});
 if(new Set(rows.map(r=>r.business_id)).size!==rows.length||new Set(rows.map(r=>r.policy_id)).size!==rows.length)fail();return {...data,candidates:rows};
}
export function makeRideBody(draft,candidate) {
  const pickup_address=draft.pickup_address.trim(),dropoff_address=draft.dropoff_address.trim();
  if(!text(pickup_address)||!text(dropoff_address)||pickup_address.toLowerCase()===dropoff_address.toLowerCase()||!date.test(draft.requested_date)||!clock.test(draft.requested_time)||!validZip(draft.pickup_zip)||!validZip(draft.destination_zip))throw new Error('Enter two different addresses, both five-digit ZIPs, and a date and time.');
  if(!candidate||!Number.isSafeInteger(candidate.business_id)||!validRideId(candidate.policy_id)||!stamp(candidate.policy_revision))fail();
  const raw=draft.contact_phone.trim(),digits=raw.replace(/[^0-9]/g,'');
  if(raw&&(!/^\+?[0-9() .\-]+$/.test(raw)||!(/^(?:1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits))||draft.share_consent!==true))throw new Error('Enter a valid US callback number and agree to share it with this business, or leave it blank.');
  return {pickup_address,dropoff_address,pickup_zip:draft.pickup_zip,destination_zip:draft.destination_zip,requested_date:draft.requested_date,requested_time:draft.requested_time,business_id:candidate.business_id,policy_id:candidate.policy_id,policy_revision:candidate.policy_revision,contact_phone:raw?`+1${digits.slice(-10)}`:'',share_consent:!!raw};
}
export function readRide(data,{owner=false,businessName,businessId,source,body,requestId}={}) {
  if(!data||data.request_type!=='ADVANCE_RIDE'||!validRideId(data.policy_id)||!stamp(data.policy_revision)||!Number.isSafeInteger(data.business_id)||data.business_id<1||!['SAVED','NETWORK'].includes(data.source)||!validZip(data.pickup_zip)||!validZip(data.destination_zip)||!validRideId(data.request_id)||!text(data.business_name)||!text(data.pickup_address)||!text(data.dropoff_address)||!date.test(data.requested_date)||!clock.test(data.requested_time)||!timezone(data.timezone)||!clock.test(data.preceding_day_cutoff)||!stamp(data.requested_start)||!stamp(data.created_at)||!['REQUESTED','ACCEPTED','DECLINED'].includes(data.status)||data.business_accepted!==(data.status==='ACCEPTED')||data.booking_confirmed!==false||data.dispatch_confirmed!==false||data.payment_processed!==false||data.coverage_availability_verified!==false||data.contact_phone_verified!==false||typeof data.share_consent!=='boolean'||typeof data.contact_phone!=='string'||(data.contact_phone?(!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(data.contact_phone)||!data.share_consent):data.share_consent)||(data.status==='REQUESTED'?data.decided_at!==null:!stamp(data.decided_at))) fail();
  if(owner&&(!text(data.rider_display_name,120)||!['account_profile','unavailable'].includes(data.rider_name_source))) fail();
  if(businessName&&data.business_name!==businessName||businessId&&data.business_id!==businessId||source&&data.source!==source||requestId&&data.request_id!==requestId||body&&Object.keys(body).some(k=>data[k]!==body[k]))fail();
  return data;
}
export function readRidePage(data,context) {
  if(!data||!Number.isSafeInteger(data.count)||data.count<0||!Array.isArray(data.results)||data.results.length>50||data.results.length>data.count) fail();
  const results=data.results.map(row=>readRide(row,context));
  if(new Set(results.map(row=>row.request_id)).size!==results.length) fail();
  return {count:data.count,results};
}
export function rideStatus(status){return {REQUESTED:'Awaiting business review',ACCEPTED:'Business accepted request — pickup not confirmed',DECLINED:'Business declined request'}[status]||'Status unavailable';}

// A QR handoff is a suggestion only, never a routing authorization.
export function suggestedSavedCandidate(matches,hint,savedProviders=[]){
 if(!Number.isSafeInteger(hint)||hint<1||matches?.match_type!=="SAVED")return null;
 if(!savedProviders.some(p=>p.saved_source==="account"&&Number(p.id)===hint))return null;
 return matches.candidates.find(row=>row.business_id===hint&&row.source==="SAVED")||null;
}
