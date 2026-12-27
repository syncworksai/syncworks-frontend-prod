// Display recorded set facts only, never plans or inferred units.
const value=(row,keys)=>keys.map(k=>row?.[k]).find(v=>v!==undefined&&v!==null&&String(v).trim()!=="");
export function recordedSetSummary(row){
 const reps=value(row,["actual_reps","reps"]),weight=value(row,["actual_weight","weight"]);
 const unit=value(row,["weight_unit","unit"]),basis=value(row,["weight_basis","load_basis"]);
 const repBasis=row?.reps_basis==="each_side"?" each side":"";
 const load=basis==="bodyweight"?"Bodyweight":weight===undefined?"Load not recorded":String(weight)+(unit?" "+unit:" (unit unknown)")+(basis==="per_hand"?" per hand":basis==="per_side"?" per side":basis==="unspecified"?" (basis unknown)":"");
 return [load,reps===undefined?"Reps not recorded":String(reps)+" reps"+repBasis,row?.set_type==="warmup"?"Warm-up":""].filter(Boolean).join(" · ");
}
export function exactMovementCatalog(catalog,exercise){
 const current=String(exercise?.substitute_name||exercise?.name||"").trim().toLowerCase();
 if(!current||!Array.isArray(catalog))return undefined;
 return catalog.find(row=>String(row?.name||"").trim().toLowerCase()===current)
  || (!exercise?.substitute_name&&exercise?.catalog_id?catalog.find(row=>row?.id===exercise.catalog_id):undefined);
}
export function movementTutorialSearch(name){
 const clean=String(name||"").trim().slice(0,120);
 return clean?"https://www.youtube.com/results?search_query="+encodeURIComponent(clean+" proper form demonstration"):"";
}
