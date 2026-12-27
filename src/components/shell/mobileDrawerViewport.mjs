// Layout viewport coordinates: do not double-count the keyboard or safe area.
export function drawerViewport(layoutHeight, visualViewport) {
 const height=Number(layoutHeight);
 if(!Number.isFinite(height)||height<=0)return {top:0,bottom:0};
 const top=Math.max(0,Math.min(height,Number(visualViewport?.offsetTop)||0));
 const available=Number(visualViewport?.height);
 if(!Number.isFinite(available)||available<=0)return {top:0,bottom:0};
 return {top:Math.floor(top),bottom:Math.max(0,Math.ceil(height-top-available))};
}
