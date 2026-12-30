// Explicit user-attested monthly bill arrears only. Empty input leaves the
// original metadata untouched. Zero means user recorded no current arrears.
export function recordedBillArrearsPatch(item={},value,changed=false){
 if(!changed||value==null||String(value).trim()==="")return {};
 const raw=String(value).trim();
 if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(raw))throw Error("Enter a nonnegative arrears amount with up to two decimal places.");
 const prior=item.metadata;
 if(prior!==null&&prior!==undefined&&(typeof prior!=="object"||Array.isArray(prior)))throw Error("Bill details could not be verified; refresh before updating arrears.");
 return {metadata:{...(prior||{}),past_due_amount:Number(raw).toFixed(2)}};
}
