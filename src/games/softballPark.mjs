// Drawing coordinates are in a 600 x 500 camera frame.
function gradient(c,x,y,u,v,...colors) {
  const fill=c.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
}
function oval(c,color,x,y,w,h) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
}
function stroke(c,color,width,...points) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath();
  for(const p of points) c.lineTo(...p);
  c.stroke();
}
function poly(c,color,...points) {
  c.fillStyle=color; c.beginPath();
  for(const p of points) c.lineTo(...p);
  c.closePath(); c.fill();
}
function bloom(c,x,y,r,color) {
  const fill=c.createRadialGradient(x,y,0,x,y,r);
  fill.addColorStop(0,color); fill.addColorStop(1,'transparent');
  oval(c,fill,x,y,r,r);
}

// Cache the park per camera. Texture and crowd placement stay fixed between pitches.
export function park(view) {
  const bg=document.createElement('canvas');
  bg.width=1200; bg.height=1000;
  const c=bg.getContext('2d');
  c.scale(2,2);
  const horizon=[169,117,186][view], plate=[443,447,469][view];
  const lens=[24,66,13][view];
  function project(x,z,y=0) {
    const k=lens/(lens+z);
    return [300+x*k*[13,5,19][view],horizon+(plate-horizon)*k-y*k*23];
  }
  let seed=3842;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const wall=project(0,300)[1], rim=x=>wall-16*Math.pow((x-300)/300,2);
  c.fillStyle=gradient(c,0,0,0,wall,'#132854','#5d69a2','#e48986','#ffbd73','#fff0be');
  c.fillRect(0,0,600,500);
  for(let i=0;i<80;i++) {
    const x=rand()*600,y=rand()*wall*.57;
    oval(c,i%2?'#473a7826':'#ffa68742',x,y,rand()*94,rand()*3);
  }
  bloom(c,396,wall-78,100,'#ffbd61');
  oval(c,'#fff9d6',396,wall-78,17,17);
  for(let i=0;i<2;i++) {
    for(let x=-4;x<600;){
      const w=6+rand()*17,h=rand()*34+43+12*i+21*Math.cos(x*.021);
      c.fillStyle=i?'#303456':'#a46070'; c.fillRect(x,wall-h,w,h);
      if(rand()>.68) c.fillRect(x+w/2,wall-h-9,1,10);
      c.fillStyle='#ffda8899';
      for(let j=0;j<12;j++) c.fillRect(x+Math.floor(rand()*w/3)*3,wall-h+4+Math.floor(rand()*6)*4,1.6,1.3);
      x+=w+1;
    }
  }
  for(const x of [86,514]) {
    const y=wall*.19;
    for(const sign of [-1,1]) stroke(c,'#192439',2,[x+sign*6,wall],[x+sign*3,y]);
    for(let i=y;i<wall-60;i+=10) stroke(c,'#152536',1,[x-4,i],[x+4,i+10],[x-4,i+10]);
    c.fillStyle='#16233f'; c.fillRect(x-32,y-10,64,21);
    bloom(c,x,y,74,'#fffadbcc');
    for(let i=0;i<24;i++) oval(c,'#fffff3',x-26+i%8*7.5,y-6+Math.floor(i/8)*6,2.7,2.4);
  }
  for(let x=0;x<600;x++){
    const y=rim(x);
    c.fillStyle='#1b2941'; c.fillRect(x,y-48,1,50);
    c.fillStyle='#efb778'; c.fillRect(x,y-49,1,1);
    if(x%55<6)continue;
    for(let row=0;row<8;row++){
      c.fillStyle=['#b06755','#586881','#bec3b9','#394565','#e4a154'][Math.floor(rand()*5)];
      c.fillRect(x,y-46+row*3+rand()*2,1.4,2);
    }
  }
  for(let x=0;x<600;x+=30){
    const y=rim(x),u=rim(x+30);
    poly(c,gradient(c,x,y-21,x,y,'#205064','#0c2537'),[x,y-21],[x+30,u-21],[x+30,u+2],[x,y+2]);
    stroke(c,'#ffc449',2,[x,y-21],[x+30,u-21]);
    stroke(c,'#0d2739',1,[x,y-19],[x,y+1]);
  }
  c.fillStyle='#ffe7b8'; c.textAlign='center'; c.font='bold 10px sans-serif';
  for(const [x,s] of [[88,'S Y N C W O R K S'],[300,'300 FT'],[512,'S Y N C W O R K S']]) c.fillText(s,x,rim(x)-7);
  const edge=Array.from({length:61},(_,i)=>[10*i,rim(i*10)]);
  poly(c,'#9d5740',...edge,[600,500],[0,500]);
  c.save(); c.beginPath();
  for(const [x,y] of edge)c.lineTo(x,y+4);
  c.lineTo(600,500);c.lineTo(0,500);c.clip();
  c.fillStyle=gradient(c,0,wall,0,plate,'#789345','#30784a','#155238');
  c.fillRect(0,0,600,500);
  for(let i=-18;i<18;i+=2)poly(c,'#061e3729',project(i*14,0),project((i+1)*14,0),project((i+1)*14,330),project(i*14,330));
  const arc=Array.from({length:65},(_,i)=>{
    const a=(i-32)*Math.PI/64;
    return project(90*Math.sin(a),42+69*Math.cos(a));
  });
  poly(c,gradient(c,0,wall,0,500,'#d88a54','#bb6941','#8b442f'),...arc,[1700,500],[-1100,500]);
  poly(c,gradient(c,0,wall,0,plate,'#90a74a','#337547','#205d39'),project(0,10),project(-36,46),project(0,82),project(36,46));
  for(let i=0;i<18500;i++){
    c.fillStyle=i%2?'#ffeda821':'#31132221';
    c.fillRect(rand()*600,wall+rand()*(500-wall),rand()*2,.7);
  }
  c.restore();
  const mound=project(0,50);
  oval(c,'#ae623e',300,mound[1],28,6);
  for(const s of [-1,1]){
    stroke(c,'#ffefd7cc',2.2,project(s*1,0),project(s*212,212));
    stroke(c,'#ffeac488',2,[300+s*36,plate+27],[300+s*31,plate-47],[300+s*140,plate-47],[300+s*168,plate+27],[300+s*36,plate+27]);
    const [x]=project(s*212,212);
    stroke(c,'#ffce54',3,[x,rim(x)],[x,rim(x)-71]);
  }
  for(const [x,z] of [[0,92],[-46,46],[46,46],[0,50]]){
    const [u,v]=project(x,z);
    poly(c,'#fff7d9',[u-9,v],[u,v-3],[u+9,v],[u,v+3]);
  }
  poly(c,'#fff6db',[277,plate-13],[323,plate-13],[323,plate+2],[300,plate+14],[277,plate+2]);
  return {bg,project,plate};
}

export const uniforms={
  Midnight:['#0a1026','#234479','#68dcff'],
  Crimson:['#4c0d24','#e03440','#ffce70'],
  Emerald:['#042c32','#12876d','#e4ff97'],
  Violet:['#200d43','#7950d9','#ffade7'],
  Graphite:['#101422','#464c5e','#f5bc53']
};
export const tones=['#ffcfac','#e9a474','#b97346','#874629','#542d22'];
export const bats={Gold:'#ffb12e',Ice:'#82e4ff',Ember:'#ff5230',Pearl:'#fff6ef'};

export function batter(c,profile,turn=0) {
  const [dark,mid,trim]=uniforms[profile.kit];
  const skin=tones[profile.tone], ink='#0b1327';
  const fabric=gradient(c,-34,0,36,0,dark,mid,dark,mid);
  const pants=gradient(c,-50,0,50,0,'#b6bdcc','#fffcf1','#929daf','#e4e6e6','#fffbe6');
  const strokeHere=(color,width,...ps)=>stroke(c,color,width,...ps);
  c.save(); c.lineJoin='round'; c.lineCap='round';
  const left=profile.hand==='Left';
  if(left)c.scale(-1,1);
  oval(c,'#26132260',-10,1,96,10);
  for(const s of [-1,1]){
    const foot=s*52, knee=s*39+turn*11;
    poly(c,ink,[foot-11,-18],[foot+10,-19],[foot+14,-10],[foot+27,-5],[foot+27,0],[foot-12,0]);
    strokeHere(trim,3,[foot-10,-2],[foot+24,-2]);
    strokeHere('#ffffff',2,[foot+9,-8],[foot+16,-9]);
    strokeHere(ink,21,[foot,-23],[knee,-50]);
    strokeHere(trim,4,[foot-7,-28],[foot+10,-26]);
    poly(c,pants,[s*26,-114],[knee+14*s,-63],[knee+12*s,-45],[knee-11*s,-42],[knee-14*s,-55],[turn*12,-92],[-s*5,-110]);
    strokeHere(mid,3,[s*23,-108],[knee+9*s,-61],[knee+8*s,-48]);
    strokeHere('#35425c55',3,[knee-9,-53],[knee+5,-57]);
  }
  c.translate(16*turn,0);
  c.scale(profile.build==='Power'?1.13:profile.build==='Lean'?.9:1,1);
  strokeHere(skin,19,[0,-179],[3,-200]);
  const hand=[-35+116*turn,-183+45*turn];
  for(const s of [1,-1]){
    const shoulder=[30*s,-174], elbow=[s<0?-57+99*turn:41+22*turn,s<0?-143:-151];
    const cuff=[s<0?elbow[0]+6:elbow[0]-4,elbow[1]-10];
    strokeHere('#4b2832',18,shoulder,elbow,hand);
    strokeHere(skin,15,shoulder,elbow,hand);
    strokeHere('#401c2488',5,[elbow[0],elbow[1]+5],[hand[0],hand[1]+4]);
    strokeHere(fabric,23,shoulder,cuff);
    strokeHere(trim,3,[cuff[0]-9,cuff[1]+3],[cuff[0]+9,cuff[1]+1]);
  }
  poly(c,fabric,[-15,-193],[15,-190],[36,-181],[27,-138],[30,-113],[-27,-113],[-24,-142],[-39,-176]);
  strokeHere(trim,3,[-14,-192],[0,-187],[14,-190]);
  strokeHere(ink,7,[-26,-111],[27,-111]);
  strokeHere(trim,2,[-24,-116],[27,-116]);
  for(const y of [-122,-127])strokeHere('#ffffff30',2,[-20,y],[6,y-2]);
  c.save();
  if(left)c.scale(-1,1);
  c.textAlign='center'; c.fillStyle='#fffaf0'; c.font='900 11px sans-serif';
  c.fillText(profile.name.toUpperCase(),0,-170,51);
  c.font='900 41px sans-serif'; c.fillStyle=trim; c.fillText(profile.number,1,-131,47);
  c.fillStyle='#fff'; c.fillText(profile.number,-1,-133,47);
  c.restore();
  // Neck, jaw, ear, beard and fitted cap.
  oval(c,skin,4,-213,19,23);
  poly(c,skin,[17,-216],[26,-205],[21,-204],[19,-194],[8,-192],[0,-213]);
  if(profile.beard)poly(c,'#311f22',[1,-210],[10,-202],[21,-201],[19,-189],[10,-188],[-4,-202]);
  oval(c,'#321f22',-9,-215,10,17);
  oval(c,skin,0,-209,4,6);
  strokeHere(ink,2,[13,-214],[18,-215]);
  oval(c,ink,16,-211,1.6,1.6);
  oval(c,fabric,0,-228,22,16);
  poly(c,fabric,[-22,-229],[21,-230],[21,-219],[-22,-216]);
  strokeHere(trim,4,[5,-219],[35,-221]);
  strokeHere('#ffffff42',1,[-3,-242],[4,-236],[7,-221]);
  strokeHere('#ecedf4',17,[-55+96*turn,-146],hand);
  strokeHere('#aebcca',4,[-59+96*turn,-147],[hand[0]-4,hand[1]]);
  c.translate(...hand); c.rotate(-.51+2.15*turn);
  strokeHere(ink,8,[0,17],[0,-55]);
  strokeHere('#bcc7d9',7,[0,-32],[0,-100]);
  const metal=gradient(c,-8,0,8,0,ink,bats[profile.bat],'#fffcdd',bats[profile.bat],ink);
  poly(c,metal,[-3,-33],[-8,-64],[-8,-124],[8,-124],[8,-64],[3,-33]);
  for(const y of [-124,-100,-96,-67])strokeHere(ink,3,[-7,y],[7,y]);
  for(const y of [-9,6]){
    strokeHere('#f9f7ef',15,[-6,y],[6,y]);
    strokeHere('#a2acba',2,[-5,y+2],[6,y+2]);
  }
  c.restore();
}

export function players(c,field,progress,swing,view,profile) {
  const [x,y]=field.project(0,50);
  c.save(); c.translate(x,y); c.lineCap='round';
  oval(c,'#27182866',-6,0,24,3);
  for(const s of [-1,1]){
    stroke(c,'#e7e2d6',8,[s*3,-25],[s*9,-3]);
    stroke(c,'#121d35',4,[s*9,-1],[s*13,-1]);
  }
  stroke(c,'#b92e25',18,[0,-41],[0,-29]);
  oval(c,'#bf754d',0,-52,6,8); stroke(c,'#132141',6,[-7,-57],[5,-57]);
  stroke(c,'#ca8458',5,[7,-42],[15,-31]);
  oval(c,'#562a1d',15,-31,6,5);
  const release=[-17,-29-14*Math.sin(Math.min(1,progress*6)*Math.PI)];
  stroke(c,'#562a1d',7,[-7,-42],release);
  stroke(c,'#f4d6bc',5,[-7,-42],release);
  stroke(c,'#f9d9a3',2,[-6,-34],[6,-34]);
  c.restore();
  if(view===2)return;
  c.save(); c.translate(profile.hand==='Left'?445:155,field.plate+12);
  const scale=view===1?.74:1;
  c.scale(scale,scale);
  batter(c,profile,Math.sin(swing*Math.PI));
  c.restore();
}
