const parseDay = value => {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y,m,d]=value.split("-").map(Number);
  const result=new Date(y,m-1,d,12);
  return result.getFullYear()===y&&result.getMonth()===m-1&&result.getDate()===d?result:null;
};
const localDay = date=>new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
export function residentWeek(account, portal, communicationMatches, now=new Date()){
  const asOf=account?.balance_scope==="TENANT_ONLY"?parseDay(account.as_of):null;
  const start=asOf&&localDay(asOf);
  if(start)start.setDate(start.getDate()-((start.getDay()+6)%7));
  // Compute end separately so December/January and month boundaries are safe.
  const last= start?localDay(start):null;
  if(last)last.setDate(last.getDate()+6);
  const due=parseDay(account?.verified_next_rent_date);
  const rent= !asOf||!due?"unavailable":due<asOf?"unavailable":due<=last?"due":"none";
  const verified= communicationMatches&&portal?.maintenance_schedule_verified===true&&Array.isArray(portal.maintenance);
  const current=localDay(now);
  const weekStart=localDay(current);weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
  const weekEnd=localDay(weekStart);weekEnd.setDate(weekEnd.getDate()+6);
  const open=(communicationMatches&&Array.isArray(portal?.maintenance)?portal.maintenance:[]).filter(x=>!["COMPLETED","CANCELLED","CANCELED"].includes(x.status));
  const scheduled=verified?open.map(item=>({item,when:item.scheduled_for?new Date(item.scheduled_for):null})).filter(x=>x.when&&!Number.isNaN(x.when.getTime())&&["SCHEDULED","IN_PROGRESS"].includes(x.item.status)&&localDay(x.when)>=current&&localDay(x.when)<=weekEnd).sort((a,b)=>a.when-b.when):[];
  return {rent,due:rent==="due"?account.verified_next_rent_date:null,maintenanceVerified:verified,upcoming:scheduled[0]||null,active:open[0]||null};
}
