import api from './client';
import {validZip,validRideId,validBusinessId} from './advanceRideContract.mjs';
const root='/advance-ride/';
function config(auth,business){if(!auth)throw Error('Sign in again.');if(business!==undefined&&!validBusinessId(business))throw Error('Select your business workspace.');return {expectedAuthToken:auth,...(business===undefined?{}:{expectedActiveBusinessId:business})};}
function id(value){if(!validRideId(value))throw Error('Invalid ride request.');return value;}
export function rideCandidates(auth,pickup_zip,destination_zip){if(!validZip(pickup_zip)||!validZip(destination_zip))throw Error('Both ZIPs required.');return api.get(`${root}candidates/`,{...config(auth),params:{pickup_zip,destination_zip}});}
export const submitAdvanceRide=(auth,body,key)=>api.post(`${root}requests/`,body,{...config(auth),headers:{'Idempotency-Key':id(key)}});
export const riderHistory=(auth,offset=0)=>api.get(`${root}requests/`,{...config(auth),params:{limit:50,offset}});
export const riderDetail=(auth,requestId)=>api.get(`${root}requests/${id(requestId)}/`,config(auth));
export const ownerRidePolicy=(auth,business)=>api.get(`${root}business/policy/`,config(auth,business));
export const ownerRideQueue=(auth,business,offset=0)=>api.get(`${root}business/requests/`,{...config(auth,business),params:{limit:50,offset}});
export const ownerRideDecision=(auth,business,requestId,decision)=>{if(!['ACCEPTED','DECLINED'].includes(decision))throw Error('Invalid decision.');return api.post(`${root}business/requests/${id(requestId)}/decision/`,{decision},config(auth,business));};
