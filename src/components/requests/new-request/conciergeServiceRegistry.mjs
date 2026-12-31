import {commonConciergeGroups,isNegativeConciergeRequest,isClinicalAppointmentIntent} from "./conciergeCommonPhrases.mjs";
import {KNOWN_CONCIERGE_LEAVES} from "./conciergeKnownLeaves.mjs";
import {FLAT_MARKETPLACE_SERVICES, conciergeHvacIntent, isImmediateDangerIntent, isPassengerRideIntent} from "./requestMarketplaceCatalog.js";

const norm=value=>String(value||"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
const words=value=>norm(value).replace(/\b(?:my|our|the|a|an)\b/g,"").replace(/ +/g," ").trim();
const contains=(text,phrase)=>(" "+words(text)+" ").includes(" "+words(phrase)+" ");
const question=(id,text,choices=[],optional=false)=>({id,text,choices,optional});
const group=(mode, aliases, ...questions)=>({mode,aliases,questions});
const site=(aliases,...q)=>group("SITE",aliases,...q);
const plan=(aliases,...q)=>group("PLAN",aliases,...q);

// Group keys are exact seeded backend paths (group suffix). Each verified leaf
// inherits relevant questions, never a guessed category or provider.
export const CONCIERGE_GROUPS={
 "home-property-services--plumbing":site(["plumber","plumbing"],question("problem","Where is the plumbing issue (fixture or room)?"),question("leak","Is there active leaking or backing up?"),question("onset","When did the issue begin?")),
 "home-property-services--electrical":site(["electrician","electrical"],question("problem","Which outlet, fixture or circuit needs attention?"),question("scope","Is it affecting one room or multiple areas?"),question("hazard","Any smoke, sparks, burning smell or immediate danger?",["No","Yes","Not sure"])),
 "home-property-services--hvac":site(["hvac","heating and air"],question("system","What system or equipment needs service?"),question("symptom","What is happening with the system?"),question("onset","When did it start?",[],true)),
 "home-property-services--handyman":site(["handyman","home repair"],question("item","What item or area needs work?"),question("scope","What needs repairing or installing, and how many items?")),
 "home-property-services--roofing":site(["roofing","roofer","gutter"],question("location","Which part of the roof or gutter needs attention?"),question("condition","What problem have you noticed, and when?")),
 "home-property-services--windows-and-doors":site(["windows and doors","door repair"],question("item","Which window, door or lock needs work?"),question("condition","What is wrong with it?")),
 "home-property-services--insulation":site(["insulation"],question("area","Which area needs insulation work?"),question("size","Approximate area or property size?",[],true)),
 "home-property-services--foundation-repair":site(["foundation repair"],question("condition","What cracks, movement or other concerns have you noticed?"),question("area","Where on the property is the issue?")),
 "home-property-services--appliance-repair":site(["appliance repair"],question("appliance","What brand or model is the appliance, if known?",[],true),question("symptom","What is it doing or not doing?")),
 "home-property-services--pest-control":site(["pest control"],question("pest","What pest or signs have you noticed?"),question("area","Where and how widespread is the issue?")),
 "home-property-services--pressure-washing":site(["pressure washing","power washing"],question("surface","What surface needs washing?"),question("size","Approximately how large is the area?")),
 "home-property-services--landscaping":site(["landscaping","lawn care"],question("scope","What landscaping work needs doing?"),question("size","Approximately how large is the area?")),
 "home-property-services--construction-and-remodeling":site(["construction","remodeling"],question("scope","What outcome or project scope do you want?"),question("size","Approximate area and existing condition?",[],true)),
 "home-property-services--security-and-low-voltage":site(["security installer","low voltage"],question("equipment","What equipment needs installation or service?"),question("location","Where will the equipment be installed?")),
 "home-property-services--woodworking-and-carpentry":site(["carpenter","carpentry"],question("item","What item or area needs carpentry work?"),question("size","Approximate dimensions or materials, if known?",[],true)),
 "automotive-transportation--auto-repair":site(["auto repair","mechanic"],question("vehicle","What is the vehicle year, make and model?"),question("symptom","What symptoms or work are you requesting?")),
 "automotive-transportation--mobile-mechanic":site(["mobile mechanic"],question("vehicle","What is the vehicle year, make and model?"),question("symptom","What work or symptoms are you requesting?")),
 "automotive-transportation--detailing":site(["car detailing"],question("vehicle","What kind and size of vehicle?"),question("condition","Interior, exterior or specific areas needing attention?")),
 "automotive-transportation--towing":plan(["towing","tow truck"],question("vehicle","What vehicle needs towing?"),question("pickup","Where is the vehicle now?"),question("destination","Where should it be towed?")),
 "automotive-transportation--roadside-assistance":site(["roadside assistance"],question("vehicle","What vehicle needs assistance?"),question("situation","What help is needed and is the vehicle in a safe location?")),
 "automotive-transportation--tint-wrap":site(["window tint","vehicle wrap"],question("vehicle","What vehicle year, make and model?"),question("scope","Which windows or surfaces need work?")),
 "automotive-transportation--audio-electronics":site(["car stereo","auto electronics"],question("vehicle","What vehicle year, make and model?"),question("equipment","What audio or electronic equipment needs installing?")),
 "rideshare-delivery-mobility--ride-share-driver":plan(["ride share","rideshare","taxi"],question("destination","Where to?"),question("pickup","Where are you coming from?")),
 "rideshare-delivery-mobility--package-delivery":plan(["package delivery","courier"],question("pickup","Where should the package be picked up?"),question("destination","Where should it be delivered?"),question("package","Package size and any handling requirements?")),
 "rideshare-delivery-mobility--food-delivery":plan(["food delivery","grocery delivery"],question("pickup","Which store or restaurant?"),question("destination","Where should the order be delivered?")),
 "rideshare-delivery-mobility--medical-transport":plan(["medical transport"],question("pickup","Pickup location?"),question("destination","Destination?"),question("accessibility","Any accessibility needs? Do not share medical records.",[],true)),
 "rideshare-delivery-mobility--senior-transport":plan(["senior transport"],question("pickup","Pickup location?"),question("destination","Destination?"),question("accessibility","Any accessibility needs?",[],true)),
 "family-kids-personal-care--babysitting":plan(["babysitter","babysitting"],question("schedule","What dates and hours are needed?"),question("ages","How many children and approximate age ranges (no names)?")),
 "family-kids-personal-care--nanny-services":plan(["nanny"],question("schedule","What schedule and duties are needed?"),question("ages","How many children and approximate age ranges (no names)?")),
 "family-kids-personal-care--elder-care":plan(["elder care","companion care"],question("support","What non-medical support is needed?"),question("schedule","What schedule or duration is preferred?")),
 "family-kids-personal-care--personal-assistant":plan(["personal assistant","errand running"],question("scope","What task or errand should be coordinated?"),question("place","Where and when is help needed?")),
 "family-kids-personal-care--tutoring":plan(["tutor","tutoring"],question("subject","What subject and level?"),question("format","Online or in-person, and preferred schedule?")),
 "cleaning-maintenance--residential-cleaning":site(["house cleaning","clean house","maid"],question("scope","How many rooms and what areas need cleaning?"),question("requirements","Any special cleaning requirements?",[],true)),
 "cleaning-maintenance--commercial-cleaning":site(["office cleaning","commercial cleaning"],question("scope","What type and approximate size of facility?"),question("schedule","One-time or recurring cleaning?")),
 "cleaning-maintenance--janitorial":site(["janitorial"],question("scope","What areas or supplies are involved?"),question("schedule","What frequency is needed?")),
 "cleaning-maintenance--deep-cleaning":site(["deep cleaning"],question("scope","Which rooms or surfaces need deep cleaning?"),question("condition","Any condition or special requirements?",[],true)),
 "cleaning-maintenance--move-in-move-out":site(["move out cleaning","move in cleaning"],question("size","Property size and number of rooms?"),question("vacant","Is the property empty?")),
 "cleaning-maintenance--post-construction":site(["post construction cleaning"],question("size","How large is the finished area?"),question("debris","What dust, debris or cleaning scope remains?")),
 "events-creative-lifestyle--event-planning":site(["event planning","party setup"],question("occasion","What type of event and expected guest count?"),question("venue","What setup or teardown is needed?")),
 "events-creative-lifestyle--photography":site(["photography","photographer","photos"],question("subject","Who or what will be photographed, and how many people?"),question("photoLocation","Where should the session take place?",["On-site / venue","Studio / photographer location","Not sure"]),question("duration","How long do you expect the session to last?",[],true)),
 "events-creative-lifestyle--videography":site(["videographer","videography"],question("subject","What event or subject will be filmed?"),question("duration","Expected recording duration or deliverables?",[],true)),
 "events-creative-lifestyle--dj-audio":site(["dj","sound setup"],question("occasion","What kind of event and audience size?"),question("duration","How many hours and what equipment is needed?")),
 "events-creative-lifestyle--inflatables-and-party-rentals":site(["bounce house","party rentals"],question("item","What rental and approximate number of guests?"),question("setup","What space and setup requirements are available?")),
 "business-admin-professional--bookkeeping":plan(["bookkeeping"],question("scope","What bookkeeping period or scope?"),question("system","Which accounting system, if known? Do not share account credentials.",[],true)),
 "business-admin-professional--accounting":plan(["accounting"],question("scope","What accounting task is needed?"),question("period","What reporting period or deadline?")),
 "business-admin-professional--virtual-assistant":plan(["virtual assistant"],question("scope","What administrative task is needed?"),question("schedule","How often or by when?")),
 "business-admin-professional--consulting":plan(["consulting"],question("scope","What business problem or objective needs help?"),question("deliverable","What outcome or deliverable is desired?")),
 "business-admin-professional--marketing":plan(["marketing","social media"],question("scope","What marketing project or channel?"),question("goal","What goal and timing?")),
 "business-admin-professional--crm-admin":plan(["crm","data entry"],question("scope","What CRM or data task is needed?"),question("volume","Approximate record count? Do not share private records.",[],true)),
 "business-admin-professional--notary":site(["notary","notarize","notarization"],question("document","What type of document needs notarizing? Do not share document contents or ID numbers."),question("count","How many documents or signers?"),question("notaryLocation","Where would you prefer the appointment?",["Mobile visit","Notary office / drop-in","Not sure"])),
 "business-admin-professional--insurance":plan(["insurance quote","insurance review"],question("scope","What kind of coverage or review is requested?"),question("deadline","Preferred timing? Do not enter policy or account numbers.")),
 "business-admin-professional--tax-help":plan(["tax help","tax preparer"],question("scope","Personal or business tax assistance, and which tax year?"),question("deadline","Any deadline? Do not share tax documents or IDs.")),
 "health-wellness-fitness--personal-training":plan(["personal trainer","fitness trainer"],question("goal","What general fitness goal and experience level?"),question("format","Preferred training location and schedule?")),
 "health-wellness-fitness--massage-therapy":plan(["massage"],question("scope","What type of session and duration do you prefer?"),question("format","Preferred location and schedule?")),
 "health-wellness-fitness--nutrition-coaching":plan(["nutrition coach"],question("goal","What general nutrition goal or coaching topic?"),question("format","Preferred format and schedule?")),
 "health-wellness-fitness--martial-arts":plan(["martial arts"],question("style","What style and experience level?"),question("schedule","Private lesson or coaching, and preferred schedule?")),
 "health-wellness-fitness--dance":plan(["dance lesson","dance coach"],question("style","What dance style and experience level?"),question("schedule","Preferred location and schedule?")),
 "pets-animal-services--pet-grooming":site(["pet grooming","groomer"],question("breed","What kind or breed of pet?"),question("size","How large is the pet?",["Small","Medium","Large","Extra large","Not sure"]),question("coat","What coat condition and grooming services are needed?"),question("groomLocation","Mobile grooming or would you bring your pet to a shop?",["Mobile / at my location","Shop / drop-off","Not sure"])),
 "pets-animal-services--pet-sitting":plan(["pet sitting"],question("pet","What type and number of pets?"),question("schedule","What dates, visits and care are needed?")),
 "pets-animal-services--dog-walking":site(["dog walking","dog walker"],question("dog","How many dogs and approximate size?"),question("schedule","What walk duration or frequency?")),
 "pets-animal-services--pet-training":site(["pet training","dog training"],question("pet","What type of pet and experience level?"),question("goal","What behavior or training goals?")),
 "tech-it-digital-services--computer-repair":site(["computer repair","laptop repair"],question("device","What type of device and operating system, if known?"),question("symptom","What issue are you experiencing? Do not share passwords.")),
 "tech-it-digital-services--network-setup":site(["wifi","network setup"],question("equipment","What router or network equipment is involved?"),question("symptom","What connection or setup issue needs help?")),
 "tech-it-digital-services--phone-device-help":site(["phone setup","device help"],question("device","What device model and operating system?"),question("symptom","What setup or issue needs help? Do not share passwords.")),
 "tech-it-digital-services--web-design-and-development":plan(["website design","website help"],question("scope","What website or project scope is needed?"),question("goal","What outcome and deadline?")),
};
export const CONCIERGE_LEAVES=KNOWN_CONCIERGE_LEAVES.map(leaf=>({...leaf,groupKey:leaf.key.split("--").slice(0,2).join("--")}));
const aliases={
 "home-property-services--plumbing--fix-leaking-pipe":["pipe leak","leaking pipe","plumbing leak","leak repair"],
 "home-property-services--plumbing--drain-cleaning":["clogged drain","drain clog"],
 "home-property-services--electrical--replace-outlet":["outlet replacement","replace outlet","outlet repair"],
 "home-property-services--electrical--diagnose-breaker-trip":["breaker tripping","breaker issue"],
 "home-property-services--hvac--ac-not-cooling":["AC not cooling","blowing warm air","AC stopped working"],
 "home-property-services--hvac--no-heat-diagnosis":["heater not working","no heat"],
 "home-property-services--landscaping--lawn-mowing":["mow lawn","mow my lawn","cut grass","cut my grass","lawn mowing"],
 "cleaning-maintenance--residential-cleaning--standard-house-clean":["clean house","clean my house","house cleaning","standard cleaning"],
 "pets-animal-services--pet-grooming--dog-grooming":["dog groomer","groom dog","groom my dog","dog grooming"],
 "pets-animal-services--pet-grooming--cat-grooming":["cat groomer","groom cat","groom my cat"],
 "events-creative-lifestyle--photography--wedding-photography":["wedding photos","wedding photographer"],
 "events-creative-lifestyle--photography--portrait-session":["portraits","headshots","family photos","portrait photographer"],
 "events-creative-lifestyle--photography--event-photography":["event photos","event photographer"],
 "business-admin-professional--notary--mobile-notary-visit":["mobile notary","notary come to me"],
 "business-admin-professional--notary--document-notarization":["document notarization","notarize document"],
 "automotive-transportation--auto-repair--starter-diagnosis":["car won t start","vehicle won t start","truck won t start","car will not start"],
};
const legacyAliases={
 plumbing_leak_repair:"home-property-services--plumbing--fix-leaking-pipe",plumbing_drain_clog:"home-property-services--plumbing--drain-cleaning",plumbing_garbage_disposal:"home-property-services--plumbing--garbage-disposal-repair",plumbing_water_heater:"home-property-services--plumbing--water-heater-repair",hvac_heat_not_working:"home-property-services--hvac--no-heat-diagnosis",hvac_inspection:"home-property-services--hvac--hvac-inspection",electrical_outlet:"home-property-services--electrical--replace-outlet",electrical_breaker:"home-property-services--electrical--diagnose-breaker-trip",handyman_drywall:"home-property-services--handyman--patch-drywall",handyman_door:"home-property-services--handyman--door-repair",handyman_shelving:"home-property-services--handyman--shelf-install",roofing_leak:"home-property-services--roofing--repair-roof-leak",appliance_oven:"home-property-services--appliance-repair--oven-repair",landscape_flower_beds:"home-property-services--landscaping--planting-beds-refresh",leaf_removal:"home-property-services--landscaping--leaf-cleanup",house_cleaning:"cleaning-maintenance--residential-cleaning--standard-house-clean",move_out_cleaning:"cleaning-maintenance--move-in-move-out--move-out-deep-clean",carpet_cleaning:"cleaning-maintenance--deep-cleaning--carpet-shampoo",post_construction_cleaning:"cleaning-maintenance--post-construction--post-construction-cleanup",auto_lockout:"automotive-transportation--roadside-assistance--lockout-service",wifi_setup:"tech-it-digital-services--network-setup--wi-fi-setup",camera_install:"home-property-services--security-and-low-voltage--camera-installation",
};
const uniqueByName=name=>{const matches=CONCIERGE_LEAVES.filter(x=>norm(x.name)===norm(name));return matches.length===1?matches[0]:null;};
const groupForChip={handyman_general:"home-property-services--handyman",hvac_maintenance:"home-property-services--hvac",hvac_ductwork:"home-property-services--hvac",hvac_thermostat:"home-property-services--hvac",plumbing_faucet:"home-property-services--plumbing",plumbing_fixture_install:"home-property-services--plumbing",pest_control:"home-property-services--pest-control",pressure_washing:"home-property-services--pressure-washing",deep_cleaning:"cleaning-maintenance--deep-cleaning",office_cleaning:"cleaning-maintenance--commercial-cleaning",office_cleaning_business:"cleaning-maintenance--commercial-cleaning",mobile_mechanic:"automotive-transportation--mobile-mechanic",auto_battery:"automotive-transportation--auto-repair",auto_detailing:"automotive-transportation--detailing",auto_towing:"automotive-transportation--towing",photography:"events-creative-lifestyle--photography",notary:"business-admin-professional--notary",bookkeeping:"business-admin-professional--bookkeeping",tax_help:"business-admin-professional--tax-help",computer_repair:"tech-it-digital-services--computer-repair",phone_help:"tech-it-digital-services--phone-device-help",website_help:"tech-it-digital-services--web-design-and-development",pet_sitting:"pets-animal-services--pet-sitting",dog_walking:"pets-animal-services--dog-walking",pet_training:"pets-animal-services--pet-training",math_tutoring:"family-kids-personal-care--tutoring",reading_tutoring:"family-kids-personal-care--tutoring",massage:"health-wellness-fitness--massage-therapy",personal_training:"health-wellness-fitness--personal-training",videography:"events-creative-lifestyle--videography",dj:"events-creative-lifestyle--dj-audio",event_setup:"events-creative-lifestyle--event-planning",admin_help:"business-admin-professional--virtual-assistant",marketing_ads:"business-admin-professional--marketing",grocery_errand:"rideshare-delivery-mobility--food-delivery"};
export function classifyFrontendConciergeChip(chip){
 const exact=uniqueByName(chip.label)||CONCIERGE_LEAVES.find(x=>x.key===legacyAliases[chip.key]);
 if(exact)return {status:"EXACT_LEAF",key:exact.key};
 if(groupForChip[chip.key])return {status:"CLARIFY_GROUP",key:groupForChip[chip.key]};
 return {status:"UNMAPPED",key:""};
}
const legacyByLeaf=new Map();
for(const chip of FLAT_MARKETPLACE_SERVICES){const result=classifyFrontendConciergeChip(chip);if(result.status==="EXACT_LEAF"&&!legacyByLeaf.has(result.key))legacyByLeaf.set(result.key,chip);}
const detailingGroup="automotive-transportation--detailing";
const washLeaves=new Set(["exterior-wash-and-wax","full-interior-detail","interior-shampoo"].map(key=>detailingGroup+"--"+key));
export function conciergeCarCareIntent(query){
 const q=words(query);
 if(!/\b(?:car|vehicle|truck|suv|van|automobile)\b/.test(q))return "";
 if(/\b(?:wash(?:ed|ing)?|clean(?:ed|ing)?)\b/.test(q))return "WASH";
 if(/\b(?:detail(?:ed|ing)?)\b/.test(q))return "DETAIL";
 return "";
}
function explicitUnsupportedWashOnly(query){return conciergeCarCareIntent(query)==="WASH"&&/\b(?:wash only|no wax|without wax|do not wax|don t wax|dont wax)\b/.test(words(query));}
export function conciergeClarifyingPrompt(query){
 if(explicitUnsupportedWashOnly(query))return "A plain wash without wax is not verified. Keep this as a local plan; no request will be sent.";
 if(isNegativeConciergeRequest(query))return "I won't start a new request. Tell me which service you actually want when you are ready.";
 if(isClinicalAppointmentIntent(query)&&!isPassengerRideIntent(query))return "Routine medical appointments are not bookable here. Keep this as a private plan and contact your clinic directly; no request will be sent.";
 const car=conciergeCarCareIntent(query);
 if(car==="WASH")return "Are you looking for exterior wash & wax, a full interior detail, or interior shampoo? A plain wash-only service is not verified; choose only what you actually need.";
 if(car==="DETAIL")return "What type of car detailing do you need? Choose the exact service, not an estimate or booking.";
 return "I’ll help narrow that down. Which of these sounds right? Nothing is sent until you confirm your request.";
}
const knownByKey=new Map(CONCIERGE_LEAVES.map(leaf=>[leaf.key,leaf]));
function resolveLeaf(leaf,index){
 const matches=(index?.leaves||[]).filter(row=>row.is_active!==false&&row.is_leaf!==false&&row.key===leaf.key&&norm(row.name)===norm(leaf.name)&&Number(row.id)>0);
 if(matches.length!==1)return null;
 const row=matches[0], group=CONCIERGE_GROUPS[leaf.groupKey];
 if(!group)return null;
 const labels=String(row.path||leaf.path).split(" → ");
 const exactChip=legacyByLeaf.get(leaf.key);
 return {...exactChip,key:leaf.key,label:leaf.name,categoryKey:leaf.groupKey,categoryLabel:labels[1]||leaf.groupKey,verticalKey:leaf.groupKey.split("--")[0],verticalLabel:labels[0]||"",categoryId:Number(row.id),backendCategoryKey:leaf.key,backendCategory:row,exactCategoryResolved:true,fulfillmentTypes:["ONSITE"],ticketType:"SERVICE",conciergeMode:group.mode,verifiedGroup:leaf.groupKey};
}
export function resolveKnownConciergeLeaf(key,index){const leaf=knownByKey.get(key);return leaf?resolveLeaf(leaf,index):null;}
export function searchVerifiedConciergeLeaves(query,index,limit=50){
 const q=norm(query);if(!q||isPassengerRideIntent(query)||isImmediateDangerIntent(query)||isNegativeConciergeRequest(query)||isClinicalAppointmentIntent(query)||explicitUnsupportedWashOnly(query))return [];
 const commonGroups=new Set(commonConciergeGroups(query));
 const hvac=conciergeHvacIntent(query);if(hvac==="INSTALL"||(hvac==="CLARIFY"&&!contains(q,"HVAC inspection")&&!commonGroups.has("home-property-services--hvac")))return [];
 if(hvac==="MAINTENANCE"&&!contains(q,"furnace maintenance"))return [];
 if(hvac==="FILTER")return [];
 let matched=CONCIERGE_LEAVES.flatMap(leaf=>{
  const alias=(aliases[leaf.key]||[]).some(a=>contains(q,a));
  const exact=contains(q,leaf.name);
  if(!exact&&!alias)return [];
  const verified=resolveLeaf(leaf,index);return verified?[{...verified,score:exact?200:150,explicit:exact || (alias&&!["home-property-services--electrical--replace-outlet","automotive-transportation--auto-repair--starter-diagnosis"].includes(leaf.key))}]:[];
 });
 if(hvac==="PROBLEM")matched=CONCIERGE_LEAVES.filter(x=>x.key==="home-property-services--hvac--ac-not-cooling").map(x=>resolveLeaf(x,index)).filter(Boolean).map(x=>({...x,score:200,explicit:true}));
 // When a conversational constraint and a leaf literal disagree, never silently
 // choose a different service. User can clarify from the directory.
 if(commonGroups.size&&matched.length&&matched.every(row=>!commonGroups.has(row.verifiedGroup)))return [];
 // Conversational car care is a family clarification, never implicit wash-and-wax.
 const car=conciergeCarCareIntent(query);
 if(car&&!matched.length){
  return CONCIERGE_LEAVES.filter(leaf=>leaf.groupKey===detailingGroup&&(car==="DETAIL"||washLeaves.has(leaf.key))).map(leaf=>resolveLeaf(leaf,index)).filter(Boolean).map(leaf=>({...leaf,score:10,explicit:false})).sort((a,b)=>a.label.localeCompare(b.label)).slice(0,limit);
 }
 // Exact leaf hits beat family suggestions. Never pick a family on the caller's behalf.
 if(!matched.length){
  const selected=commonGroups.size?commonGroups:new Set(Object.entries(CONCIERGE_GROUPS).filter(([key,group])=>group.aliases.some(a=>contains(q,a))).map(([key])=>key));
  matched=CONCIERGE_LEAVES.filter(leaf=>selected.has(leaf.groupKey)).map(x=>resolveLeaf(x,index)).filter(Boolean).map(x=>({...x,score:10,explicit:false}));
 }
 return matched.sort((a,b)=>b.score-a.score||a.label.localeCompare(b.label)).slice(0,limit);
}
// Do not split exact compound service names such as "Bath and nail trim."
// A plain "and" splits only when both sides resolve to recognizable intents.
export function splitConciergeNeeds(value,index){
 const text=String(value||"").trim();
 // A safety stop applies to the entire conversation, not just one clause.
 if(isImmediateDangerIntent(text)||explicitUnsupportedWashOnly(text))return text?[text]:[];
 const recognized=part=>isPassengerRideIntent(part)||isImmediateDangerIntent(part)||searchVerifiedConciergeLeaves(part,index,1).length>0;
 return text.split(/(?:[;\n]+|,\s*|\s+also\s+|\s+and\s+I need\s+)/i).flatMap(part=>{
  const bits=part.split(/\s+and\s+/i).map(x=>x.trim()).filter(Boolean);
  return bits.length>1&&bits.every(recognized)?bits:[part.trim()];
 }).filter(Boolean).slice(0,5);
}
export function conciergeQuestions(service,request=""){
 const group=CONCIERGE_GROUPS[service?.verifiedGroup];if(!group)return [];
 const q=norm(request);let list=group.questions.slice();
 if(service.key==="home-property-services--hvac--ac-not-cooling")list=[question("thermostat","Is the thermostat on and set to the desired temperature?"),question("symptom","Is the system blowing warm air, not blowing air, or not turning on?"),question("onset","When did you first notice the issue?")];
 if(service.verifiedGroup===detailingGroup)list=[question("detailLocation","Would you like a mobile detailer to come to you, or would you prefer to take your vehicle to a shop?",["Mobile / at my location","Shop / drop-off","Not sure"]),question("vehicle","What kind and size of vehicle?"),question("condition","Any specific areas or condition the detailer should know about?",[],true)];
 if(service.key==="home-property-services--hvac--furnace-maintenance")list=[question("system","What type of furnace is it, if known?",[],true),question("lastService","When was it last serviced, if known?",[],true)];
 if(service.key==="home-property-services--landscaping--lawn-mowing")list=list.filter(x=>x.id!=="scope");
 if(service.key==="business-admin-professional--notary--mobile-notary-visit")list=list.filter(x=>x.id!=="notaryLocation");
 if(group.mode==="PLAN")list=[...list,question("planTime","What day/time would you prefer?",[],true)];
 const stated={
  onset:/\b(?:started|since) (?:yesterday|today|this morning)\b/.test(q),
  symptom:/\bblowing (?:warm|hot) air\b/.test(q),
  size:service.verifiedGroup==="pets-animal-services--pet-grooming"&&/\b(?:small|medium|large|extra large) (?:dog|cat|pet)\b/.test(q),
  count:service.verifiedGroup==="business-admin-professional--notary"&&/\b(?:one|two|three|four|five|[0-9]+) (?:documents?|signers?)\b/.test(q),
  duration:service.verifiedGroup==="events-creative-lifestyle--photography"&&/\b(?:one|two|three|four|[0-9]+) (?:hours?|minutes?)\b/.test(q),
  problem:service.verifiedGroup==="home-property-services--electrical"&&/\b(?:kitchen|bathroom|bedroom|garage) (?:outlet|fixture|circuit)\b/.test(q),
 };
 return list.filter(x=>!stated[x.id]);
}
export function conciergeRouteDecision(service,answers){
 if(!service||service.conciergeMode!=="SITE")return {canSubmit:false,reason:"This service needs a location, provider or fulfillment workflow that is not verified here. Keep these details as a local plan; nothing will be sent."};
 const value=id=>answers.find(x=>x.id===id)?.answer||"";
 if(value("hazard")==="Yes"||value("hazard")==="Not sure")return {canSubmit:false,reason:"Possible immediate safety hazard. If in danger, move away and contact emergency services or the relevant utility from a safe place. Concierge is not emergency dispatch."};
 if(service.verifiedGroup===detailingGroup&&value("detailLocation")!=="Mobile / at my location")return {canSubmit:false,reason:"Shop/drop-off and mobile availability are not verified. Keep this as a local plan; no request will be sent. To request a mobile detailer, choose Mobile / at my location."};
 if(service.verifiedGroup==="pets-animal-services--pet-grooming"&&value("groomLocation")!=="Mobile / at my location")return {canSubmit:false,reason:"Shop/drop-off location and mobile availability are not verified. Your preferred service is recorded only in this local plan."};
 if(service.verifiedGroup==="events-creative-lifestyle--photography"&&value("photoLocation")!=="On-site / venue")return {canSubmit:false,reason:"Studio/photographer location is not verified. You can keep this as a local plan until a location is confirmed."};
 if(service.verifiedGroup==="business-admin-professional--notary"&&service.key!=="business-admin-professional--notary--mobile-notary-visit")return {canSubmit:false,reason:"Office location or mobile notary availability is not verified. For an on-site request choose the exact Mobile notary visit service."};
 return {canSubmit:true,reason:""};
}
export function conciergeFulfillmentPreference(service,answers){
 return service?.backendCategoryKey==="business-admin-professional--notary--mobile-notary-visit"?"Mobile visit":answers.find(row=>["groomLocation","photoLocation","notaryLocation","detailLocation"].includes(row.id))?.answer || "";
}
