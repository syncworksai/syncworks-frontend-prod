// Explicit save of a separately reviewed private address. This is not postal
// validation, a geocoder, a Home/default change, or a ride/request submission.
const STATES=new Set("AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA PR RI SC SD TN TX UT VA VT WA WI WV WY".split(" "));
const ZIP5=/^\d{5}$/;
const printable=(value,max)=>typeof value==="string"&&value.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():null;
// Conservative exact comparison on normalized displayed fields. The server
// owns full Unicode casefold/dedup under its account row lock. Do not fuzzy-merge.
const comparable=value=>String(value??"").normalize("NFC").trim().replace(/\s+/gu," ").toLowerCase().replace(/ß/g,"ss").replace(/ς/g,"σ");
export const EMPTY_REVIEWED_ADDRESS=Object.freeze({label:"",street:"",unit:"",city:"",state:"",zip:""});
export function reviewedAddressDraft(fields){
 const label=printable(fields?.label,80),street=printable(fields?.street,220),unit=printable(fields?.unit,120),city=printable(fields?.city,100),state=printable(fields?.state,2),zip=printable(fields?.zip,5);
 if(!label)return {valid:false,reason:"Enter a label for your saved place."};
 if(!street)return {valid:false,reason:"Enter the actual street address separately."};
 if(unit===null)return {valid:false,reason:"Enter a valid unit or leave it blank."};
 if(!city)return {valid:false,reason:"Enter the city."};
 const region=state?.toUpperCase();
 if(!region||!STATES.has(region))return {valid:false,reason:"Enter the two-letter U.S. state code."};
 if(!ZIP5.test(zip||""))return {valid:false,reason:"Enter the five-digit ZIP code."};
 return {valid:true,payload:Object.freeze({reuse_existing:true,kind:"SAVED",label,address_line1:street,address_line2:unit,city,state:region,postal_code:zip,country:"US",is_default_service:false})};
}
function identityAddressRow(data){
 if(!data||!Number.isSafeInteger(data.id)||data.id<=0||!["HOME","WORK","SAVED"].includes(data.kind)||typeof data.is_default_service!=="boolean")return null;
 const label=printable(data.label,120),street=printable(data.address_line1,220),unit=printable(data.address_line2,120),city=printable(data.city,100),state=printable(data.state,2)?.toUpperCase(),zip=printable(data.postal_code,5),country=printable(data.country,2)?.toUpperCase();
 if(label===null||!street||unit===null||!city||!state||!STATES.has(state)||!ZIP5.test(zip||"")||country!=="US")return null;
 // Never retain coordinates or arbitrary profile/provider properties.
 return Object.freeze({id:data.id,kind:data.kind,label,address_line1:street,address_line2:unit,city,state,postal_code:zip,country,is_default_service:data.is_default_service});
}
export function sameReviewedAddress(a,b){
 if(!a||!b)return false;
 const keys=["address_line1","address_line2","city","state","postal_code","country"];
 return keys.every(key=>typeof a[key]==="string"&&typeof b[key]==="string"&&comparable(a[key])===comparable(b[key]));
}
export function findOwnedReviewedDuplicate(profile,payload){
 if(profile?.source!=="IDENTITY"||!payload)return null;
 const rows=[profile.homeLocation,profile.defaultServiceLocation,...(Array.isArray(profile.savedLocations)?profile.savedLocations:[])];
 for(const raw of rows){const row=identityAddressRow(raw);if(row&&sameReviewedAddress(row,payload))return row;}
 return null;
}
export function verifiedReviewedSave(response,payload){
 if(!response||![200,201].includes(response.status)||!payload)return null;
 const row=identityAddressRow(response.data);
 if(!row||!sameReviewedAddress(row,payload))return null;
 if(response.status===201&&(row.kind!=="SAVED"||row.is_default_service!==false||row.label!==payload.label||response.data.latitude!=null||response.data.longitude!=null))return null;
 return Object.freeze({row,created:response.status===201,server:true});
}
export function reviewedAddressLabel(row){return row?.label||(row?.kind==="HOME"?"Home":row?.kind==="WORK"?"Work":"Saved place");}
export function mergeSameSessionSavedLocations(profile,rows){
 if(profile?.source!=="IDENTITY"&&(!Array.isArray(rows)||rows.length===0))return null;
 const current=profile?.source==="IDENTITY"?profile:{source:"IDENTITY",homeLocation:null,defaultServiceLocation:null,savedLocations:[]};
 const seen=new Set(),merged=[];
 // Local overlay consists only of previously validated current-session receipts.
 for(const row of [...(Array.isArray(rows)?rows:[]),...(Array.isArray(current.savedLocations)?current.savedLocations:[])]){
  if(!row||!Number.isSafeInteger(row.id)||row.id<=0||seen.has(row.id))continue;
  seen.add(row.id);merged.push(row);
 }
 return {...current,savedLocations:merged};
}
