export function leadPreviewReceipt(payload,businessId){
 if(!payload||String(payload.business_id)!==String(businessId)||!Array.isArray(payload.rows)||!payload.counts)return null;
 const counts=payload.counts;
 if(!["total","new","other","won"].every(key=>Number.isSafeInteger(counts[key])&&counts[key]>=0))return null;
 if(counts.new+counts.other+counts.won!==counts.total||payload.rows.length>100||payload.rows.length>counts.total||payload.rows.some(row=>!row||row.id==null))return null;
 return {counts:{total:counts.total,new:counts.new,other:counts.other,won:counts.won},rows:payload.rows};
}
