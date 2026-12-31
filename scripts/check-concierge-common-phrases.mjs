// Local, deterministic catalogue fixture only. No API, provider, model, GPS,
// customer records, notifications or payment calls. The phrase library is
// audited against exact verified service keys, never fabricated provider IDs.
import test from "node:test";
import assert from "node:assert/strict";
import {CONCIERGE_GROUPS,CONCIERGE_LEAVES,searchVerifiedConciergeLeaves,conciergeQuestions,conciergeRouteDecision,conciergeClarifyingPrompt,splitConciergeNeeds} from "../src/components/requests/new-request/conciergeServiceRegistry.mjs";
import {isPassengerRideIntent,isImmediateDangerIntent,searchConciergeServices} from "../src/components/requests/new-request/requestMarketplaceCatalog.js";
import {COMMON_CONCIERGE_PHRASES,commonConciergeGroups} from "../src/components/requests/new-request/conciergeCommonPhrases.mjs";
const phrases=[
  [
    "home-property-services--plumbing",
    [
      "Could somebody fix a faucet that keeps dripping?",
      "My toilet keeps running all the time.",
      "Help, the drains are backing up."
    ]
  ],
  [
    "home-property-services--electrical",
    [
      "My wall outlet stopped working.",
      "The light switch stopped working in the hallway.",
      "Our breaker keeps tripping."
    ]
  ],
  [
    "home-property-services--hvac",
    [
      "My heating system is making a noise.",
      "Can someone check our heating and cooling system?",
      "HVAC system is making noise."
    ]
  ],
  [
    "home-property-services--handyman",
    [
      "I have a few small jobs around the house.",
      "Can someone hang shelves for me?",
      "I need somebody to put together furniture."
    ]
  ],
  [
    "home-property-services--roofing",
    [
      "Some missing roof shingles need attention.",
      "Our roof leaks when it rains.",
      "I need someone to clean my gutters."
    ]
  ],
  [
    "home-property-services--windows-and-doors",
    [
      "I need to replace a window.",
      "Can somebody fix my window screen?",
      "Can you replace my door lock?"
    ]
  ],
  [
    "home-property-services--insulation",
    [
      "I need someone to insulate my attic.",
      "Our house needs more insulation.",
      "Could a professional check the insulation?"
    ]
  ],
  [
    "home-property-services--foundation-repair",
    [
      "There are cracks in my foundation.",
      "I think my house is settling.",
      "Can someone check the foundation?"
    ]
  ],
  [
    "home-property-services--appliance-repair",
    [
      "My fridge stopped cooling.",
      "My washing machine won't spin.",
      "The dishwasher won't drain."
    ]
  ],
  [
    "home-property-services--pest-control",
    [
      "I keep finding ants in the kitchen.",
      "There are roaches in the house.",
      "I hear mice in the attic."
    ]
  ],
  [
    "home-property-services--pressure-washing",
    [
      "Can somebody pressure-wash my driveway?",
      "I need to power wash the deck.",
      "Someone to wash the siding outside."
    ]
  ],
  [
    "home-property-services--landscaping",
    [
      "I need someone to cut the hedges.",
      "Can somebody spread mulch in my flower beds?",
      "Please help clean up my yard."
    ]
  ],
  [
    "home-property-services--construction-and-remodeling",
    [
      "We're ready to redo our kitchen.",
      "Can someone renovate a bathroom?",
      "I need to put in new flooring."
    ]
  ],
  [
    "home-property-services--security-and-low-voltage",
    [
      "Can someone put up my security cameras?",
      "I want to set up a home alarm.",
      "Someone to install my doorbell camera."
    ]
  ],
  [
    "home-property-services--woodworking-and-carpentry",
    [
      "I need someone to build custom shelves.",
      "Can someone fix a wood cabinet?",
      "Looking for someone to replace the trim."
    ]
  ],
  [
    "automotive-transportation--auto-repair",
    [
      "My check engine light came on.",
      "My car brakes are squeaking.",
      "My car battery needs replacing."
    ]
  ],
  [
    "automotive-transportation--mobile-mechanic",
    [
      "Can a mechanic come to me?",
      "Need a mobile oil change at work.",
      "I need a mechanic at my house."
    ]
  ],
  [
    "automotive-transportation--detailing",
    [
      "I'd like to detail my vehicle.",
      "Could someone wash my car?",
      "Can someone clean my car?"
    ]
  ],
  [
    "automotive-transportation--towing",
    [
      "My car needs to be towed.",
      "Can somebody tow my car?",
      "My car needs a tow."
    ]
  ],
  [
    "automotive-transportation--roadside-assistance",
    [
      "I've got a flat tire on the road.",
      "I locked my keys in my car.",
      "I ran out of gas."
    ]
  ],
  [
    "automotive-transportation--tint-wrap",
    [
      "Someone to tint my car windows.",
      "I want to wrap my car.",
      "How can a service protect my car paint?"
    ]
  ],
  [
    "automotive-transportation--audio-electronics",
    [
      "I need someone to install my car radio.",
      "I want new speakers in my car.",
      "Can somebody install a dash cam?"
    ]
  ],
  [
    "rideshare-delivery-mobility--ride-share-driver",
    [
      "I need a ride to the airport.",
      "Could someone give me a lift?",
      "Can somebody drive me to work tomorrow?"
    ]
  ],
  [
    "rideshare-delivery-mobility--package-delivery",
    [
      "I need someone to deliver a parcel.",
      "Can someone pick up a package?",
      "I need to send a package today."
    ]
  ],
  [
    "rideshare-delivery-mobility--food-delivery",
    [
      "Can someone bring me groceries?",
      "I want someone to bring me food.",
      "Can somebody deliver my dinner?"
    ]
  ],
  [
    "rideshare-delivery-mobility--medical-transport",
    [
      "I need transport to the clinic.",
      "Can somebody drive me to the doctor?",
      "I need a ride to my doctor's appointment."
    ]
  ],
  [
    "rideshare-delivery-mobility--senior-transport",
    [
      "I need transport for my elderly parent.",
      "Is there a senior shuttle?",
      "Can someone drive grandma to her errands?"
    ]
  ],
  [
    "family-kids-personal-care--babysitting",
    [
      "Can someone watch my kids tonight?",
      "I need someone to watch the children tonight.",
      "Looking for a sitter for my kids."
    ]
  ],
  [
    "family-kids-personal-care--nanny-services",
    [
      "Can someone pick up my kids from school?",
      "We need child care after school.",
      "I need a nanny for my child."
    ]
  ],
  [
    "family-kids-personal-care--elder-care",
    [
      "Can someone check on my elderly parent?",
      "Looking for a companion for a senior.",
      "Need someone to remind my parent to take medicine."
    ]
  ],
  [
    "family-kids-personal-care--personal-assistant",
    [
      "Can somebody run errands for me?",
      "I need help with errands.",
      "I need someone to organize appointments."
    ]
  ],
  [
    "family-kids-personal-care--tutoring",
    [
      "My child needs help with schoolwork.",
      "Someone to help my child with math.",
      "Looking for a math tutor."
    ]
  ],
  [
    "cleaning-maintenance--residential-cleaning",
    [
      "Can someone clean my apartment?",
      "I need someone to tidy up the house.",
      "Need somebody to clean my bathroom."
    ]
  ],
  [
    "cleaning-maintenance--commercial-cleaning",
    [
      "I need someone to clean our office.",
      "Could someone clean the break room at work?",
      "I'm looking for office cleaners."
    ]
  ],
  [
    "cleaning-maintenance--janitorial",
    [
      "I need someone to empty trash and restock supplies.",
      "We need daily floor mopping.",
      "Looking for a janitor for our building."
    ]
  ],
  [
    "cleaning-maintenance--deep-cleaning",
    [
      "Can somebody deep-clean my kitchen?",
      "Need someone to shampoo the carpet.",
      "I need a deep clean of my apartment."
    ]
  ],
  [
    "cleaning-maintenance--move-in-move-out",
    [
      "Could somebody clean before I move out?",
      "Need my place clean before I'm moving in.",
      "I need someone to clean my empty rental."
    ]
  ],
  [
    "cleaning-maintenance--post-construction",
    [
      "Can someone clean after a renovation?",
      "Need someone to clean construction dust.",
      "Looking for somebody to clean up after my remodel."
    ]
  ],
  [
    "events-creative-lifestyle--event-planning",
    [
      "Can somebody organize a party?",
      "We need people to set up for an event.",
      "Someone to tear down the event afterward."
    ]
  ],
  [
    "events-creative-lifestyle--photography",
    [
      "Can somebody take our family pictures?",
      "I need someone to take wedding pictures.",
      "I need a professional headshot."
    ]
  ],
  [
    "events-creative-lifestyle--videography",
    [
      "Can somebody film an event?",
      "Looking for someone to shoot a promo video.",
      "Can a video professional record our wedding?"
    ]
  ],
  [
    "events-creative-lifestyle--dj-audio",
    [
      "I need music for a party.",
      "Can I rent a sound system?",
      "Looking for a DJ for my birthday."
    ]
  ],
  [
    "events-creative-lifestyle--inflatables-and-party-rentals",
    [
      "I want to rent a bouncy castle.",
      "Could I rent an inflatable slide?",
      "Looking for an inflatable for a party."
    ]
  ],
  [
    "business-admin-professional--bookkeeping",
    [
      "Need someone to keep my books.",
      "Can a professional categorize expenses?",
      "I need help to reconcile my business books."
    ]
  ],
  [
    "business-admin-professional--accounting",
    [
      "Can someone run payroll for my business?",
      "I need help to close the quarter's books.",
      "Looking for help with financial statements."
    ]
  ],
  [
    "business-admin-professional--virtual-assistant",
    [
      "Can someone organize my inbox?",
      "I need help with my calendar.",
      "Looking for an admin assistant."
    ]
  ],
  [
    "business-admin-professional--consulting",
    [
      "Can someone improve my business operations?",
      "Need a professional to review business processes.",
      "Looking for a business consultant."
    ]
  ],
  [
    "business-admin-professional--marketing",
    [
      "Can someone manage our Instagram?",
      "I need help creating social posts.",
      "Looking for somebody to advertise my business."
    ]
  ],
  [
    "business-admin-professional--crm-admin",
    [
      "Could someone organize our CRM records?",
      "I need help cleaning up my customer database.",
      "Can someone enter spreadsheet records?"
    ]
  ],
  [
    "business-admin-professional--notary",
    [
      "I need a notary.",
      "Can I get my document notarized?",
      "Can a notary come to me?"
    ]
  ],
  [
    "business-admin-professional--insurance",
    [
      "I need a quote for car insurance.",
      "Can someone review my insurance coverage?",
      "Looking for an insurance agent."
    ]
  ],
  [
    "business-admin-professional--tax-help",
    [
      "I need help filing my taxes.",
      "Can somebody help with my tax return?",
      "Looking for a tax accountant."
    ]
  ],
  [
    "health-wellness-fitness--personal-training",
    [
      "I'm looking for a workout coach.",
      "I need a trainer at my home.",
      "Can a trainer help with my exercise plan?"
    ]
  ],
  [
    "health-wellness-fitness--massage-therapy",
    [
      "I'd like a massage session.",
      "Need a sports massage therapist.",
      "Book a massage appointment for me."
    ]
  ],
  [
    "health-wellness-fitness--nutrition-coaching",
    [
      "Can someone help with a meal prep plan?",
      "Looking for a nutritionist coach.",
      "I need help tracking my macros."
    ]
  ],
  [
    "health-wellness-fitness--martial-arts",
    [
      "I'd like to learn karate.",
      "Can someone teach me to learn self-defense?",
      "Looking for beginner jiu-jitsu."
    ]
  ],
  [
    "health-wellness-fitness--dance",
    [
      "I'd like to learn to dance.",
      "Looking for dance lessons.",
      "I need a wedding dance instructor."
    ]
  ],
  [
    "pets-animal-services--pet-grooming",
    [
      "My dog needs a bath.",
      "Someone to trim my dog's nails.",
      "Can someone wash my cat?"
    ]
  ],
  [
    "pets-animal-services--pet-sitting",
    [
      "Could someone watch my dog while I'm away?",
      "I need someone to look after my cat.",
      "Can someone feed our pets while we're away?"
    ]
  ],
  [
    "pets-animal-services--dog-walking",
    [
      "Can someone take my dog for a walk?",
      "I need somebody to walk my dogs.",
      "Could someone walk my puppy?"
    ]
  ],
  [
    "pets-animal-services--pet-training",
    [
      "Can someone train my puppy?",
      "I need help with my dog behaving.",
      "Need somebody to teach my dog commands."
    ]
  ],
  [
    "tech-it-digital-services--computer-repair",
    [
      "My laptop won't turn on.",
      "My computer is running slow.",
      "I need someone to remove a computer virus."
    ]
  ],
  [
    "tech-it-digital-services--network-setup",
    [
      "My internet keeps dropping.",
      "I need help connecting my router.",
      "Looking for a wireless network setup."
    ]
  ],
  [
    "tech-it-digital-services--phone-device-help",
    [
      "Can someone set up my new phone?",
      "I need to transfer data to my phone.",
      "My tablet won't work."
    ]
  ],
  [
    "tech-it-digital-services--web-design-and-development",
    [
      "Can someone make me a website?",
      "I need to build a landing page.",
      "I want somebody to redo my website."
    ]
  ]
];
const index={leaves:CONCIERGE_LEAVES.map((row,i)=>({...row,id:i+1,is_active:true,is_leaf:true}))};
const match=(q,fixture=index)=>searchVerifiedConciergeLeaves(q,fixture);
const groups=rows=>[...new Set(rows.map(row=>row.verifiedGroup))].sort();
const planGroups=g=>CONCIERGE_GROUPS[g]?.mode==="PLAN";
const rideFamily=g=>g.startsWith("rideshare-delivery-mobility--")&&planGroups(g);
const fixtureKeys=new Set(index.leaves.map(x=>x.key));

test("phrase library covers exactly the 65 verified service groups and all 202 leaves",()=>{
 assert.equal(phrases.length,65);assert.equal(CONCIERGE_LEAVES.length,202);
 assert.deepEqual(Object.keys(COMMON_CONCIERGE_PHRASES).sort(),Object.keys(CONCIERGE_GROUPS).sort());
 assert.deepEqual(phrases.map(([key])=>key).sort(),Object.keys(CONCIERGE_GROUPS).sort());
 for(const leaf of CONCIERGE_LEAVES)assert(phrases.some(([key])=>key===leaf.groupKey),leaf.key);
});

test("all 202 exact service labels and 202 capitalization/punctuation forms, including non-emergency ride plans",()=>{
 let recognized=0,rides=0;
 for(const leaf of CONCIERGE_LEAVES)for(const q of ["I need "+leaf.name,"Could you help me with "+leaf.name.toUpperCase()+"?!"]){
  const rows=match(q);
  if(isPassengerRideIntent(q)&&rideFamily(leaf.groupKey)){assert.deepEqual(rows,[],q);rides++;continue;}
  assert(rows.some(row=>row.key===leaf.key),leaf.key+" / "+q);
  if(planGroups(leaf.groupKey))for(const row of rows.filter(x=>x.key===leaf.key))assert.equal(conciergeRouteDecision(row,[]).canSubmit,false,q);
  recognized++;
 }
 assert.equal(recognized,398);assert.equal(rides,6);
});

for(const [group,texts] of phrases)test("common phrasing: "+group,()=>{
 assert.equal(texts.length,3);
 for(const phrase of texts)for(const query of [phrase,phrase.toUpperCase()+"?!"]){
  const rows=match(query);
  if(isPassengerRideIntent(query)&&rideFamily(group)){
   assert.deepEqual(rows,[],query);
   continue;
  }
  assert.deepEqual(groups(rows),[group],query+" / "+rows.map(x=>x.label).join(", "));
  assert(rows.every(row=>fixtureKeys.has(row.key)&&row.categoryId>0&&row.exactCategoryResolved),query);
  if(planGroups(group))for(const row of rows)assert.equal(conciergeRouteDecision(row,[]).canSubmit,false,query);
 }
});

test("phrase families fail closed for absent, duplicated or unverified directory entries",()=>{
 for(const [group,texts] of phrases){
  for(const phrase of texts)assert.deepEqual(match(phrase,{leaves:[]}),[],phrase);
  const leaf=index.leaves.find(x=>x.groupKey===group);
  for(const broken of [[{...leaf,is_active:false}],[{...leaf,is_leaf:false}],[{...leaf,name:"Wrong directory name"}],[{...leaf,id:0}],[leaf,{...leaf,id:999999}]]){
   assert.deepEqual(match(texts[0],{leaves:broken}),[],texts[0]);
  }
 }
});

test("unseen phrasing variants remain bounded to service-family clarification (not guesses)",()=>{
 const cases=[
 ["The toilet keeps running upstairs","home-property-services--plumbing"],
 ["A wall outlet stopped working last night","home-property-services--electrical"],
 ["My HVAC system has started making noise","home-property-services--hvac"],
 ["Someone who can put together furniture this weekend","home-property-services--handyman"],
 ["We need to clean our gutters next week","home-property-services--roofing"],
 ["My parents need someone to fix a window screen","home-property-services--windows-and-doors"],
 ["Could somebody insulate the attic this fall","home-property-services--insulation"],
 ["I see cracks in the foundation again","home-property-services--foundation-repair"],
 ["The fridge stopped cooling since yesterday","home-property-services--appliance-repair"],
 ["Mice in our attic after the rain","home-property-services--pest-control"],
 ["I'd like to power-wash our deck this summer","home-property-services--pressure-washing"],
 ["Could somebody spread our mulch tomorrow","home-property-services--landscaping"],
 ["Want to redo our kitchen next year","home-property-services--construction-and-remodeling"],
 ["Someone to put up security cameras in the garage","home-property-services--security-and-low-voltage"],
 ["Can somebody replace trim in my dining room","home-property-services--woodworking-and-carpentry"],
 ["Check engine light came on again","automotive-transportation--auto-repair"],
 ["I need a mechanic come to my house","automotive-transportation--mobile-mechanic"],
 ["Can someone bring our groceries this weekend","rideshare-delivery-mobility--food-delivery"],
 ["We need to clean construction dust after the builder leaves","cleaning-maintenance--post-construction"],
 ["I need to get our document notarized tomorrow","business-admin-professional--notary"],
 ["Can someone take our dog for a walk","pets-animal-services--dog-walking"],
 ["Could you teach our dog commands","pets-animal-services--pet-training"],
 ["Can somebody help connect my router","tech-it-digital-services--network-setup"],
 ["I want to learn self-defense this year","health-wellness-fitness--martial-arts"],
 ["Looking for beginner jiu-jitsu lessons in my area","health-wellness-fitness--martial-arts"]
 ];
 for(const [q,group] of cases){const options=match(q);assert.deepEqual(groups(options),[group],q);if(planGroups(group))assert(options.every(x=>!conciergeRouteDecision(x,[]).canSubmit),q);}
});

test("specific intent beats broad context, ambiguous subjects never auto-select",()=>{
 for(const [q,group] of [
  ["Can a mechanic come to me?","automotive-transportation--mobile-mechanic"],
  ["I need a mechanic at my house","automotive-transportation--mobile-mechanic"],
  ["Need someone to clean construction dust","cleaning-maintenance--post-construction"],
  ["I need a deep clean of my apartment","cleaning-maintenance--deep-cleaning"]
 ]){const rows=match(q);assert.deepEqual(groups(rows),[group],q);assert(rows.every(row=>!row.explicit),q);}
 assert.deepEqual(match("I need a mobile mechanic for brake replacement"),[]);
 const fan=match("Could somebody put up a ceiling fan?");
 assert.deepEqual(groups(fan),["home-property-services--electrical","home-property-services--handyman"]);assert(fan.every(row=>!row.explicit));
 const appointment=match("Appointment scheduling");
 assert.deepEqual(groups(appointment),["business-admin-professional--virtual-assistant","family-kids-personal-care--personal-assistant"]);
 assert(appointment.every(row=>!conciergeRouteDecision(row,[]).canSubmit));
 const doors=match("Door repair");assert.equal(doors.length,2);
 assert.deepEqual(splitConciergeNeeds("clean my car and I need a notary",index),["clean my car","a notary"]); 
});

test("notary and car washing require an exact verified service and supported fulfillment",()=>{
 for(const phrase of ["I need a notary","Can I get my document notarized?","Need a notary public"]){
  const rows=match(phrase);assert.equal(rows.length,2,phrase);assert(rows.every(row=>!row.explicit),phrase);
 }
 const hvac=match("I need HVAC help");
 assert.deepEqual(groups(hvac),["home-property-services--hvac"]);assert(hvac.every(row=>!row.explicit));
 assert.equal(match("HVAC inspection")[0].key,"home-property-services--hvac--hvac-inspection");
 const mobile=match("mobile notary")[0];assert.equal(mobile.key,"business-admin-professional--notary--mobile-notary-visit");
 assert.equal(conciergeRouteDecision(mobile,[]).canSubmit,true);
 const office=match("Document notarization")[0];assert.equal(conciergeRouteDecision(office,[]).canSubmit,false);
 for(const phrase of ["clean my car","I need my car cleaned","car wash"]){
  const rows=match(phrase);assert.equal(rows.length,3,phrase);assert(rows.every(row=>!row.explicit),phrase);
  for(const row of rows){
   assert.equal(conciergeQuestions(row,phrase)[0].id,"detailLocation");
   assert(!conciergeRouteDecision(row,[{id:"detailLocation",answer:"Shop / drop-off"}]).canSubmit);
   assert(!conciergeRouteDecision(row,[{id:"detailLocation",answer:"Not sure"}]).canSubmit);
  }
 }
 for(const phrase of ["wash my car, no wax","wash my car without wax","car wash only"]){
  assert.deepEqual(match(phrase),[],phrase);assert.deepEqual(splitConciergeNeeds(phrase,index),[phrase],phrase);
  assert.match(conciergeClarifyingPrompt(phrase),/plain wash without wax is not verified/);
 }
});

test("routine medical appointments, emergency situations, passenger rides and unsupported intents never route a marketplace ticket",()=>{
 const negative=["I don't need a notary","No need for a taxi","Do not book a ride","I don’t want a plumber","Cancel my booking"];
 const unknown=["I need someone","home and work","book me a mystery","old receipt","haircut","I need an attorney","I need insulin","install a new AC","AC maintenance","AC filter change"];
 const clinical=["I need a doctor","Doctor's appointment","Schedule an appointment with my eye doctor","I need a dentist appointment","book a medical appointment","annual physical","eye exam","dental checkup"];
 for(const q of [...negative,...unknown,...clinical])assert.deepEqual(match(q),[],q);
 for(const q of negative)assert.equal(isPassengerRideIntent(q),false,q);
 for(const q of clinical){assert.match(conciergeClarifyingPrompt(q),/not bookable/,q);assert.deepEqual(searchConciergeServices(q),[],q);}
 const emergencies=["smoke is coming from my outlet; need an electrician","NO SMOKE, but I smell gas; need a plumber","no smoke but my outlet is sparking","gas leak in the house","burning smell from a panel","carbon monoxide detector going off","My car is smoking","medical emergency","chest pain and need a taxi","cannot breathe, drive me to the ER","someone is unconscious, need a ride","severe bleeding and need a ride"];
 for(const q of emergencies){assert.equal(isImmediateDangerIntent(q),true,q);assert.deepEqual(match(q),[],q);assert.deepEqual(splitConciergeNeeds(q,index),[q],q);}
 for(const q of ["I need a ride to work","Book a taxi","Can you give me a lift","I need a non-emergency medical ride to the clinic"]){assert.equal(isImmediateDangerIntent(q),false,q);assert.equal(isPassengerRideIntent(q),true,q);assert.deepEqual(match(q),[],q);}
 for(const q of ["No smoke or sparks from my outlet, outlet stopped working","No gas smell but my faucet keeps dripping"]){assert.equal(isImmediateDangerIntent(q),false,q);}
 const clinic=match("Clinic pickup/drop-off");assert.equal(clinic.length,1);assert.equal(conciergeRouteDecision(clinic[0],[]).canSubmit,false);
});
