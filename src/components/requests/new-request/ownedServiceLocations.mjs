// Only complete own IDENTITY address rows, never a business listing or guessed location.
const clean=(value,max)=>typeof value==="string"&&value.trim().length<=max&&!/[\r\n\u0000-\u001f]/.test(value)?value.trim():null;
const states=new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR AS GU MP VI".split(" "));
const normal=value=>value.normalize("NFC").replace(/\s+/g," ").toLowerCase();
export function ownedServiceLocations(profile){
 if(profile?.source!=="IDENTITY")return [];
 const rows=[profile.homeLocation,...(Array.isArray(profile.savedLocations)?profile.savedLocations:[]),profile.defaultServiceLocation];
 const kinds={HOME:0,WORK:1,SAVED:2};
 const result=[],ids=new Set(),addresses=new Set();
 for(const row of rows.filter(Boolean).sort((a,b)=>(kinds[a.kind]??9)-(kinds[b.kind]??9))){
  if(!Number.isSafeInteger(row.id)||row.id<=0||ids.has(row.id)||!Object.hasOwn(kinds,row.kind))continue;
  const street=clean(row.address_line1,220),unit=clean(row.address_line2??"",120),city=clean(row.city,100),state=clean(row.state,2)?.toUpperCase(),zip=clean(row.postal_code,10),country=clean(row.country,2)?.toUpperCase(),label=clean(row.label??"",120);
  if(!street||unit===null||!city||!states.has(state)||!/^\d{5}(?:-\d{4})?$/.test(zip||"")||country!=="US"||label===null)continue;
  const addressKey=[street,unit,city,state,zip,country].map(normal).join("|");
  if(addresses.has(addressKey))continue;
  ids.add(row.id);addresses.add(addressKey);
  result.push({id:row.id,kind:row.kind,label:row.kind==="HOME"?"Home":row.kind==="WORK"?"Work":label||"Saved place",address_line1:street,address_line2:unit,city,state,postal_code:zip,country});
 }
 return result;
}
