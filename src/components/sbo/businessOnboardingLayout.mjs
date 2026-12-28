// Phone-specific onboarding values never treat booleans or their legacy text as contact data.
export function onboardingPhoneValue(value){
 if(typeof value!=="string")return "";
 const text=value.trim();
 return /^(?:true|false|null|undefined)$/i.test(text)?"":text;
}
export function onboardingFocusScroll(scrollRect,fieldRect,padding=12){
 if(!scrollRect||!fieldRect)return 0;
 const top=scrollRect.top+padding,bottom=scrollRect.bottom-padding;
 if(fieldRect.bottom>bottom)return Math.ceil(fieldRect.bottom-bottom);
 if(fieldRect.top<top)return Math.floor(fieldRect.top-top);
 return 0;
}

// Empty search is browsing, never a guessed list of best matches.
export function serviceSelectionPage(rows,query,group,page,pageSize=5){
 const q=String(query||"").trim().toLowerCase();
 const active=!!q||!!group;
 const found=active?rows.filter(row=>q?[row.name,row.key,row.path,row.parentName].filter(Boolean).join(" ").toLowerCase().includes(q):(row.parentName||"Other services")===group):[];
 const pages=Math.max(1,Math.ceil(found.length/pageSize));
 const index=Math.min(pages-1,Math.max(0,Math.trunc(Number(page)||0)));
 return {active,total:found.length,pages,page:index,rows:found.slice(index*pageSize,(index+1)*pageSize)};
}
