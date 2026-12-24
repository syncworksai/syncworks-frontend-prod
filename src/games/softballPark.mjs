// Cache the park per camera. Moving players and ball use the same perspective.
export function park(view) {
  const bg = document.createElement('canvas');
  bg.width = 1200;
  bg.height = 1000;
  const c = bg.getContext('2d');
  c.scale(2,2);
  const horizon = view === 1 ? 105 : 164;
  const plate = view === 2 ? 470 : 438;
  const lens = [24,66,13][view];
  function project(x,z,y=0) {
    const k = lens / (lens + z);
    return [300 + x * k * (view === 1 ? 7 : 14), horizon + (plate-horizon)*k - y*k*23];
  }
  function shape(color,...points) {
    c.fillStyle=color;
    c.beginPath();
    for(const p of points) c.lineTo(...p);
    c.closePath();
    c.fill();
  }
  const sky=c.createLinearGradient(0,0,0,horizon);
  ['#172452','#815492','#fc856b','#ffd489'].forEach((s,i)=>sky.addColorStop(i/3,s));
  c.fillStyle=sky;
  c.fillRect(0,0,600,500);
  c.shadowColor='#ffb359';
  c.shadowBlur=44;
  c.fillStyle='#fff4c7';
  c.beginPath(); c.arc(398,horizon-39,24,0,7); c.fill();
  c.shadowBlur=0;
  for(let i=0;i<52;i++){
    const x=i*12, y=horizon-9-((i*77)%31);
    c.fillStyle='#553d62';
    c.fillRect(x,y,14,horizon-y);
    for(let j=0;j<8;j++) {
      c.fillStyle=(i+j)%3?'#fdaf74':'#875577';
      c.fillRect(x+2+j%3*4,y+3+Math.floor(j/3)*5,2,2);
    }
  }
  for(const x of [70,530]){
    c.fillStyle='#182239';
    c.fillRect(x-3,44,6,160);
    c.fillRect(x-32,30,64,25);
    c.shadowColor='#fff6ce'; c.shadowBlur=16;
    c.fillStyle='#fffdda';
    for(let i=0;i<14;i++) c.fillRect(x-29+i%7*8.5,33+Math.floor(i/7)*10,7,8);
    c.shadowBlur=0;
  }
  c.fillStyle='#164a40'; c.fillRect(0,horizon,600,500);
  for(let i=0;i<40;i++) {
    const y=project(0,i*9)[1];
    c.fillStyle=i%2?'#34815a':'#297452';
    c.fillRect(0,y,600,500-y);
  }
  const wall=project(0,300)[1];
  c.fillStyle='#112436'; c.fillRect(0,wall-29,600,29);
  c.fillStyle='#ffd15e'; c.fillRect(0,wall-30,600,3);
  c.textAlign='center'; c.font='bold 12px sans-serif';
  for(const [x,label] of [[90,'SYNCWORKS'],[300,'300 FT'],[510,'SYNCWORKS']]) c.fillText(label,x,wall-9);
  const dirt='#b76545';
  const arc=Array.from({length:61},(_,i)=>{
    const a=(i-30)*Math.PI/60;
    return project(89*Math.sin(a),42+71*Math.cos(a));
  });
  shape(dirt,...arc,[900,500],[-300,500]);
  shape('#378159',project(0,9),project(-36,46),project(0,82),project(36,46));
  for(const side of [-1,1]){
    shape('#ffeac7',project(side*.7,0),project(side*212,212),project(side*1.05,0));
    shape('#fffbef',project(side*2,0),project(side*2,5),project(side*2.12,5),project(side*2.12,0));
  }
  for(const [x,z] of [[0,92],[-46,46],[46,46],[0,50]]){
    const [u,v]=project(x,z);
    c.fillStyle='#fff7d9'; c.fillRect(u-8,v-3,16,6);
  }
  shape('#fff6db',[277,plate-13],[323,plate-13],[323,plate+2],[300,plate+14],[277,plate+2]);
  return {bg,project,plate};
}

export function players(c,field,progress,swing,view,number) {
  const line=(color,w,...ps)=>{
    c.strokeStyle=color; c.lineWidth=w; c.lineCap='round'; c.lineJoin='round';
    c.beginPath(); for(const p of ps) c.lineTo(...p); c.stroke();
  };
  const dot=(x,y,r,color)=>{
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,7); c.fill();
  };
  const [x,y]=field.project(0,50);
  c.save(); c.translate(x,y); c.scale(.95,.95);
  for(const s of [-1,1]) line('#152337',7,[0,-24],[s*9,-2]);
  line('#ed5844',17,[0,-38],[0,-23]);
  dot(0,-49,7,'#bd7552'); line('#182639',6,[-5,-54],[7,-54]);
  line('#bc7352',5,[6,-39],[15,-27]);
  line('#bd7552',5,[-6,-39],[-16,-29-14*Math.sin(Math.min(1,progress*6)*Math.PI)]);
  c.restore();
  if(view===2) return;
  c.save(); c.translate(148,field.plate+13);
  const scale=view===1?.68:1;
  c.scale(scale,scale);
  const turn=Math.sin(swing*Math.PI);
  const navy='#101932', white='#eee8dd', skin='#b96a43';
  line('#542d3466',20,[-95,3],[73,3]);
  for(const s of [-1,1]){
    line(navy,19,[s*49,-6],[s*49+17,-4]);
    line(white,27,[s*13,-96],[s*37+10*turn,-55],[s*49,-20]);
    line('#ca5036',5,[s*45,-32],[s*51,-29]);
  }
  c.translate(15*turn,0);
  line(navy,61,[0,-152],[0,-106]);
  line('#f45a3c',6,[-25,-94],[25,-94]);
  line(skin,19,[0,-169],[1,-186]);
  dot(3,-193,23,skin);
  line(navy,10,[9,-179],[21,-183]);
  dot(-2,-204,22,navy);
  line('#ed5036',7,[0,-205],[33,-206]);
  c.fillStyle=white; c.textAlign='center'; c.font='italic 900 37px sans-serif';
  c.fillText(number,-3,-116);
  const hand=[-26+117*turn,-174+49*turn];
  line('#88472f',16,[-22,-154],[-52+93*turn,-136],hand);
  line(skin,15,[21,-152],[24+43*turn,-130],hand);
  c.translate(...hand); c.rotate(-.47+2.13*turn);
  line('#c8d4df',7,[0,12],[0,-103]);
  line('#f9ab3c',14,[0,-57],[0,-119]);
  line(navy,5,[0,-88],[0,-99]); dot(0,0,11,white);
  c.restore();
}
