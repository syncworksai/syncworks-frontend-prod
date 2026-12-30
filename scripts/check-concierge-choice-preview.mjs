import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {CONTACT_CHOICES,reviewChoices,reviewContactChoices,legacyContactPreference,privateAppointmentIntent,reviewPrivateAppointment} from "../src/components/requests/new-request/conciergeChoicePreviewModel.mjs";
test("one and multi choose only explicit known values; manual fallback requires separate answer",()=>{
 const options=[{id:"yes"},{id:"no"}];
 assert.equal(reviewChoices({options,selected:[]}),null);assert.equal(reviewChoices({options,selected:["yes","no"]}),null);
 assert.deepEqual(reviewChoices({options,selected:["yes"]}),{selected:["yes"],manual:""});
 assert.deepEqual(reviewChoices({options,selected:["no","yes"],multiple:true}),{selected:["yes","no"],manual:""});
 assert.equal(reviewChoices({options,selected:["manual"],manualAllowed:true}),null);
 assert.deepEqual(reviewChoices({options,selected:["manual"],manualAllowed:true,manual:"Different time"}),{selected:["manual"],manual:"Different time"});
 for(const selected of [["bogus"],["yes","yes"],["manual"]])assert.equal(reviewChoices({options,selected,multiple:true}),null);
});
test("contact review only selected data with explicit consent and all legacy limitations",()=>{
 const data={channels:["email","text"],email:"synthetic@example.invalid",phone:"555 010 1234",consent:true,other:"private"};
 assert.equal(reviewContactChoices({...data,consent:false}),null);
 assert.deepEqual(reviewContactChoices({...data,channels:["email"]}),{channels:["email"],email:data.email,contactReviewConfirmed:true,status:"LOCAL_REVIEW_ONLY",sent:false});
 assert.deepEqual(reviewContactChoices({...data,channels:["text"]}),{channels:["text"],phone:data.phone,contactReviewConfirmed:true,status:"LOCAL_REVIEW_ONLY",sent:false});
 assert.deepEqual(reviewContactChoices(data),{channels:["email","text"],email:data.email,phone:data.phone,contactReviewConfirmed:true,status:"LOCAL_REVIEW_ONLY",sent:false});
 assert.equal(reviewContactChoices({...data,email:"bad"}),null);assert.equal(reviewContactChoices({...data,phone:"unknown"}),null);
 for(const {id} of CONTACT_CHOICES)assert.equal(legacyContactPreference([id]),id);
 assert.equal(legacyContactPreference(["text","call"]),"either");
 for(const s of [["email","call"],["email","text"],["email","call","text"],[]])assert.equal(legacyContactPreference(s),null);
});
test("private routine appointment plan excludes symptoms/reason/insurance and danger stops",()=>{
 for(const q of ["eye doctor","need an optometrist","doctor appointment","I need a doctor's appointment"])assert.equal(privateAppointmentIntent(q),"PRIVATE_APPOINTMENT_PLAN");
 for(const q of ["eye doctor medical emergency","cannot breathe","immediate danger"])assert.equal(privateAppointmentIntent(q),"EXPLICIT_DANGER");
 assert.equal(privateAppointmentIntent("get my car cleaned"),"UNKNOWN");
 const draft={preferredDate:"2027-01-02",preferredTime:"10:30",clinic:"Example clinic",medicalHistory:"not included",insurance:"not included"};
 assert.deepEqual(reviewPrivateAppointment(draft),{preferredDate:draft.preferredDate,preferredTime:draft.preferredTime,clinic:draft.clinic,status:"PRIVATE_LOCAL_PLAN_ONLY",sent:false,appointmentConfirmed:false});
 assert.equal(reviewPrivateAppointment({...draft,preferredDate:"2027-02-31"}),null);
 assert.equal(reviewPrivateAppointment({...draft,preferredTime:"25:01"}),null);
});
test("prototype has no API, storage, submit or automatic external effects",()=>{
 for(const name of ["ConciergeChoicePreview.jsx","conciergeChoicePreviewModel.mjs"]){const src=readFileSync(new URL("../src/components/requests/new-request/"+name,import.meta.url),"utf8");assert.doesNotMatch(src,/fetch\(|api\.(?:post|get|patch)|localStorage|sessionStorage|mailto:|tel:|sms:|useEffect\(/);}
});
