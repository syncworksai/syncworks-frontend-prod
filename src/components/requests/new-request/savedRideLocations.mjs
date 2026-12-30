// Normalize only the current account's existing IDENTITY receipt. Never infer a place,
// ZIP, GPS coordinate or street. This is display-only planning, not an address verifier.
const clean=(value,max)=>typeof value==="string"&&value.trim().length<=max&&!/[\r\n\u0000-\u001f]/.test(value)?value.trim():"";
const terms=value=>String(value||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").split(/[^a-z0-9]+/).filter(Boolean);
export function savedRideLocations(profile){
 if(profile?.source!=="IDENTITY")return [];
 const rows=[profile.homeLocation,profile.defaultServiceLocation,...(Array.isArray(profile.savedLocations)?profile.savedLocations:[])];
 const seen=new Set(),result=[];
 for(const row of rows){
  if(!row||!Number.isSafeInteger(row.id)||row.id<=0||seen.has(row.id)||!["HOME","WORK","SAVED"].includes(row.kind))continue;
  const country=clean(row.country,2).toUpperCase(),street=clean(row.address_line1,220),unit=clean(row.address_line2,120),city=clean(row.city,100),state=clean(row.state,80),zip=clean(row.postal_code,10);
  if(country!=="US"||!street||!city||!state||!/^\d{5}(?:-\d{4})?$/.test(zip))continue;
  const label=clean(row.label,120)||(row.kind==="HOME"?"Home":row.kind==="WORK"?"Work":"Saved place"),address=[street,unit,city,state+" "+zip].filter(Boolean).join(", ");
  if(address.length>560)continue;
  seen.add(row.id);result.push({id:row.id,kind:row.kind,label,address,zip});
 }
 return result;
}
export function matchSavedRideLocations(profile,query){
 const q=terms(query),rows=savedRideLocations(profile);
 if(!q.length)return rows.filter(row=>row.kind==="HOME"||row.kind==="WORK").slice(0,5);
 return rows.filter(row=>{const searchable=terms([row.kind,row.label,row.address].join(" "));return q.every(term=>searchable.some(word=>word.startsWith(term)));}).slice(0,5);
}
