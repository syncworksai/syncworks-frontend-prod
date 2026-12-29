// The backend caps ticket list receipts at 200; unread is for those rows only.
export function inboxListCounts(data,loaded){
 const exact=(value)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0?value:null;
 const count=exact(data?.count);
 return {matches:count!==null&&count>=loaded?count:null,unread:exact(data?.unread_total)};
}
export function inboxPageSize(height){return Math.max(1,Math.floor(((Number.isFinite(height)?height:0)+8)/112));}
