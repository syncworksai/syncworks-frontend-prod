// Feet, with home plate at the origin and center field along negative Z.
export const mound=[-1.45,0,-50];
export const releaseTime=.14;
// Local to the pitcher, facing home. Swing under the shoulder, then recover.
export function pitchingHand(p){
  const u=Math.max(0,Math.min(1,p/.21));
  const recovery=Math.max(0,Math.min(1,(p-.21)/.24));
  const angle=-1.27+2.58*(u*u*(3-2*u)-recovery*recovery*(3-2*recovery));
  return [.76,4.14-1.57*Math.cos(angle),-1.57*Math.sin(angle)];
}
function heldBall(p){
  const [x,y,z]=pitchingHand(p);
  return [mound[0]-x,y,mound[2]-z];
}
const [startX,startY,startZ]=heldBall(releaseTime);

export function ballPosition({phase,p,location,result,t,style,arc=0}) {
  if(phase==='pitch'){
    if(p<=releaseTime)return heldBall(p);
    // Preserve the timing meter and plate crossing at p=1 for every arc.
    const q=(p-releaseTime)/(1-releaseTime);
    return [startX*(1-q)+location*q,startY*(1-q)+3*q+(23+arc*5)*q*(1-q),Math.min(4,(-startZ)*(q-1))];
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
