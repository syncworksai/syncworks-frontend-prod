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

// Deterministic guided questions reuse the canonical business-create form.
export const BUSINESS_GUIDED_STEPS=Object.freeze([
 {question:"What is your business called?",why:"Customers and team members need to recognize the correct company."},
 {question:"Where should business messages go?",why:"Use an accurate email to receive company updates and support follow-ups. A different email does not change your sign-in."},
 {question:"What is the business phone number?",why:"A correct contact number helps customers reach the business. This is optional."},
 {question:"Where does the business operate?",why:"A correct service ZIP helps match local work and prevents requests outside your area."},
 {question:"Would you like local customer requests?",why:"Marketplace can match eligible requests to your services and coverage. Review each request before accepting."},
 {question:"Does everything look right?",why:"Review your information before creating the company. Edit anything that is wrong."},
]);
export function businessGuidedError(form,step){
 if((step===0||step===5)&&!String(form.name||"").trim())return "Enter your business name.";
 if((step===1||step===5)&&form.business_email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.business_email.trim()))return "Enter a valid contact email or leave it blank.";
 if((step===3||step===5)&&!/^\d{5}(?:-?\d{4})?$/.test(String(form.base_zip||"").trim()))return "Enter a valid five-digit US ZIP code.";
 return "";
}
