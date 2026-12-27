// Fail closed on home equipment when the athlete has explicitly selected what is available.
// A generic cardio machine does not establish treadmill/bike/rower access;
// a regular bench does not establish an incline/decline bench.
const known=new Set(["bodyweight","bands","dumbbells","kettlebell","bench","barbell","cardio"]);
const tokenMap={
 "bodyweight":"bodyweight","floor":"bodyweight","mat":"bodyweight","wall":"bodyweight","no equipment":"bodyweight",
 "resistance band":"bands","resistance bands":"bands","band":"bands","bands":"bands",
 "dumbbell":"dumbbells","dumbbells":"dumbbells","kettlebell":"kettlebell","kettlebells":"kettlebell",
 "bench":"bench","flat bench":"bench","barbell":"barbell","rack":"barbell","barbell + rack":"barbell","cardio machine":"cardio",
};
export function confirmedHomeEquipment(exercise,selected,catalog=[]){
 if(!exercise||!Array.isArray(selected)||!selected.length)return false;
 const available=new Set(selected.filter(x=>known.has(x)));
 const name=String(exercise.name||exercise.exercise_name||"").trim().toLowerCase();
 const canonical=Array.isArray(catalog)?catalog.find(e=>name&&String(e?.name||"").trim().toLowerCase()===name):undefined;
 const text=String(exercise.equipment||canonical?.equipment||"").trim().toLowerCase();
 const key=exercise.equipment_key||canonical?.equipment_key;
 if(key&&(!known.has(key)||!available.has(key)))return false;
 if(!text)return false;
 const parts=text.split(/\s+and\s+|\s*\+\s*|\s*,\s*/);
 return parts.length>0&&parts.every(part=>tokenMap[part]&&available.has(tokenMap[part]));
}
