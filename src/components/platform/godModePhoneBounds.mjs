export function godModePhoneBounds(viewHeight,headerBottom,dockTop){
  const top=Number.isFinite(headerBottom)&&headerBottom>0 ? Math.ceil(headerBottom) : null;
  const bottom=Number.isFinite(viewHeight)&&Number.isFinite(dockTop)&&dockTop>0 ? Math.max(0,Math.ceil(viewHeight-dockTop)) : null;
  if(top!==null && bottom!==null && top+bottom>=viewHeight) return {top:null,bottom:null};
  return {top,bottom};
}
