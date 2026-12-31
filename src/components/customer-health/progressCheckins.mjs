// Deterministic comparisons: only recorded values, explicit units, chronological dates.
export const CHECKIN_METRICS = [
  ["weight","Weight","lb"],["waist","Waist","in"],["chest","Chest","in"],["hips","Hips","in"],
  ["left_arm","Left arm","in"],["right_arm","Right arm","in"],["left_thigh","Left thigh","in"],["right_thigh","Right thigh","in"],
];
const positive = value => (typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value)) && Number(value)>0 ? Number(value) : null;
const time = row => Date.parse(row?.created_at || row?.ymd || row?.date || "");
export function compareRecordedMeasurements(rows=[]) {
  const sorted = rows.filter(row=>Number.isFinite(time(row)) && (row.type==="progress" || row.type==="weight" || (!row.type && (row.weight || row.measurements)))).slice().sort((a,b)=>time(a)-time(b));
  return CHECKIN_METRICS.map(([id,label,unit])=>{
    const points=sorted.map(row=>({value:positive(id==="weight" ? row.weight : (!row.measurements?.units || row.measurements.units==="in" ? row.measurements?.[id] : null)),date:row.ymd || row.date || row.created_at})).filter(item=>item.value!==null);
    const first=points[0]||null, latest=points.at(-1)||null;
    return {id,label,unit,first,latest,count:points.length,change:points.length>1?Math.round((latest.value-first.value)*100)/100:null};
  });
}
const CHECKINS = {
  weight:{title:"SyncFit weekly weigh-in",recurrence:"WEEKLY",description:"Optional check-in: record your weight in SyncFit under Progress & Measurements."},
  measurements:{title:"SyncFit monthly body measurements",recurrence:"MONTHLY",description:"Optional check-in: record your body measurements under Progress & Measurements."},
};
export function checkinPreset(key){return Object.prototype.hasOwnProperty.call(CHECKINS,key)?{...CHECKINS[key],key}:null}
export function findActiveCheckin(events,key){
  const preset=checkinPreset(key); if(!preset)return null;
  return events.find(event=>String(event?.source).toUpperCase()==="MANUAL" && String(event?.status || "ACTIVE").toUpperCase()==="ACTIVE" && String(event?.metadata?.event_category || "PERSONAL").toUpperCase()==="PERSONAL" && !event?.metadata?.business_id && (event?.metadata?.syncfit_checkin===key || event?.title===preset.title))||null;
}

export function latestRecordedCheckin(rows, kind) {
  const valid = compareRecordedMeasurements(rows).filter(row=>kind==="weight"?row.id==="weight":row.id!=="weight").map(row=>row.latest?.date).filter(Boolean);
  return valid.sort((a,b)=>Date.parse(b)-Date.parse(a))[0] || null;
}
