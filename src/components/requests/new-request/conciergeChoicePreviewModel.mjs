// Pure, unmounted review contract. No network, storage, dispatch or legacy write.
export const CONTACT_CHOICES=Object.freeze([{id:"email",label:"Email"},{id:"call",label:"Phone call"},{id:"text",label:"Text message"}]);
const clean=(raw,max)=>typeof raw==="string"&&raw.trim().length<=max&&!/[\u0000-\u001f]/.test(raw)?raw.trim():null;
export function reviewChoices({options=[],selected=[],multiple=false,manualAllowed=false,manual=""}={}){
 if(!Array.isArray(options)||!Array.isArray(selected))return null;
 const ids=options.map(option=>option?.id);
 if(ids.some(id=>typeof id!=="string"||!id||id==="manual")||new Set(ids).size!==ids.length)return null;
 const validIds=new Set(manualAllowed?[...ids,"manual"]:ids);
 if(selected.some(id=>!validIds.has(id))||new Set(selected).size!==selected.length||!selected.length||(!multiple&&selected.length!==1))return null;
 const value=selected.includes("manual")?clean(manual,200):"";
 if(value===null||(selected.includes("manual")&&!value))return null;
 return Object.freeze({selected:Object.freeze([...ids,"manual"].filter(id=>selected.includes(id))),manual:value});
}
export function reviewContactChoices({channels=[],email="",phone="",consent=false}={}){
 const selected=reviewChoices({options:CONTACT_CHOICES,selected:channels,multiple:true});
 if(!selected||consent!==true)return null;
 const needEmail=selected.selected.includes("email"),needPhone=selected.selected.some(id=>id==="call"||id==="text");
 const reviewedEmail=needEmail?clean(email,254):"",reviewedPhone=needPhone?clean(phone,40):"";
 if(needEmail&&(!reviewedEmail||!/^\S+@[^\s@]+\.\S+$/.test(reviewedEmail)))return null;
 if(needPhone&&(!reviewedPhone||!/^\+?[\d\s().-]+$/.test(reviewedPhone)||reviewedPhone.replace(/\D/g,"").length<7||reviewedPhone.replace(/\D/g,"").length>15))return null;
 // Only selected contact values exist in this local receipt. No implicit mail, phone or text consent.
 return Object.freeze({channels:selected.selected,...(needEmail?{email:reviewedEmail}:{}),...(needPhone?{phone:reviewedPhone}:{}),contactReviewConfirmed:true,status:"LOCAL_REVIEW_ONLY",sent:false});
}
export function legacyContactPreference(channels){
 const selected=reviewChoices({options:CONTACT_CHOICES,selected:channels,multiple:true});
 if(!selected)return null;
 if(selected.selected.length===1)return selected.selected[0];
 if(selected.selected.length===2&&selected.selected.includes("call")&&selected.selected.includes("text"))return "either";
 return null; // email + phone choices cannot be represented by the legacy API.
}
const norm=value=>String(value||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function privateAppointmentIntent(text){
 const q=norm(text);
 // Narrow explicit-danger language only; never a diagnostic or medical urgency classifier.
 if(/\b(?:medical emergency|emergency|life threatening|immediate danger|cannot breathe|can t breathe|severe bleeding|unconscious)\b/.test(q))return "EXPLICIT_DANGER";
 if(/\b(?:eye doctor|optometrist|ophthalmologist|doctor appointment|medical appointment|doctor s appointment|appointment with (?:my |a )?doctor)\b/.test(q))return "PRIVATE_APPOINTMENT_PLAN";
 return "UNKNOWN";
}
export function reviewPrivateAppointment({preferredDate="",preferredTime="",clinic=""}={}){
 const date=clean(preferredDate,10),time=clean(preferredTime,5),knownClinic=clean(clinic,120);
 if(date===null||time===null||knownClinic===null||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const d=new Date(date+"T00:00:00Z");if(Number.isNaN(+d)||d.toISOString().slice(0,10)!==date)return null;
 return Object.freeze({preferredDate:date,preferredTime:time,...(knownClinic?{clinic:knownClinic}:{}),status:"PRIVATE_LOCAL_PLAN_ONLY",sent:false,appointmentConfirmed:false});
}
