export const OPEN_WORKOUT_SOURCE="user_led_workout";
export function buildOpenWorkoutItem({exercise,id,ymd,time="",dayLabel=""}) {
  const name=String(exercise?.name||"").trim();
  if(!name || name.length>80 || !id || !ymd)return null;
  return {id,workout_id:id,workout_name:"Open workout",ymd,planned_date:ymd,time,day_label:dayLabel,status:"Planned",source:OPEN_WORKOUT_SOURCE,user_led_training:true,
    exercises:[{id:id+":first",name,catalog_id:exercise.id||"",equipment:exercise.equipment||"",movement_pattern:exercise.movement_pattern||"",primary_muscles:Array.isArray(exercise.primary_muscles)?exercise.primary_muscles:[],secondary_muscles:Array.isArray(exercise.secondary_muscles)?exercise.secondary_muscles:[],planned_sets:1,sets:1,planned_reps:"",reps:"",planned_weight:"",current_target_weight:"",current_target_reps:"",rest_seconds:Math.min(180,Math.max(15,Number(String(exercise.rest||"60").match(/\d+/)?.[0]||60))),set_logs:[],source:"user_selected"}]};
}
export function decideOpenWorkoutLaunch({localMarker,cloudResponse}) {
  if(!cloudResponse || !Object.prototype.hasOwnProperty.call(cloudResponse,"active_workout"))return {kind:"unavailable"};
  const active=cloudResponse.active_workout;
  if(active!==null){
    const s=active?.session;
    const plannerId=String(active?.planner_item_id || s?.planner_item_id || "").trim();
    if(!s || s.status!=="active" || !s.id || !plannerId || !Array.isArray(s.exercises) || !s.exercises.length)return{kind:"blocked"};
    if(localMarker?.sessionId===s.id && String(localMarker?.plannerItem?.id||"")===plannerId)return {kind:"resume",plannerItem:localMarker.plannerItem,sessionId:s.id};
    if(localMarker)return {kind:"conflict"};
    return{kind:"resume",sessionId:s.id,plannerItem:{...s,id:plannerId,workout_id:active.workout_id||s.workout_id||plannerId,status:"Planned",cloud_resume_expected_session_id:s.id,resume_existing_active_workout:true}};
  }
  if(localMarker?.plannerItem && localMarker?.sessionId)return {kind:"resume",plannerItem:localMarker.plannerItem,sessionId:localMarker.sessionId};
  return{kind:"start"};
}
