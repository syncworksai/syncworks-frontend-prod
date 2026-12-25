// Experimental batting index for a single competition cohort, not an overall rating.
// Input is one latest, deduplicated record per plate appearance from an authorized source.
const totalBases={'1B':1,'2B':2,'3B':3,HR:4,OUT:0,K:0,FC:0,ROE:0};
export function battingIndex(events,playerId,cohort){
  const seen=new Set();
  let ab=0,hits=0,extra=0,walks=0,sf=0;
  for(const e of events){
    if(e.source!=='scorebook'||!e.final||!e.verified||e.voided||e.playerId!==playerId||e.cohort!==cohort)continue;
    if(!e.id||seen.has(e.id))throw new Error('Missing or duplicate appearance ID');
    seen.add(e.id);
    if(e.result==='BB'){walks++;continue;}
    if(e.result==='SF'){sf++;continue;}
    if(!Object.hasOwn(totalBases,e.result))throw new Error('Unknown scoring result');
    ab++;
    const bases=totalBases[e.result];
    if(bases){hits++;extra+=bases-1;}
  }
  const pa=ab+walks+sf;
  if(!ab||pa<10)return {pa,rating:null,status:'Unrated'};
  // Illustrative neutral baseline, pending calibration against verified league data.
  const contact=(hits+15)/(ab+30);
  const power=(extra+9)/(ab+30);
  const reach=(hits+walks+16.5)/(pa+30);
  const value=50+100*(.45*(contact-.50)+.30*(power-.30)+.25*(reach-.55));
  return {cohort,pa,ab,hits,walks,extra,rating:Math.min(99,Math.max(1,Math.round(value))),
    status:pa<50?'Provisional':'Established'};
}

// Do not replace an unmeasured skill with an assumed score.
// Inputs must already be calibrated to the same competition and comparison period.
export function overall({batting,fielding,arm,running}){
  const skills=[batting,fielding,arm,running];
  const weights=[.50,.25,.10,.15];
  if(skills.some(s=>!s||s.status!=='Established'||!Number.isFinite(s.rating)||
    s.rating<1||s.rating>99||!s.cohort||s.cohort!==batting.cohort))return null;
  return Math.round(skills.reduce((sum,s,i)=>sum+s.rating*weights[i],0));
}
