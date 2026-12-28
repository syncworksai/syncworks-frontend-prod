export const HOME_SNAPSHOT_FRESH_MS=5*60*1000;
export const HOME_SNAPSHOT_LAST_KNOWN_MS=20*60*1000;
export function mergeHomeSnapshotSlices(previous,value,now){
 const result={};
 for(const key of ["events","tasks"]){
  const complete=value[key+"_complete"]===true;
  const prior=previous?.[key];const retained=!complete&&prior?.complete===true&&now-prior.checkedAt<HOME_SNAPSHOT_LAST_KNOWN_MS;
  result[key]=retained?{...prior,stale:true}:{rows:value[key],complete,checkedAt:now,stale:false};
 }
 return result;
}
export function readHomeSnapshotSlices(slices,now){
 if(!slices)return null;
 const value={freshComplete:true};
 for(const key of ["events","tasks"]){
  const slice=slices[key],age=slice?now-slice.checkedAt:Infinity;
  const usable=slice&&age>=0&&age<HOME_SNAPSHOT_LAST_KNOWN_MS;
  value[key]=usable?slice.rows:[];value[key+"_complete"]=!!(usable&&slice.complete);
  value[key+"_stale"]=!!(usable&&slice.complete&&(slice.stale||age>=HOME_SNAPSHOT_FRESH_MS));
  if(!value[key+"_complete"]||value[key+"_stale"])value.freshComplete=false;
 }
 return value;
}
