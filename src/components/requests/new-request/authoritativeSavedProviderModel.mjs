// Only the current authenticated server receipt may supply a saved-provider
// suggestion. No fallback to URL, local radius, account contact list or cached
// business records. A matching receipt is not an availability guarantee.
const MATCHES={LEGACY:new Set(["LEGACY_EXACT_ZIP"]),COMBINED:new Set(["EXPLICIT_ZIP","PRIMARY_ZIP","LOCAL_RADIUS"]),ZIP_ONLY:new Set(["EXPLICIT_ZIP"])};
export function exactServicePostal(value){
 const raw=String(value||"").trim();
 return /^[0-9]{5}(?:-[0-9]{4})?$/.test(raw)?raw.slice(0,5):"";
}
export function savedEligibilityQuery(service,postal,preference=""){
 const raw=String(service?.categoryId||"");
 const categoryId=Number(raw),serviceZip=exactServicePostal(postal);
 if(service?.exactCategoryResolved===false||!Number.isSafeInteger(categoryId)||categoryId<=0||String(categoryId)!==raw||!serviceZip||typeof preference!=="string")return null;
 return {categoryId,serviceZip,preference,key:JSON.stringify([categoryId,serviceZip,preference])};
}
export function authoritativeSavedCandidates(data,query){
 if(!query||!data||data.category_id!==query.categoryId||data.service_zip!==query.serviceZip||data.preference!==query.preference||data.coverage_availability_verified!==false||!Number.isSafeInteger(data.unknown_radius_count)||data.unknown_radius_count<0||!Array.isArray(data.candidates)||data.candidates.length>25)return null;
 const seen=new Set(),rows=[];
 for(const item of data.candidates){
  if(!Number.isSafeInteger(item?.business_id)||item.business_id<=0||typeof item.business_name!=="string"||!item.business_name.trim()||!Object.hasOwn(MATCHES,item.coverage_mode)||!MATCHES[item.coverage_mode].has(item.coverage_match)||seen.has(item.business_id))return null;
  seen.add(item.business_id);rows.push({id:item.business_id,name:item.business_name,coverageMode:item.coverage_mode,coverageMatch:item.coverage_match,saved_source:"account"});
 }
 return {rows,unknownRadiusCount:data.unknown_radius_count};
}
