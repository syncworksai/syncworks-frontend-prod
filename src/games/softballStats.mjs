// Display rates from unrounded totals. Both simulations exclude HBP and bunts.
export function battingLine(ab,bb,sf,bases){
  const h=bases.length;
  const tb=bases.reduce((sum,value)=>sum+value,0);
  const pa=ab+bb+sf;
  const format=n=>n.toFixed(3).replace(/^0\./,'.');
  return {pa,ab,h,tb,hr:bases.filter(n=>n===4).length,
    avg:ab?format(h/ab):'—',obp:pa?format((h+bb)/pa):'—',
    slg:ab?format(tb/ab):'—',ops:ab?format((h+bb)/pa+tb/ab):'—'};
}

export function practiceLine(rows){
  const bb=rows.filter(row=>row.result==='Walk').length;
  const sf=rows.filter(row=>row.result==='Sac fly').length;
  const bases=rows.map(row=>row.result==='Home run' && row.grade==='F' ? 0 :
    ['','Single','Double','Triple','Home run'].indexOf(row.result)).filter(n=>n>0);
  return battingLine(rows.length-bb-sf,bb,sf,bases);
}

export function exhibitionLine(game,side){
  const totals=key=>game.batting[side].reduce((sum,row)=>sum+row[key],0);
  return battingLine(totals('ab'),totals('bb'),0,game.contacts[side].map(c=>c.advance).filter(Boolean));
}

export function sprayChart(contacts){
  const counts=[0,0,0];
  const marks=contacts.map(({feet,angle,advance})=>{
    counts[angle < -15 ? 0 : angle > 15 ? 2 : 1]++;
    const a=angle*Math.PI/180;
    const x=160+Math.sin(a)*feet*.5, y=216-Math.cos(a)*feet*.5;
    return advance ? '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+(advance===4?'#ffcd63':'#dbff75')+'" stroke="#102317"/>' :
      '<path transform="translate('+x+' '+y+')" d="M-3 -3L3 3M-3 3L3 -3" stroke="white" stroke-width="2"/>';
  });
  return '<svg viewBox="0 0 320 230" role="img" aria-label="Fair contact by direction. Left '+counts[0]+', center '+counts[1]+', right '+counts[2]+'">'+
    '<path d="M160 216L54 110A150 150 0 0 1 266 110Z" fill="#164438" stroke="#8bbba8"/>'+
    '<path d="M160 216L16 72M160 216L304 72" stroke="#a6cbbe"/>'+
    '<path d="M160 216l-23 -23 23 -23 23 23Z" fill="#835c37" stroke="#eee"/>'+
    '<g fill="white" font-size="13" text-anchor="middle"><text x="42" y="52">LF '+counts[0]+'</text><text x="160" y="51">CF '+counts[1]+'</text><text x="278" y="52">RF '+counts[2]+'</text></g>'+marks.join('')+'</svg>';
}
