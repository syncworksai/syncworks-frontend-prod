// Phone work surfaces fit between actual portaled header and dock, never hidden ModeBar.
export function businessCanvasBounds(height,headerBottom,dockTop,visualBottom){
 const full=Math.max(0,Number(height)||0);const top=Math.min(full,Math.max(0,Number.isFinite(headerBottom)&&headerBottom>0?headerBottom:115));
 const end=Math.max(top,Math.min(full,Number.isFinite(dockTop)&&dockTop>0?dockTop:full-84,Number.isFinite(visualBottom)?visualBottom:full));
 return {top:Math.ceil(top),bottom:Math.max(0,Math.ceil(full-end+4)),short:end-top<450};
}
export function measureBusinessCanvas(){
 const h=document.querySelector("[data-syncworks-global-header=true]"),d=document.querySelector("nav.sw-role-mobile-nav");
 const hr=h?.getBoundingClientRect(),dr=d?.getBoundingClientRect();const v=window.visualViewport;
 return businessCanvasBounds(window.innerHeight,hr?.height?hr.bottom:undefined,dr?.height?dr.top:undefined,v?v.offsetTop+v.height:undefined);
}
