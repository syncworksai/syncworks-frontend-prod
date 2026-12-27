export function inboxViewportBounds(height,header,docks,viewport){
 const h=Math.max(1,height),visible=r=>r&&r.width>0&&r.height>0&&r.bottom>0&&r.top<h;
 const top=visible(header)&&header.bottom<Math.min(220,h*.4)?Math.max(0,Math.ceil(header.bottom)):Math.min(108,Math.floor(h*.25));
 const dock=docks.filter(r=>visible(r)&&r.top>=h*.5).reduce((lowest,r)=>Math.min(lowest,r.top),h-84);
 const bottom=Math.min(dock,viewport?viewport.offsetTop+viewport.height:h);
 return {top,bottom:Math.max(0,Math.ceil(h-Math.max(top+1,bottom)))};
}
export function inboxInstanceKey(userId,scope,businessId){return JSON.stringify([userId??null,scope,scope==="BUSINESS"?businessId??null:null]);}
export function currentInboxReceipt(active,expected,current,thread,selected){return active&&expected===current&&String(thread)===String(selected);}
