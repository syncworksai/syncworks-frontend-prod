import {FLAT_MARKETPLACE_SERVICES} from "../components/requests/new-request/requestMarketplaceCatalog.js";

// Samples are isolated UI fixtures, never provider requests. Catalog labels are
// copied from frontend planning vocabulary, not a claim of backend resolution.
const q=(id,question,answer,options=[])=>({id,question,answer,options});
const demoLocation="Example Home · 100 Demo Street";
const demoVenue="Example Venue · 200 Demo Avenue";
const phone=q("phone","What phone number can the provider reach you at?","(202) 555-0147");
const timing=q("time","When do you need this?","Tomorrow at 10:00 AM (sample)");
const details=q("details","Anything else the provider should know?","Please confirm availability before any appointment.");
const location=q("location","Where do you need service?",demoLocation);
const start=leaf=>q("service","What would you like the provider to help with?",leaf.label+" (sample)");
const emergencyWarning="This is not emergency dispatch. If there is immediate danger, move away from the hazard and contact local emergency services.";

const FAMILIES={
  emergency_home:leaf=>[start(leaf),q("safe","Is anyone in immediate danger?","No immediate danger in this fictional example."),q("scope","What area is affected?","A single area of the example property."),location,timing,phone,details],
  plumbing:leaf=>[start(leaf),q("problem","What is happening with the plumbing?","The fixture is not working normally."),q("scope","Is water actively leaking or backing up?","No active leak in this example."),location,timing,phone,details],
  hvac:leaf=>[start(leaf),q("problem","What is happening with the heating or cooling system?","The system is not working as expected."),q("scope","When did you first notice it?","Yesterday (sample)."),location,timing,phone,details],
  electrical:leaf=>[start(leaf),q("problem","What stopped working or what electrical installation do you need?","One outlet has stopped working."),q("scope","Which room or how many areas are affected?","One room in the example home."),q("hazard","Any smoke, sparks or burning smell?","No, none in this fictional example."),location,timing,phone,details],
  handyman:leaf=>[start(leaf),q("scope","What needs to be repaired or installed, and how many items?","One item in the example home."),q("materials","Do you already have the materials or should the provider quote them?","Please include materials in the sample quote."),location,timing,phone,details],
  roofing_gutters:leaf=>[start(leaf),q("scope","What area or part of the roof or gutter needs attention?","The front of a one-story example home."),q("condition","Is there visible damage, an active leak or a safety concern?","No immediate hazard in this sample."),location,timing,phone,details],
  appliance:leaf=>[start(leaf),q("appliance","What appliance type, make or model is involved?","A fictional standard home appliance; model unknown."),q("problem","What problem are you noticing or what needs installation?","It's not operating normally."),location,timing,phone,details],
  painting_flooring:leaf=>[start(leaf),q("scope","Which rooms, surfaces or areas need work?","Two example interior rooms."),q("finish","Approximate size, desired finish or material?","About 300 square feet; provider to advise."),location,timing,phone,details],
  lawn_landscaping:leaf=>[start(leaf),q("yard","What size yard and which areas need service?","A quarter-acre example yard, front and back."),q("frequency","One-time help or regular visits?","One-time visit (sample)."),location,timing,phone,details],
  tree_services:leaf=>[start(leaf),q("tree","How many trees or how much brush is involved?","One medium tree and a small brush pile."),q("hazard","Are there nearby buildings, utility lines or immediate hazards?","No utility line or immediate hazard in this sample."),location,timing,phone,details],
  junk_hauling:leaf=>[start(leaf),q("items","What items and approximate amount need to be hauled?","Two boxes and one small piece of furniture."),q("access","Any stairs, access restrictions or special disposal needs?","Ground-floor access; no hazardous material."),location,timing,phone,details],
  exterior_services:leaf=>[start(leaf),q("scope","Which outdoor surfaces or areas need attention?","One example exterior area."),q("size","Approximate size or other conditions the provider should know?","Small single-property job; quote requested."),location,timing,phone,details],
  cleaning_services:leaf=>[start(leaf),q("rooms","How many rooms or roughly how large is the area?","Three rooms; roughly 1,000 square feet."),q("requirements","Any special cleaning requirements, surfaces or pets?","Ordinary surfaces; no special product requirements."),location,timing,phone,details],
  real_estate_services:leaf=>[start(leaf),q("objective","What is your goal or what information would you like from a professional?","An introductory conversation about the selected service."),q("area","Which general area or example property is involved?","Example neighborhood; no personal property details."),timing,phone,q("details","Anything else? No income, account or identity numbers are needed here.","Please explain the next steps for an initial consultation.")],
  pm_services:leaf=>[start(leaf),q("property","Which type of property or area is involved?","Fictional residential property · common area."),q("access","What does the vendor need to know about authorized access?","Contact the authorized manager before any visit."),location,timing,phone,details],
  auto_services:leaf=>[start(leaf),q("vehicle","What vehicle make, model and year is involved?","Fictional 2021 midsize sedan."),q("problem","What service or symptom do you need help with?","Please evaluate the requested problem and quote the work."),q("safe","Is the vehicle parked somewhere safe and accessible?","Yes, at the example service area."),location,timing,phone,details],
  pet_services:leaf=>[start(leaf),q("pet","What kind of pet, breed and size are involved?","One medium mixed-breed dog."),q("handling","Any special care or handling needs the provider should know?","Calm dog; please allow time to settle."),location,timing,phone,details],
  tutoring_services:leaf=>[start(leaf),q("level","What subject, level and general goal?","Beginner level; improve confidence and understanding."),q("mode","In-person or online sessions?","Online lessons (sample).",["Online lessons (sample)","In-person lessons (sample)"]),timing,phone,q("details","Any other learning requirements? No learner identity details needed.","An introductory session to discuss goals.")],
  restaurant_services:leaf=>[start(leaf),q("food","How many people or portions, and any general dietary requirements?","Four people; no stated dietary restrictions."),q("fulfillment","Pickup, delivery or on-site request, as applicable?","Please confirm the supported option before any order."),timing,phone,details],
  local_retail:leaf=>[start(leaf),q("item","What type of item, size or quantity do you need?","Two units of an example household item."),q("fulfillment","Pickup, delivery or quote only?","Quote first (sample).",["Quote first (sample)","Local pickup (sample)","Local delivery (sample)"]),timing,phone,details],
  outdoor_supplies:leaf=>[start(leaf),q("quantity","What material and approximate quantity do you need?","Two cubic yards, to be confirmed."),q("access","Is pickup or delivery preferred, and is the delivery area accessible?","Delivery preferred; ground-level access in the sample."),location,timing,phone,details],
  beauty_services:leaf=>[start(leaf),q("style","What treatment, style or goal are you interested in?","A standard introductory appointment."),q("mode","Would you prefer a shop appointment or a mobile visit if offered?","Shop appointment (sample).",["Shop appointment (sample).","Mobile visit (sample)."]),timing,phone,details],
  event_services:leaf=>[start(leaf),q("event","What type of event and how many guests?","Small birthday celebration, around 30 guests."),q("scope","What style, coverage or equipment would you like?","Please quote basic coverage."),q("venue","Where will the event take place?",demoVenue),timing,phone,details],
  business_help:leaf=>[start(leaf),q("scope","What type of business support and general scope do you need?","One initial consultation for a fictional small business."),q("mode","Would you prefer in-person or virtual help?","Virtual introduction (sample).",["Virtual introduction (sample).","In-person meeting (sample)."]),timing,phone,q("details","Any other requirements? Please don't share credentials or confidential records.","Discuss requirements and quote the next steps.")],
  tech_services:leaf=>[start(leaf),q("device","What device, software or network needs help?","A fictional home device."),q("problem","What are you experiencing or what needs to be set up?","The selected service needs a professional assessment."),q("mode","Remote support or onsite assistance if offered?","Onsite help (sample).",["Onsite help (sample).","Remote help (sample)."]),timing,phone,q("details","Anything else? Do not share passwords or access codes.","Please provide a quote before beginning the work.")],
  errand_services:leaf=>[start(leaf),q("scope","What items or tasks are involved?","One ordinary errand; no persons or hazardous items to transport."),q("area","What general pickup, drop-off or service area?","Example Point A to Example Point B."),timing,phone,details],
  custom_request:leaf=>[q("scope","Can you describe the kind of help you need?","I need a quote for assembling two example shelves."),q("requirements","Any relevant scope or constraints?","One small task; provider to confirm."),location,timing,phone,details]
};

const rideSteps=[
 q("destination","Where to?","Example Office · 200 Demo Avenue"),
 q("pickup","Where are you coming from?",demoLocation),
 q("time","When do you need the ride?","Today at 3:00 PM (sample)"),
 phone,q("details","Any other details?","Two riders and one small bag.")
];
const ride={key:"ride",label:"Taxi / ride",initial:"I need a ride.",family:"Illustrative concept · not a live catalog service",questions:rideSteps,savedProvider:"Big City Taxi (TEST)",warning:"Passenger ride booking, driver dispatch and fare payment are unavailable here."};

const SPECIFICS={
 hvac_ac_not_cooling:{initial:"I need someone to look at my AC.",steps:()=>[
   q("problem","What issue are you having?","The AC is running but not cooling."),
   location,q("time","When would you like someone to come?","Today, if available (sample)"),phone,
   q("details","Anything else they should know?","Outdoor unit is accessible.")
 ]},
 plumbing_leak_repair:{initial:"I need a plumber.",steps:()=>[
   q("problem","What plumbing issue do you need help with?","The kitchen sink is leaking."),
   location,q("time","When would you like someone to come?","Tomorrow morning (sample)"),phone,
   q("details","Anything else they should know?","Water is turned off under the sink.")
 ]},
 dog_grooming:{initial:"I need to get my dog groomed.",steps:choices=>[
   q("breed","What breed is your dog?","Golden retriever"),
   q("size","What size and coat type?","Large dog, long coat"),
   q("groom","What type of grooming do you need?","Bath, brush and nail trim",["Bath, brush and nail trim","Full groom and haircut","Nail trim only"]),
   q("mode","Would you prefer a mobile groomer or drop-off at a salon?","Mobile groomer comes to me",["Mobile groomer comes to me","Drop off at a grooming salon"]),
   (choices.mode==="Drop off at a grooming salon"?q("location","What general area should the salon be in?","Example City · ZIP 00000"):q("location","Where would the mobile groomer visit?",demoLocation)),
   q("time","What date and time would work for grooming?","Saturday at 10:00 AM (sample)"),phone,
   q("details","Any allergies, special handling or other details?","Shy around dryers; please allow time to settle.")
 ]},
 notary:{initial:"I need a notary.",steps:choices=>[
   q("type","What general kind of notarization are you requesting? No document contents or ID numbers.","General signature acknowledgment (fictional document)."),
   q("count","How many documents and signers are involved?","One document, two adult signers."),
   q("mode","Would you prefer mobile notary service or an office appointment?","Mobile notary visit",["Mobile notary visit","Office appointment"]),
   choices.mode==="Office appointment"?q("location","What general area should the notary office be in?","Example City · ZIP 00000"):q("location","Where should the mobile notary meet you?",demoLocation),
   q("time","What date and time would work?","Tomorrow at 2:00 PM (sample)"),phone,q("details","Anything else the notary should know? No sensitive document or identity details.","Please confirm what identification is required before meeting.")
 ],warning:"General appointment planning only, not legal advice. The notary verifies signer identity and eligibility. Do not share document contents, IDs or SSNs in chat."},
 photography:{initial:"I need a photographer.",steps:()=>[
   q("occasion","What kind of photography do you need?","Birthday event",["Birthday event","Wedding / engagement","Family portraits","Business headshots","Product photos"]),
   q("style","What photography style are you looking for?","Natural, candid photos with some posed portraits."),
   q("headcount","How many people should be covered?","About 30 guests."),
   q("venue","Where will the shoot or event take place?",demoVenue),
   q("time","What date, start time and duration?","Saturday at 4:00 PM for two hours (sample)"),
   phone,q("details","Any shot list, delivery preference or other details?","A few group photos and a digital gallery.")
 ]},
 real_estate_photography:{initial:"I need listing photos for a property.",steps:()=>[
   q("style","What type and style of listing photography is needed?","Interior and exterior real-estate photos."),
   q("size","What approximate property size or room count?","Three-bedroom sample home."),
   q("venue","Where will the photographer meet the authorized contact?",demoLocation),timing,phone,details
 ]},
 videography:{initial:"I need a videographer.",steps:()=>[
   q("event","What event or content are you filming?","A small fictional celebration."),
   q("style","What style and final deliverables?","A short highlight video; digital delivery."),
   q("headcount","How many attendees and how long should filming last?","About 30 guests; two hours."),
   q("venue","Where is the event?",demoVenue),timing,phone,details
 ]},
 tax_help:{initial:"I need help with tax preparation.",steps:()=>[
   q("scope","Personal or business tax help, and which general filing period?","Personal filing for the last tax year (fictional)."),
   q("mode","What kind of consultation would you prefer?","A virtual introductory consultation."),
   timing,phone,q("details","Any general questions? Do not share SSNs, account details or tax documents.","Please explain the information needed using a secure process.")
 ],warning:"The provider confirms requirements. Do not share private tax records or identity numbers in this demo."},
 bookkeeping:{initial:"I need bookkeeping help.",steps:()=>[
   q("scope","What sort of business and general bookkeeping support?","Fictional small service business; monthly records."),
   q("period","Which time period or general task?","One month of categorization; no actual records."),
   timing,phone,details
 ],warning:"Do not share account or transaction details here."},
 camera_install:{initial:"I need help installing a camera.",steps:()=>[
   q("scope","What type and number of cameras need installation?","Two example exterior security cameras."),
   q("area","Where should the provider assess mounting and coverage?","The entry and parking area of a fictional property."),
   q("privacy","Are you authorized to install cameras at the location?","Yes, in this fictional example; no private areas."),location,timing,phone,details
 ]}
};

const LEAVES=new Map(FLAT_MARKETPLACE_SERVICES.map(leaf=>[leaf.key,leaf]));
export const PRIVATE_CATALOG_ROWS=Object.freeze(FLAT_MARKETPLACE_SERVICES.map(({key,label,categoryLabel,categoryKey,verticalLabel,verticalKey,searchBlob})=>Object.freeze({key,label,categoryLabel,categoryKey,verticalLabel,verticalKey,searchBlob})));
export const PRIVATE_DEMO_SHORTCUTS=Object.freeze([["ride","Taxi / ride"],["hvac_ac_not_cooling","HVAC"],["plumbing_leak_repair","Plumbing"]]);
const SAVED_PROVIDER_EXAMPLES=Object.freeze({hvac_ac_not_cooling:"Example HVAC Service (TEST)",plumbing_leak_repair:"Example Plumbing Service (TEST)",electrical_outlet:"Example Electrical Service (TEST)",photography:"Example Photography Studio (TEST)"});
export function fictionalSavedOutcome(provider){return "Demo result: Sample request would be routed to "+provider+" after approval. Keep Notifications on for updates; an email update could be sent once connected, if enabled. No actual provider was contacted, booking confirmed, notification or email sent."}
export const PRIVATE_DEMO_OUTCOMES=Object.freeze({
 marketplace:"Demo result: We would route your request to eligible Marketplace providers. Keep Notifications on for updates; an email update could be sent once connected, if enabled. No actual provider match, notification or email occurred.",
 noMatch:"Demo result: No available provider in the example area. In the intended workflow, we would let you know in Notifications if nobody can help. No real availability check, notification or email occurred."
});

export function privateDemoScenario(key,choices={}){
 if(key==="ride")return ride;
 const leaf=LEAVES.get(key);
 if(!leaf)return null;
 const family=FAMILIES[leaf.categoryKey],specific=SPECIFICS[key];
 if(!family&&!specific)return null;
 return {key,label:leaf.label,initial:specific?.initial||("Can you help me with "+leaf.label.toLowerCase()+"?"),family:leaf.verticalLabel+" · "+leaf.categoryLabel,savedProvider:key==="dog_grooming"?(choices.mode==="Drop off at a grooming salon"?"Example Grooming Salon (TEST)":"Example Mobile Groomer (TEST)"):(SAVED_PROVIDER_EXAMPLES[key]||null),warning:specific?.warning||(/^(emergency|electrical|tree_services)/.test(leaf.categoryKey)?emergencyWarning:""),questions:specific?specific.steps(choices):family(leaf)};
}

export function privateDemoSearch(value){
 const terms=String(value||"").toLowerCase().trim().split(/\s+/).filter(Boolean);
 return PRIVATE_CATALOG_ROWS.filter(row=>!terms.length||terms.every(term=>row.searchBlob.includes(term)));
}
export function sampleAnswer(step,choices={}){
 return step.options.includes(choices[step.id])?choices[step.id]:step.answer;
}
