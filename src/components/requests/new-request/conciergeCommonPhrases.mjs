// Common conversational phrase families. These entries only suggest active verified groups;
// a new phrase never auto-selects a service, provider, location, or fulfillment.
// Keep all phrases auditable, deterministic, and bounded to explicit multi-word intent.
export const COMMON_CONCIERGE_PHRASES = {
  "home-property-services--plumbing": [
    "faucet keeps dripping",
    "toilet keeps running",
    "drains backing up",
    "faucet that keeps dripping",
    "drains are backing up",
    "leaking tap",
    "water pipe dripping",
    "toilet won't stop running"
  ],
  "home-property-services--electrical": [
    "outlet stopped working",
    "light switch stopped working",
    "breaker keeps tripping",
    "outlet not working",
    "switch not working",
    "breaker won't stay on",
    "ceiling fan put up",
    "put up ceiling fan"
  ],
  "home-property-services--hvac": [
    "heating system making noise",
    "heating and cooling system",
    "hvac system making noise",
    "hvac system has started making noise",
    "inspect hvac",
    "need hvac",
    "hvac company",
    "hvac service",
    "hvac help",
    "ac help",
    "air conditioning help",
    "heating and air company",
    "hvac system inspection"
  ],
  "home-property-services--handyman": [
    "small jobs around house",
    "hang shelves",
    "put together furniture",
    "put up ceiling fan",
    "assemble furniture",
    "hang a shelf",
    "small home repairs"
  ],
  "home-property-services--roofing": [
    "missing roof shingles",
    "roof leaks when it rains",
    "clean gutters",
    "roof leaks when raining",
    "water coming through roof",
    "gutter needs cleaning"
  ],
  "home-property-services--windows-and-doors": [
    "replace a window",
    "fix window screen",
    "replace door lock"
  ],
  "home-property-services--insulation": [
    "insulate attic",
    "more insulation",
    "check insulation"
  ],
  "home-property-services--foundation-repair": [
    "cracks in foundation",
    "house settling",
    "check foundation"
  ],
  "home-property-services--appliance-repair": [
    "fridge stopped cooling",
    "washing machine won't spin",
    "dishwasher won't drain",
    "washing machine not spinning",
    "fridge not cold",
    "dishwasher not draining"
  ],
  "home-property-services--pest-control": [
    "ants in kitchen",
    "roaches in house",
    "mice in attic"
  ],
  "home-property-services--pressure-washing": [
    "pressure wash driveway",
    "power wash deck",
    "wash siding"
  ],
  "home-property-services--landscaping": [
    "cut the hedges",
    "spread mulch",
    "clean up yard"
  ],
  "home-property-services--construction-and-remodeling": [
    "redo kitchen",
    "renovate bathroom",
    "put in new flooring"
  ],
  "home-property-services--security-and-low-voltage": [
    "put up security cameras",
    "set up home alarm",
    "install doorbell camera"
  ],
  "home-property-services--woodworking-and-carpentry": [
    "build custom shelves",
    "fix wood cabinet",
    "replace trim"
  ],
  "automotive-transportation--auto-repair": [
    "check engine light",
    "car brakes squeaking",
    "car battery needs replacing",
    "car brakes squealing",
    "check engine warning",
    "car battery replacement"
  ],
  "automotive-transportation--mobile-mechanic": [
    "mechanic come to me",
    "mechanic come to house",
    "mobile oil change",
    "mechanic at house",
    "mobile mechanic",
    "mechanic come out",
    "mechanic visit home",
    "mechanic at work",
    "mechanic come home"
  ],
  "automotive-transportation--detailing": [
    "detail vehicle",
    "wash car",
    "clean car"
  ],
  "automotive-transportation--towing": [
    "car needs towed",
    "tow my car",
    "car needs a tow"
  ],
  "automotive-transportation--roadside-assistance": [
    "flat tire on road",
    "locked keys in car",
    "ran out of gas",
    "keys locked inside car",
    "out of fuel on road",
    "flat tire roadside help"
  ],
  "automotive-transportation--tint-wrap": [
    "tint my car windows",
    "wrap my car",
    "protect car paint"
  ],
  "automotive-transportation--audio-electronics": [
    "install car radio",
    "new speakers in car",
    "install dash cam"
  ],
  "rideshare-delivery-mobility--ride-share-driver": [
    "ride to airport",
    "give me lift",
    "drive me to work"
  ],
  "rideshare-delivery-mobility--package-delivery": [
    "deliver a parcel",
    "pick up a package",
    "send a package"
  ],
  "rideshare-delivery-mobility--food-delivery": [
    "bring me groceries",
    "bring groceries",
    "bring me food",
    "deliver my dinner"
  ],
  "rideshare-delivery-mobility--medical-transport": [
    "transport to clinic",
    "drive me to doctor",
    "ride to appointment",
    "medical ride",
    "non emergency clinic transport",
    "clinic transport"
  ],
  "rideshare-delivery-mobility--senior-transport": [
    "transport for elderly parent",
    "senior shuttle",
    "drive grandma to errands",
    "transport elderly parent",
    "transport for seniors"
  ],
  "family-kids-personal-care--babysitting": [
    "watch my kids",
    "watch children tonight",
    "sitter for kids"
  ],
  "family-kids-personal-care--nanny-services": [
    "pick up kids from school",
    "child care after school",
    "nanny for child",
    "after school childcare",
    "nanny services"
  ],
  "family-kids-personal-care--elder-care": [
    "check on elderly parent",
    "companion for senior",
    "remind parent to take medicine"
  ],
  "family-kids-personal-care--personal-assistant": [
    "run errands for me",
    "help with errands",
    "organize appointments"
  ],
  "family-kids-personal-care--tutoring": [
    "help with schoolwork",
    "help child with math",
    "math tutor"
  ],
  "cleaning-maintenance--residential-cleaning": [
    "clean my apartment",
    "tidy up house",
    "clean bathroom"
  ],
  "cleaning-maintenance--commercial-cleaning": [
    "clean our office",
    "clean break room",
    "office cleaners"
  ],
  "cleaning-maintenance--janitorial": [
    "empty trash and restock",
    "daily floor mopping",
    "janitor for building"
  ],
  "cleaning-maintenance--deep-cleaning": [
    "deep clean kitchen",
    "shampoo carpet",
    "deep clean apartment",
    "deep clean our apartment",
    "carpet needs shampooing"
  ],
  "cleaning-maintenance--move-in-move-out": [
    "clean before moving out",
    "clean before moving in",
    "clean empty rental",
    "clean before i move out",
    "clean before move in",
    "clean vacant rental"
  ],
  "cleaning-maintenance--post-construction": [
    "clean after renovation",
    "clean construction dust",
    "clean up after remodel"
  ],
  "events-creative-lifestyle--event-planning": [
    "organize a party",
    "set up for event",
    "tear down event"
  ],
  "events-creative-lifestyle--photography": [
    "take family pictures",
    "take wedding pictures",
    "professional headshot",
    "family pictures",
    "wedding pictures",
    "professional headshots"
  ],
  "events-creative-lifestyle--videography": [
    "film an event",
    "shoot a promo video",
    "record our wedding"
  ],
  "events-creative-lifestyle--dj-audio": [
    "music for party",
    "rent sound system",
    "dj for birthday"
  ],
  "events-creative-lifestyle--inflatables-and-party-rentals": [
    "rent bouncy castle",
    "rent inflatable slide",
    "inflatable for party"
  ],
  "business-admin-professional--bookkeeping": [
    "keep my books",
    "categorize expenses",
    "reconcile business books"
  ],
  "business-admin-professional--accounting": [
    "run payroll",
    "close quarter books",
    "help with financial statements"
  ],
  "business-admin-professional--virtual-assistant": [
    "organize inbox",
    "help with calendar",
    "admin assistant"
  ],
  "business-admin-professional--consulting": [
    "improve business operations",
    "review business processes",
    "business consultant"
  ],
  "business-admin-professional--marketing": [
    "manage instagram",
    "create social posts",
    "advertise business"
  ],
  "business-admin-professional--crm-admin": [
    "organize crm records",
    "clean customer database",
    "clean up customer database",
    "enter spreadsheet records"
  ],
  "business-admin-professional--notary": [
    "need a notary",
    "get document notarized",
    "notary come to me",
    "notarized document",
    "signing needs notary",
    "notary public"
  ],
  "business-admin-professional--insurance": [
    "quote for car insurance",
    "review insurance coverage",
    "insurance agent"
  ],
  "business-admin-professional--tax-help": [
    "file my taxes",
    "help tax return",
    "tax accountant",
    "help with tax return",
    "tax return prep"
  ],
  "health-wellness-fitness--personal-training": [
    "workout coach",
    "trainer at home",
    "help with exercise plan"
  ],
  "health-wellness-fitness--massage-therapy": [
    "massage session",
    "sports massage therapist",
    "massage appointment"
  ],
  "health-wellness-fitness--nutrition-coaching": [
    "help with meal prep plan",
    "nutritionist coach",
    "help track macros"
  ],
  "health-wellness-fitness--martial-arts": [
    "learn karate",
    "learn self defense",
    "beginner jiu jitsu"
  ],
  "health-wellness-fitness--dance": [
    "learn to dance",
    "dance lessons",
    "wedding dance instructor"
  ],
  "pets-animal-services--pet-grooming": [
    "my dog needs a bath",
    "trim dog's nails",
    "wash my cat",
    "dog needs bath",
    "trim dog nails",
    "cat needs bath"
  ],
  "pets-animal-services--pet-sitting": [
    "watch my dog while away",
    "look after cat",
    "feed pets while away",
    "watch dog while away"
  ],
  "pets-animal-services--dog-walking": [
    "take dog for walk",
    "walk my dogs",
    "walk my puppy",
    "dog needs walk",
    "take dogs for walk"
  ],
  "pets-animal-services--pet-training": [
    "train puppy",
    "help dog behave",
    "teach dog commands",
    "dog behaving",
    "help with dog behaving"
  ],
  "tech-it-digital-services--computer-repair": [
    "laptop won't turn on",
    "computer running slow",
    "remove computer virus"
  ],
  "tech-it-digital-services--network-setup": [
    "internet keeps dropping",
    "connect router",
    "wireless network setup",
    "help connect router",
    "internet drops",
    "wifi keeps disconnecting"
  ],
  "tech-it-digital-services--phone-device-help": [
    "set up new phone",
    "transfer data to phone",
    "tablet won't work"
  ],
  "tech-it-digital-services--web-design-and-development": [
    "make me a website",
    "build a landing page",
    "redo my website",
    "make website",
    "build website",
    "update my website"
  ]
};
const commonTokens = value => String(value || "").toLowerCase()
 .replace(/\bi['’]m\b/g,"i am")
 .replace(/\b(?:we|you|they)['’]re\b/g,"are")
 .replace(/['’]s\b/g,"")
 .replace(/[^a-z0-9]+/g," ")
 .replace(/\b(?:my|our|your|their|his|her|its|the|a|an|some|i|am|is|are|was|were|be|being|that|to|of)\b/g," ")
 .replace(/\b(?:filing|filed)\b/g,"file")
 .replace(/\b(?:creating|created)\b/g,"create")
 .replace(/\b(?:cleaning|cleaned)\b/g,"clean")
 .replace(/\b(?:connecting|connected)\b/g,"connect")
 .replace(/\b(?:tracking|tracked)\b/g,"track")
 .replace(/\b(?:moving|moved)\b/g,"move")
 .replace(/\b(?:behaving|behaved)\b/g,"behave")
 .replace(/\s+/g," ").trim();
// Normalize audited library phrases once; runtime only compares tokens.
const COMMON_MATCHERS=Object.entries(COMMON_CONCIERGE_PHRASES).flatMap(([key,phrases])=>phrases.map(phrase=>({key,needle:" "+commonTokens(phrase)+" "}))).filter(({needle})=>needle.trim().split(/\s+/).length>=2);
export function commonConciergeGroups(query) {
 const value=" "+commonTokens(query)+" ";
 if(!value.trim())return [];
 const matches=[];
 for(const {key,needle} of COMMON_MATCHERS){
  let start=value.indexOf(needle);
  while(start>=0){matches.push({key,start,end:start+needle.length});start=value.indexOf(needle,start+1);}
 }
 // A narrower phrase (deep clean apartment) outranks its contained general
 // phrase (clean apartment). Separate non-overlapping requests and identical
 // spans across groups still require clarification.
 const specific=matches.filter(m=>!matches.some(o=>o.key!==m.key&&o.start<=m.start&&o.end>=m.end&&(o.start<m.start||o.end>m.end)));
 return [...new Set(specific.map(m=>m.key))];
}
const gateTokens=value=>String(value||"").toLowerCase().replace(/['’]s\b/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function isNegativeConciergeRequest(query) {
 const q=gateTokens(query);
 return /\b(?:(?:do not|don t|dont|no longer|never) (?:need|want|book|schedule|hire|request|look for)|no need|cancel (?:my|the) (?:request|appointment|booking))\b/.test(q);
}
export function isClinicalAppointmentIntent(query) {
 const q=gateTokens(query);
 // The verified clinic pickup/drop-off leaf is non-emergency transport
 // planning, not booking a medical appointment.
 if(/\bclinic pickup drop off\b/.test(q))return false;
 const provider="(?:doctor|physician|dentist|optometrist|ophthalmologist|medical provider|clinic|urgent care|hospital|eye doctor)";
 return new RegExp("\\b(?:appointment (?:with|at|to see) (?:my |a |the )?"+provider+"|"+provider+" (?:appointment|checkup|check up|visit|exam)|(?:need|see|book|schedule|visit) (?:my |a |the )?"+provider+"|eye exam|dental (?:exam|checkup|check up)|medical (?:appointment|checkup|check up|visit)|annual physical)\\b").test(q);
}
export function isAdditionalImmediateDangerIntent(query) {
 // Avoid interpreting possible medical emergencies as routine provider searches.
 const q=gateTokens(query)
  .replace(/\b(?:non emergency|no|without any|without|not experiencing|no longer experiencing) (?:medical emergency|chest pain|shortness of breath|trouble breathing|severe bleeding)\b/g," ")
  .replace(/\b(?:no|without) (?:any )?(?:smoke|sparks?|fire|gas smell|gas leak)(?: or (?:smoke|sparks?|fire|gas smell|gas leak))*\b/g," ");
 return /\b(?:chest pain|can t breathe|cannot breathe|trouble breathing|difficulty breathing|shortness of breath|unconscious|severe bleeding|heart attack|stroke symptoms|medical emergency|(?:burning|burnt) smell (?:from|at) (?:an? |the )?(?:outlet|wire|panel)|(?:outlet|wire|panel) (?:is )?(?:throwing sparks|sparking|smoking|smells burnt)|smoke is coming from|(?:car|vehicle|truck) is smoking|sparks (?:coming|from)|carbon monoxide detector (?:going off|alarming)|(?:go|take me|drive me) to (?:the )?(?:er|emergency room))\b/.test(q);
}
