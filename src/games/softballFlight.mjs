// Feet, with home plate at the origin and center field along negative Z.
export function ballPosition({phase,p,location,result,t,style,arc=0}) {
  if(phase==='pitch'){
    return [-1.5*(1-p)+location*p,3+(23+arc*5)*p*(1-p),Math.min(4,50*(p-1))];
  }
  if(phase!=='flight'||!result.feet)return null;
  const angle=result.angle*Math.PI/180;
  const distance=result.feet*t;
  return [
    location*(1-t)+Math.sin(angle)*distance,
    (1-t)*3+result.feet*(style==='Cut'?.44:.59)*t*(1-t),
    -Math.cos(angle)*distance
  ];
}

// Keep a visible softball at release without magnifying it as it travels downfield.
export function visibleRadius(cameraDistance){
  return Math.max(.16,Math.min(.55,cameraDistance*.009));
}
