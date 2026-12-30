export const TERRITORY_ZIP_LIMIT=500;
const ZIP=/^[0-9]{5}$/;
const MODES=new Set(["LEGACY","EXPLICIT_ZIP"]);
export function parseTerritoryZipList(value){
 const codes=String(value??"").split(/[,;\s]+/).filter(Boolean);
 if(codes.length>TERRITORY_ZIP_LIMIT)return {valid:false,error:"Enter at most 500 ZIP codes."};
 if(codes.some(code=>!ZIP.test(code)))return {valid:false,error:"Every ZIP must contain exactly five digits. No ZIP+4, cities or ranges."};
 if(new Set(codes).size!==codes.length)return {valid:false,error:"Remove duplicate ZIP codes before saving."};
 return {valid:true,zipCodes:codes};
}
export function ownerTerritoryReceipt(data,businessId){
 if(!data||!Number.isSafeInteger(data.business_id)||String(data.business_id)!==String(businessId)||data.can_edit!==true||!MODES.has(data.mode)||data.coverage_availability_verified!==false||typeof data.base_zip!=="string"||!Number.isSafeInteger(data.service_radius_miles)||!Array.isArray(data.zip_codes)||data.zip_codes.length>TERRITORY_ZIP_LIMIT||data.zip_codes.some(code=>typeof code!=="string"||!ZIP.test(code))||new Set(data.zip_codes).size!==data.zip_codes.length)return null;
 if(data.mode==="LEGACY"&&data.zip_codes.length)return null;
 return {businessId:String(data.business_id),mode:data.mode,zipCodes:[...data.zip_codes],baseZip:data.base_zip,radius:data.service_radius_miles,canEdit:true};
}
export function verifiedTerritorySave(data,businessId,expected){
 const receipt=ownerTerritoryReceipt(data,businessId);
 return receipt&&receipt.mode==="EXPLICIT_ZIP"&&Array.isArray(expected)&&expected.length===receipt.zipCodes.length&&expected.every(code=>receipt.zipCodes.includes(code))?receipt:null;
}
