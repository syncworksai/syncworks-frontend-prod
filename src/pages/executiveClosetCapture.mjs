export const CAPTURE_GROUPS = ["Dress shirts and casual shirts","Polos and knitwear","Trousers, jeans and shorts","Suits, jackets and layers","Shoes and belts","Gym clothes and athletic wear","Loungewear","Accessories"];
const TITLE = "Photograph existing wardrobe for Executive Closet";
const MARKER = "executive_closet_capture";
export function findCaptureTask(rows){
 return rows.find(row=>String(row?.metadata?.entity_type||"").toUpperCase()==="TASK" && !["DONE","ARCHIVED"].includes(String(row?.metadata?.task_status||"OPEN").toUpperCase()) && (row?.metadata?.executive_closet_action===MARKER||row?.title===TITLE));
}
export function captureTaskPayload(deadline,now,timezone){
 const due=new Date(deadline);
 if(!Number.isFinite(due.getTime())||!Number.isFinite(now.getTime())||due<=now)throw new Error("Choose a future task due date.");
 return {title:TITLE,description:"Photograph existing clothes by category in neutral light; note size, condition and fit. Review and restyle before purchasing.",source:"MANUAL",start_at:now.toISOString(),end_at:new Date(now.getTime()+30*60000).toISOString(),all_day:false,timezone,metadata:{entity_type:"TASK",task_status:"OPEN",task_priority:"NORMAL",task_deadline:due.toISOString(),task_unscheduled:true,fixed:false,task_category:"Executive Closet",action_url:"/customer/executive-closet",executive_closet_action:MARKER}};
}
