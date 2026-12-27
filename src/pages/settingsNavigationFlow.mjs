// Close top-layer dialog synchronously before handing control to a route/menu.
export function leaveSettingsDialog(dialog,clear,next){
 if(dialog?.open)dialog.close();
 clear();
 next?.();
}
export function identityViewportBounds(height,header,docks,visualBottom=height){
 const h=Math.max(1,Number(height)||1);
 const visible=rect=>rect&&rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<h;
 const top=visible(header)&&header.bottom<Math.min(220,h*.4)?Math.max(0,Math.ceil(header.bottom)):Math.min(115,Math.floor(h*.25));
 const dock=docks.filter(rect=>visible(rect)&&rect.top>=h*.5&&rect.bottom>=h*.75).reduce((lowest,rect)=>Math.min(lowest,rect.top),h-84);
 const lower=Math.min(dock,Number(visualBottom)||h);
 return {top,bottom:Math.max(0,Math.ceil(h-Math.max(top+1,lower)+6))};
}
