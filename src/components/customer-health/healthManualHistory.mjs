export function localWorkoutDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
const clean=s=>String(s??"").trim();
const normalized=s=>clean(s).toLowerCase().replace(/[ _-]+/g,"_");
export function parseManualWorkout({date,rows,duration="",notes=""},today=localWorkoutDate()){
 const errors=[],exercises=[],byName=new Map(),lines=String(rows||"").split(/\r?\n/).map((text,index)=>({text:text.trim(),line:index+1})).filter(x=>x.text);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||"")||date>today||Number.isNaN(new Date(date+"T12:00:00").getTime()))errors.push("Enter the actual workout date, not a future date.");
 if(duration!==""&&(!/^\d+$/.test(String(duration))||Number(duration)<1||Number(duration)>720))errors.push("Elapsed minutes must be a known value from 1 to 720, or blank.");
 if(lines.length<1||lines.length>100)errors.push("Enter 1–100 actual sets.");
 if(clean(notes).length>2000)errors.push("Notes are too long.");
 for(const {text,line} of lines){
  const cols=text.split(text.includes("|")?"|":"\t").map(clean);if(cols.length!==7){errors.push("Line "+line+": use all seven fields.");continue;}
  const [name,reps,weight,unitRaw,repBasisRaw,loadBasisRaw,setTypeRaw]=cols;const unit=normUnit(unitRaw),reps_basis=normalized(repBasisRaw),weight_basis=normalized(loadBasisRaw),set_type=normalized(setTypeRaw).replace("warm_up","warmup");
  const validLoad=/^\d{1,4}(?:\.\d{1,3})?$/.test(weight)&&Number(weight)>=0&&Number(weight)<=2000;
  if(!name||name.length>120||!/^\d{1,3}$/.test(reps)||Number(reps)<1||Number(reps)>100||!validLoad||!["total","each_side"].includes(reps_basis)||!["total","per_hand","per_side","bodyweight","unspecified"].includes(weight_basis)||!["working","warmup"].includes(set_type)||(weight_basis==="bodyweight"?(Number(weight)!==0||unit!==""):!["lb","kg"].includes(unit))){
    errors.push("Line "+line+": check name, actual reps, load, unit and both conventions; specify working or warmup.");continue;
  }
  const key=name.toLowerCase().replace(/\s+/g," ");let entry=byName.get(key);if(!entry){entry={name,sets:[]};byName.set(key,entry);exercises.push(entry);}
  entry.sets.push({reps:Number(reps),weight,unit,reps_basis,weight_basis,set_type});
 }
 if(exercises.length>40||exercises.some(e=>e.sets.length>30))errors.push("Up to 40 exercises and 30 sets per movement.");
 return{errors,payload:errors.length?null:{date,duration_minutes:duration===""?null:Number(duration),notes:clean(notes),exercises}};
}
function normUnit(raw){const value=normalized(raw);return value==="lbs"||value==="pounds"?"lb":value==="kilograms"?"kg":value==="none"||value==="-"?"":value;}
export function manualSetLabel(set){const load=set.weight_basis==="bodyweight"?"Bodyweight":String(set.weight)+" "+set.unit+(set.weight_basis==="per_hand"?" per hand":set.weight_basis==="per_side"?" per side":set.weight_basis==="unspecified"?" (load basis unspecified)":"");return load+" × "+set.reps+(set.reps_basis==="each_side"?" each side":"")+" · "+(set.set_type==="warmup"?"warm-up":"working");}
export function formatManualHistoryDate(value){const raw=String(value||"");return /^\d{4}-\d{2}-\d{2}$/.test(raw)?raw+"T12:00:00":raw;}

export function matchesManualHistoryReceipt(record,payload){
 if(!record?.id||record.source!=="manual_history"||record.actual_completion_date!==payload.date||record.active_seconds!==null||record.rest_seconds!==null||record.total_seconds!==(payload.duration_minutes===null?null:payload.duration_minutes*60)||!Array.isArray(record.exercises)||record.exercises.length!==payload.exercises.length)return false;
 return payload.exercises.every((e,i)=>{const saved=record.exercises[i];return saved.name===e.name.replace(/\s+/g," ")&&Array.isArray(saved.set_logs)&&saved.set_logs.length===e.sets.length&&e.sets.every((s,j)=>{const row=saved.set_logs[j];return Number(row.actual_reps)===s.reps&&String(row.actual_weight??"").trim()!==""&&Number(row.actual_weight)===Number(s.weight)&&row.weight_unit===s.unit&&row.weight_basis===s.weight_basis&&row.reps_basis===s.reps_basis&&row.set_type===s.set_type&&row.set_duration_seconds===null;});});
}
