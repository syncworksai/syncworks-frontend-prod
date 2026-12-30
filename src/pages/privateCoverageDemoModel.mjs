// Fictional deterministic sample evidence; not real postal/marketplace data.
export const SAMPLE_POSTAL=Object.freeze({
 "36117":{city:"Montgomery",state:"AL",miles:0},
 "36116":{city:"Montgomery",state:"AL",miles:8},
 "36066":{city:"Prattville",state:"AL",miles:19},
 "36830":{city:"Auburn",state:"AL",miles:50},
 "30303":{city:"Atlanta",state:"GA",miles:150},
});
export const SAMPLE_CITIES=Object.freeze([...new Map([...Object.values(SAMPLE_POSTAL),{city:"Montgomery",state:"OH"},{city:"Montgomery",state:"IL"},{city:"Montgomery",state:"NY"}].map(p=>[p.city+"|"+p.state,{city:p.city,state:p.state}])).values()]);
export function sampleCitySuggestions(query){const q=String(query??"").trim().toLowerCase();return q?SAMPLE_CITIES.filter(p=>(p.city+", "+p.state).toLowerCase().includes(q)).slice(0,5):[]}
export const freshCoverage=()=>({base:"36117",radius:"10",mode:"COMBINED",zips:["36066"],cities:[],states:[],consent:false});
const stateCodes=["AL","GA","OH","IL","NY"];
const norm=x=>String(x??"").trim();
const cityKey=(city,state)=>norm(city).toLocaleLowerCase("en-US")+"|"+norm(state).toUpperCase();
export function addCoverage(state,kind,raw){
 if(kind==="zip"){const zip=norm(raw);if(!/^\d{5}$/.test(zip)||!SAMPLE_POSTAL[zip])return {error:"Unknown sample ZIP. Use a listed fictional fixture."};if(state.zips.includes(zip))return{error:"That ZIP is already listed."};return {state:{...state,zips:[...state.zips,zip],consent:false}}}
 if(kind==="city"){const city=norm(raw?.city),region=norm(raw?.state).toUpperCase(),found=SAMPLE_CITIES.find(p=>cityKey(p.city,p.state)===cityKey(city,region));if(!found)return{error:"City and state must match a listed sample location."};if(state.cities.some(p=>cityKey(p.city,p.state)===cityKey(city,region)))return{error:"That city and state are already listed."};return{state:{...state,cities:[...state.cities,{city:found.city,state:found.state}],consent:false}}}
 if(kind==="state"){const region=norm(raw).toUpperCase();if(!stateCodes.includes(region))return{error:"Unknown sample state."};if(state.states.includes(region))return{error:"That state is already listed."};return{state:{...state,states:[...state.states,region],consent:false}}}
 return {error:"Unknown coverage type."};
}
export function coverageReady(s){return Boolean(s.consent&&["COMBINED","ZIP_ONLY"].includes(s.mode)&&SAMPLE_POSTAL[s.base]&&(s.mode==="ZIP_ONLY"||(s.radius!==""&&Number.isInteger(+s.radius)&&+s.radius>=1&&+s.radius<=200))&&s.zips.every(z=>!!SAMPLE_POSTAL[z])&&new Set(s.zips).size===s.zips.length)}
export function sampleMatch(s,zip,service){
 if(!coverageReady(s))return {status:"HELD",reason:"Review and accept sample coverage first."};
 if(service!=="HVAC")return{status:"NO_MATCH",reason:"Service differs from selected HVAC."};
 const p=SAMPLE_POSTAL[zip];if(!p)return{status:"HELD",reason:"Unknown sample ZIP; cannot establish coverage."};
 if(s.zips.includes(zip))return{status:"MATCH",reason:"Explicit additional ZIP (sample)."};
 if(s.mode==="COMBINED"){
  if(zip===s.base)return{status:"MATCH",reason:"Primary ZIP (sample)."};
  if(s.base==="36117"&&p.miles<=Number(s.radius))return{status:"MATCH",reason:"Within sample centroid radius."};
  if(s.base!=="36117")return{status:"HELD",reason:"Distance evidence unavailable for this sample base."};
 }
 if(s.cities.some(c=>cityKey(c.city,c.state)===cityKey(p.city,p.state))||s.states.includes(p.state))return{status:"PLANNING_ONLY",reason:"City/state plans require future verification; not a routing match."};
 return{status:"NO_MATCH",reason:"Outside selected sample coverage."};
}
