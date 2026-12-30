// Future online address lookup. Strictly separate from manual/own-saved
// location drafts. This code cannot enable a provider or approve its quota.
export const ADDRESS_LOOKUP_PROVIDER="geoapify";
export const ADDRESS_LOOKUP_READY="READY";
export const ADDRESS_LOOKUP_ATTRIBUTION="Powered by Geoapify";
export const ADDRESS_LOOKUP_ATTRIBUTION_URL="https://www.geoapify.com/";
export const ADDRESS_DATA_ATTRIBUTION="© OpenStreetMap contributors";
export const ADDRESS_DATA_ATTRIBUTION_URL="https://www.openstreetmap.org/copyright";
export const ADDRESS_LOOKUP_DEBOUNCE_MS=400;
const US_STATES=new Set("AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA PR RI SC SD TN TX UT VA VT WA WI WV WY".split(" "));
const ZIP=/^\d{5}$/;
const RESULT_ZIP=/^\d{5}(?:-\d{4})?$/;
const UUID4=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const clean=(value,max)=>typeof value==="string"&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim().replace(/ +/g," "):null;

export function verifiedAddressSearchConfig(data){
 if(!data||data.enabled!==true||data.provider!==ADDRESS_LOOKUP_PROVIDER||data.status!==ADDRESS_LOOKUP_READY||data.consent_required!==true||data.attribution!==ADDRESS_LOOKUP_ATTRIBUTION||data.attribution_url!==ADDRESS_LOOKUP_ATTRIBUTION_URL)return null;
 const {minimum_query_length:min,maximum_query_length:max,maximum_results:limit}=data;
 if(!Number.isInteger(min)||min<3||!Number.isInteger(max)||max<min||max>120||!Number.isInteger(limit)||limit<1||limit>5)return null;
 return Object.freeze({min,max,limit,provider:ADDRESS_LOOKUP_PROVIDER,attribution:ADDRESS_LOOKUP_ATTRIBUTION,attributionUrl:ADDRESS_LOOKUP_ATTRIBUTION_URL,typeahead:data.typeahead_allowed===true});
}

export function addressSearchDraft(fields,config){
 if(!config||!fields)return {valid:false,reason:"Online address search is unavailable."};
 const query=clean(fields.query,config.max),city=clean(fields.city,100),state=clean(fields.state,2),postal=clean(fields.postal,5);
 if(query===null||city===null||state===null||postal===null)return {valid:false,reason:"Enter only a place or address and optional city, state or ZIP."};
 if(query.length<config.min)return {valid:false,reason:"Type at least "+config.min+" characters."};
 // A place query must not carry an email or links; no purpose/notes field exists.
 if(/(?:[a-z]+:\/\/|www\.|\S+@\S+)/i.test(query)||/(?:[a-z]+:\/\/|www\.|\S+@\S+)/i.test(city))return {valid:false,reason:"Enter a place or address only, not links or contact information."};
 const region=state.toUpperCase();
 if(city&&!region)return {valid:false,reason:"Choose a state if you enter a city."};
 if(region&&!US_STATES.has(region))return {valid:false,reason:"Use a two-letter U.S. state code."};
 if(postal&&!ZIP.test(postal))return {valid:false,reason:"Use a five-digit ZIP code."};
 const value={query,city,state:region,postal_code:postal};
 return {valid:true,fields:Object.freeze(value),key:JSON.stringify([query,city,region,postal])};
}

export function addressSearchPayload(draft,consent,requestId){
 if(consent!==true||!draft?.valid||typeof requestId!=="string"||!UUID4.test(requestId))return null;
 // Only these explicitly entered fields leave the browser.
 const {query,city,state,postal_code}=draft.fields||{};
 if([query,city,state,postal_code].some(value=>typeof value!=="string"))return null;
 return {query,city,state,postal_code,consent:true,request_id:requestId};
}

export function verifiedAddressSearchResults(data,config,requestId){
 if(!config||!data||typeof requestId!=="string"||!UUID4.test(requestId)||data.request_id!==requestId||data.attribution!==config.attribution||data.attribution_url!==config.attributionUrl||!Array.isArray(data.results)||data.results.length>config.limit)return null;
 const seen=new Set(),rows=[];
 for(const item of data.results){
  const street=clean(item?.address_line1,220),city=clean(item?.city,100),state=clean(item?.state,2),zip=clean(item?.postal_code,10),country=clean(item?.country,2),formatted=clean(item?.formatted_address,500);
  if(!street||!city||!state||!US_STATES.has(state)||!zip||!RESULT_ZIP.test(zip)||country!=="US"||!formatted||item.data_attribution!==ADDRESS_DATA_ATTRIBUTION||item.data_attribution_url!==ADDRESS_DATA_ATTRIBUTION_URL)return null;
  const key=JSON.stringify([street.toLowerCase(),city.toLowerCase(),state,zip,country]);
  if(seen.has(key))continue;
  seen.add(key);
  // Deliberately display the supplied structured address, not arbitrary provider
  // properties, coordinates or a fabricated availability/authorization receipt.
  const address=[street,city,state+" "+zip].join(", ");
  rows.push(Object.freeze({key,addressLine1:street,city,state,postalCode:zip,country,formattedAddress:address}));
 }
 return rows;
}
