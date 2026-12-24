import {positions,bags} from './softballMatch.mjs';
import * as T from 'three';
import { visibleRadius } from './softballFlight.mjs';
import { uniforms, tones, bats } from './softballPark.mjs';

function texture(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function diamond(c,w,h){
  c.fillStyle='#357447';c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(w/680,h/680);
  for(let x=-340;x<340;x+=32){
    c.fillStyle='#164d3744';c.fillRect(x,-340,16,680);
  }
  const circle=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  c.lineWidth=9;c.strokeStyle='#a56140';c.beginPath();c.arc(0,0,296,0,Math.PI*2);c.stroke();
  circle(0,-39,69,'#bd744d');
  c.save();c.translate(0,-46);c.rotate(Math.PI/4);
  c.fillStyle='#42824d';c.fillRect(-26,-26,52,52);c.restore();
  circle(0,-50,7,'#bd744d');
  let seed=17;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<90000;i++){
    c.fillStyle=i%2?'#ffe8be2e':'#371b1624';
    c.fillRect(rand()*680-340,rand()*680-340,.55,.45);
  }
  c.strokeStyle='#fff4d9';c.lineWidth=.42;
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(0,0);c.lineTo(212*s,-212);c.stroke();

  }
}

// Wrap a continuous illustrated skyline and seating bowl around real field geometry.
function bowl(c,w,h){
  let seed=39;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const sky=c.createLinearGradient(0,0,0,h);
  ['#162760','#4462aa','#909ddd','#ffa47b','#ffcd8c'].forEach((v,i)=>sky.addColorStop(i/4,v));
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=0;i<120;i++){
    c.fillStyle=i%2?'#ff96702a':'#4043892b';
    c.beginPath();c.ellipse(rand()*w,rand()*350,rand()*190,rand()*6,0,0,7);c.fill();
  }
  for(let x=0;x<w;x+=16){
    const y=365-rand()*80;
    c.fillStyle='#303957';c.fillRect(x,y,17,150);
    c.fillStyle='#ffd690';
    for(let i=0;i<18;i++)c.fillRect(x+Math.floor(rand()*3)*5,y+Math.floor(rand()*9)*6,2,2);
  }
  c.fillStyle='#142539';c.fillRect(0,370,w,142);
  for(let i=0;i<24500;i++){
    const x=rand()*w,y=375+rand()*108;
    if(x%125<9)continue;
    c.fillStyle=['#f3c578','#b24439','#5c76a5','#ccdfe1','#365699'][i%5];
    c.fillRect(x,y,3,4);
  }
  for(const y of [369,415,467]){
    c.fillStyle='#0e2036';c.fillRect(0,y,w,12);
    c.fillStyle='#ffe497';c.fillRect(0,y,w,2);
  }
}

export function createStadium(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'low-power'});
  renderer.setSize(1080,900,false);
  const world=new T.Scene();
  const camera=new T.PerspectiveCamera(43,1.2,.07,1100);
  world.background=new T.Color('#344e96');
  world.fog=new T.FogExp2('#96aada',.00085);
  const resources=new Set();
  function keep(asset){resources.add(asset);return asset;}
  const boxGeo=keep(new T.BoxGeometry());
  const sphereGeo=keep(new T.SphereGeometry(1,20,14));
  const planeGeo=keep(new T.PlaneGeometry());
  const palette=new Map();
  function paint(color,lit=true){
    if(color.isMaterial)return color;
    const key=String(color)+lit;
    if(!palette.has(key))palette.set(key,keep(lit?new T.MeshStandardMaterial({color,roughness:.76}):new T.MeshBasicMaterial({color})));
    return palette.get(key);
  }
  function mapped(map,transparent=false){
    return keep(new T.MeshBasicMaterial({map:keep(map),transparent,side:T.DoubleSide,depthWrite:!transparent}));
  }
  function mesh(parent,geo,material,x,y,z,w=1,h=1,d=1){
    const m=new T.Mesh(geo,paint(material));
    m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
  }
  const box=(...args)=>mesh(args[0],boxGeo,...args.slice(1));
  const oval=(...args)=>mesh(args[0],sphereGeo,...args.slice(1));
  const plane=(...args)=>mesh(args[0],planeGeo,...args.slice(1));
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const up=new T.Vector3(0,1,0);
  function link(obj,a,b){
    obj.position.copy(a).lerp(b,.5);
    obj.scale.y=a.distanceTo(b);
    obj.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  }
  function tube(parent,mat,r1,r2){
    return mesh(parent,keep(new T.CylinderGeometry(r2,r1,1,16)),mat,0,0,0);
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  // A tight shadow volume gives the hitter and bat moving shadows at plate level.
  const sun=new T.DirectionalLight('#ffe0b1',2.15);
  sun.position.set(6,10,-4);
  if(renderer.shadowMap){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    sun.castShadow=true;
    sun.shadow.mapSize.set(512,512);
    Object.assign(sun.shadow.camera,{left:-9,right:9,bottom:-8,top:8,near:.5,far:30});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=.025;
    sun.shadow.intensity=.74;
    keep(sun.shadow);
  }
  const fill=new T.DirectionalLight('#d5e5ff',1.25);fill.position.set(-5,4,6);
  world.add(new T.HemisphereLight('#f5f7ff','#d5a286',1.55),sun,fill);
  const grass=keep(texture(2048,2048,diamond));
  grass.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  // Tile a fine grass-and-clay grain separately from the painted field markings.
  const grain=keep(texture(256,256,(c,w,h)=>{
    c.fillStyle='#888';c.fillRect(0,0,w,h);
    let seed=59;
    for(let i=0;i<14500;i++){
      seed=seed*16807%2147483647;
      c.fillStyle=i%2?'#555':'#bbb';
      c.fillRect(seed%256,Math.floor(seed/256)%256,1,2);
    }
  }));
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(45,45);
  const ground=plane(world,keep(new T.MeshStandardMaterial({map:grass,bumpMap:grain,bumpScale:.028,roughness:1})),0,0,0,680,680);
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  const backdrop=mesh(world,keep(new T.CylinderGeometry(365,365,216,144,1,true)),mapped(texture(4096,512,bowl)),0,105,0);
  backdrop.rotation.y=.4;
  // Near-field chalk needs its own geometry to stay sharp at plate level.
  const chalk=paint('#fff1d9',false);
  for(const side of [-1,1]){
    for(const x of [1.1,5.1])box(world,chalk,x*side,.009,.5,.104,.008,7);
    for(const z of [-3,4])box(world,chalk,3.1*side,.009,z,4.1,.008,.104);
    shadeFoot(side);
  }
  function shadeFoot(side){
    const grit=texture(256,384,(c,w,h)=>{
      let seed=654;
      const random=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let i=0;i<4200;i++){
        c.fillStyle=i%2?'#ffd6915c':'#692c2066';
        c.fillRect(random()*w,random()*h,random()*4,random()*2);
      }
    });
    plane(world,mapped(grit,true),side*3.1,.014,.5,4,7).rotation.x=-Math.PI/2;
  }
  const plate=new T.Shape();
  plate.moveTo(-.71,.7);plate.lineTo(.71,.7);plate.lineTo(.71,-.1);plate.lineTo(0,-.72);plate.lineTo(-.71,-.1);
  mesh(world,keep(new T.ShapeGeometry(plate)),paint('#fffdf0',false),0,.035,0).rotation.x=-Math.PI/2;
  for(const [x,z] of [[0,-92],[-46,-46],[46,-46],[0,-50]])box(world,'#fff9e3',x,.08,z,1.65,.16,1.2);
  const ring=(r,y,h,color)=>mesh(world,keep(new T.CylinderGeometry(r,r,h,144,1,true)),keep(new T.MeshBasicMaterial({color,side:T.BackSide})),0,y,0);
  ring(300,6,12,'#123f49');ring(299.8,12,1,'#ffca4b');
  const panels=texture(1024,128,(c,w,h)=>{
    const pad=c.createLinearGradient(0,0,0,h);
    pad.addColorStop(0,'#245564');pad.addColorStop(1,'#082a32');
    c.fillStyle=pad;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=64){
      c.fillStyle='#071f2a';c.fillRect(i,0,3,h);
      c.fillStyle='#427078';c.fillRect(i+3,0,2,h);
    }
    c.fillStyle='#faf4c5';c.textAlign='center';c.font='bold 54px sans-serif';
    c.fillText('300',512,83);
  });
  panels.wrapS=T.RepeatWrapping;panels.repeat.x=-15;
  mesh(world,keep(new T.CylinderGeometry(299.6,299.6,11.4,144,1,true)),mapped(panels),0,5.7,0);
  // Infield and outfield use one instanced batch for the distant players.
  const units=keep(new T.SphereGeometry(1,10,8));
  const uniformsFar=keep(new T.MeshLambertMaterial());
  const fielders=new T.InstancedMesh(units,uniformsFar,12*15);
  fielders.frustumCulled=false;
  keep(fielders);world.add(fielders);
  const joint=new T.Object3D(),color=new T.Color();
  function part(x,y,z,w,h,d,shade,tilt=0){
    joint.position.set(x,y,z);joint.scale.set(w,h,d);
    joint.rotation.z=tilt;joint.updateMatrix();
    fielders.setMatrixAt(fielders.count,joint.matrix);
    fielders.setColorAt(fielders.count++,color.set(shade));
  }
  function distant(x,z,shirt,stride,glove=false){
    part(x,.06,z,1.35,.05,.68,'#304335');
    part(x,3.63,z,.76,1.07,.51,shirt);
    part(x,5.05,z,.4,.51,.4,'#c2835c');
    part(x,5.38,z,.48,.26,.54,shirt);
    for(const side of [-1,1]){
      const dx=side*(.43+.23*stride);
      part(x+dx,1.62,z,.28,1.49,.3,'#f3efec',dx*.28);
      part(x+dx*1.55,.2,z,.27,.19,.47,'#172236');
      part(x+side*.82,3.54,z,.21,.81,.24,shirt,-side*.38);
      if(glove&&side===1)part(x+1.15,2.96,z,.41,.42,.33,'#6c3421');
    }
  }
  function defense(game,play,t,kit){
    fielders.visible=!!game;
    if(!game)return;
    fielders.count=0;
    const jog=Math.sin(t*Math.PI*8);
    const move=T.MathUtils.smoothstep(t,.08,.98);
    positions.forEach(([x,z],i)=>{
      const chasing=play?.fielder===i;
      if(chasing){
        const reach=play.advance?Math.min(1,29/Math.max(1,Math.hypot(play.target[0]-x,play.target[1]-z))):1;
        x+=(play.target[0]-x)*move*reach;
        z+=(play.target[1]-z)*move*reach;
      }
      distant(x,z,game.side?'#d74639':'#2368a8',chasing?jog:0,true);
    });
    game.bases.forEach((runner,base)=>{
      if(runner===null)return;
      const path=Math.min(3,base+move*(play?.advance||0));
      const i=Math.floor(path),next=bags[Math.min(3,i+1)];
      const x=bags[i][0]+(next[0]-bags[i][0])*(path-i);
      const z=bags[i][1]+(next[1]-bags[i][1])*(path-i);
      distant(x,z,kit,play?.advance?jog:0);
    });
    fielders.instanceMatrix.needsUpdate=true;
    fielders.instanceColor.needsUpdate=true;
  }
  const sign=texture(1024,384,()=>{});
  let lastBoard='';
  function updateBoard(name,hr,best,game){
    const key=JSON.stringify([name,hr,best,game?.score,game?.side,game?.inning,game?.done]);
    if(key===lastBoard)return;
    lastBoard=key;
    const c=sign.image.getContext('2d');
    c.fillStyle='#04111b';c.fillRect(0,0,1024,384);
    c.fillStyle='#103143';c.fillRect(14,14,996,78);
    c.strokeStyle='#91aeb1';c.lineWidth=6;c.strokeRect(5,5,1014,374);
    c.textAlign='center';c.fillStyle='#dafa72';c.font='bold 53px sans-serif';
    c.fillText(game?'SYNCWORKS  •  '+(game.done?'FINAL':(game.side?'BOTTOM ':'TOP ')+game.inning):'S Y N C W O R K S    •    D E R B Y',512,73,950);
    c.fillStyle='#fff';c.font='900 94px sans-serif';c.fillText(name.toUpperCase(),512,200,946);
    c.fillStyle='#ffbe55';c.font='bold 75px monospace';
    c.fillText(game?'CPU '+game.score[0]+'   YOU '+game.score[1]:'HR '+hr+'   BEST '+best+' FT',512,321,945);
    sign.needsUpdate=true;
  }
  box(world,'#102636',0,40,-308,145,58,8);
  plane(world,mapped(sign),0,40,-303,139,52);
  for(const x of [-49,49])box(world,'#193745',x,10,-307,4,20,4);
  const halo=mapped(texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffffff');g.addColorStop(.18,'#d9f3ffa6');g.addColorStop(1,'#aadaff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),true);
  const array=mapped(texture(256,96,c=>{
    c.fillStyle='#1b2d48';c.fillRect(0,0,256,96);c.fillStyle='#fffeed';
    for(let i=0;i<24;i++){c.beginPath();c.arc(16+32*(i%8),16+32*Math.floor(i/8),12,0,7);c.fill();}
  }));
  for(const s of [-1,1]){
    box(world,'#ffc144',s*212,27,-212,.9,54,.9);
    for(const a of [.29,.64,1.05]){
      const tower=group(world,s*284*Math.sin(a),0,-284*Math.cos(a));
      tower.rotation.y=-s*a;
      box(tower,'#253247',0,42,0,2,84,2);
      plane(tower,array,0,84,1.3,36,13.5);
      plane(tower,halo,0,84,2,82,75);
    }
  }
  // Fill the seating gaps with tier dividers and illuminated ribbon boards.
  const ribbon=texture(1024,64,(c,w,h)=>{
    c.fillStyle='#071f36';c.fillRect(0,0,w,h);c.fillStyle='#bded6c';
    c.font='bold 34px sans-serif';c.textAlign='center';
    c.fillText('◆     SYNCWORKS      •      S O F T B A L L      ◆',512,46);
  });
  ribbon.wrapS=T.RepeatWrapping;ribbon.repeat.x=-16;
  mesh(world,keep(new T.CylinderGeometry(339,339,6.2,144,1,true)),mapped(ribbon),0,33,0);
  const screen=group(world,2.65,0,-46);
  const net=texture(256,256,c=>{
    c.strokeStyle='#152034ba';c.lineWidth=2;
    for(let i=0;i<=256;i+=12){c.beginPath();c.moveTo(0,i);c.lineTo(256,i);c.moveTo(i,0);c.lineTo(i,256);c.stroke();}
  });
  plane(screen,mapped(net),0,3.4,0,5,6.8);
  for(const s of [-1,1]){
    box(screen,'#e13732',s*2.5,3.4,0,.14,6.8,.16);
    box(screen,'#e13732',0,3.4+3.34*s,0,5.1,.14,.16);
    box(screen,'#293340',s*2.5,.1,0,.2,.2,2.4);
  }
  const shadow=mapped(texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#160d1cc9');g.addColorStop(1,'#170c1400');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),true);
  function shade(x,z,w,d){
    const m=plane(world,shadow,x,.021,z,w,d);m.rotation.x=-Math.PI/2;return m;
  }
  shade(-1.5,-50,5,3);
  const footShade=shade(-3,0,5,4);
  // A continuous radius profile models muscle and fabric instead of straight pipes.
  function fitted(parent,material,radii){
    const profile=radii.map((r,i)=>new T.Vector2(r,i/(radii.length-1)-.5));
    return mesh(parent,keep(new T.LatheGeometry(profile,16)),material,0,0,0);
  }
  const jerseyMap=texture(1024,512,()=>{});
  function stitch(player,side){
    const [base,main,accent]=uniforms[player.kit];
    const c=jerseyMap.image.getContext('2d');
    c.save();
    if(side<0){c.translate(1024,0);c.scale(-1,1);}
    c.fillStyle=main;c.fillRect(0,0,1024,512);
    for(const x of [256,768]){
      c.fillStyle=base;c.fillRect(x-43,0,86,512);
      c.fillStyle=accent;c.fillRect(x-46,0,5,512);c.fillRect(x+41,0,5,512);
    }
    for(let i=0;i<512;i+=5){
      c.fillStyle='#ffffff0d';c.fillRect(0,i,1024,1);
      c.fillStyle='#05092316';c.fillRect(0,i+1,1024,1);
    }
    c.fillStyle=accent;c.fillRect(0,15,1024,6);c.fillRect(0,447,1024,5);
    c.textAlign='center';c.font='900 46px sans-serif';c.fillStyle='white';
    c.fillText(player.name.toUpperCase(),512,113,297);
    c.font='900 231px sans-serif';c.lineWidth=19;c.strokeStyle=base;
    c.strokeText(player.number,512,337,267);
    c.lineWidth=8;c.strokeStyle=accent;c.strokeText(player.number,512,337,267);
    c.fillText(player.number,512,337,267);
    c.restore();jerseyMap.needsUpdate=true;
  }
  // The torso and head turn independently. Each arm reaches the shared grip.
  function athlete(isHitter=false){
    const root=group(world);
    const jersey=keep(new T.MeshStandardMaterial({color:'#bb202c'}));
    const trim=keep(new T.MeshStandardMaterial({color:'#ffd955'}));
    const skin=keep(new T.MeshStandardMaterial({color:'#af683d'}));
    const hip=group(root,0,2.94,0);
    const torso=group(hip);
    const shape=[[.49,0],[.555,.16],[.548,.22],[.51,.27],[.55,.31],[.52,.39],[.533,.54],[.57,.77],[.63,1.03],[.683,1.22],[.69,1.34],[.58,1.49],[.26,1.62]];
    const cloth=keep(new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),40,-Math.PI));
    const uv=cloth.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setY(i,shape[i%shape.length][1]/1.62);
    const fabric=isHitter?keep(new T.MeshStandardMaterial({map:keep(jerseyMap),roughness:.96})):jersey;
    mesh(torso,cloth,fabric,0,0,0,1,1,.72);
    oval(hip,'#e4e6ef',0,-.07,0,.57,.36,.406);
    oval(torso,'#151929',0,.074,0,.579,.108,.426);
    for(const s of [-1,1])box(torso,'#ccd0dc',.32*s,.09,.346,.069,.15,.05);
    oval(torso,trim,0,1.59,0,.33,.06,.275);
    oval(torso,skin,0,1.7,0,.212,.28,.21);
    const head=group(torso,0,2.11,0);
    oval(head,skin,0,0,0,.344,.44,.36);
    oval(head,skin,0,-.092,-.19,.288,.32,.233);
    oval(head,skin,0,-.045,-.408,.063,.09,.075);
    const beard=oval(head,'#352325',0,-.248,-.152,.3,.22,.285);
    oval(head,'#302329',0,.03,.124,.362,.343,.303);
    oval(head,jersey,0,.236,.02,.4,.298,.43);
    oval(head,trim,0,.14,-.36,.362,.044,.322);
    oval(head,jersey,0,.151,.007,.41,.099,.45);
    oval(head,trim,0,.531,.02,.054,.04,.052);
    const limbs=[];
    for(const side of [-1,1]){
      oval(head,skin,side*.332,-.05,.002,.065,.108,.07);
      oval(head,'#251e20',side*.135,.012,-.387,.047,.02,.02);
      const thigh=fitted(root,'#e1e5ed',[.29,.321,.322,.305,.276,.23,.207,.211]);
      const calf=fitted(root,'#dde1ed',[.208,.192,.212,.214,.184,.172,.158,.148]);
      const knee=oval(root,'#e1e5ed',0,0,0,.203,.203,.203);
      const shoe=group(root);
      oval(shoe,jersey,0,.154,-.128,.182,.145,.37);
      oval(shoe,'#f6f6ef',0,.076,-.128,.193,.067,.389);
      oval(shoe,jersey,0,.42,0,.145,.32,.15);
      oval(shoe,trim,0,.66,0,.156,.042,.164);
      oval(shoe,trim,0,.231,-.145,.17,.069,.12);
      if(isHitter){
        for(let i=0;i<3;i++)box(shoe,'#fff9e7',0,.277-i*.014,-.09-i*.06,.215,.02,.025);
      }
      const sleeve=fitted(root,jersey,[.23,.251,.236,.211,.206,.185]);
      const shoulder=oval(root,jersey,0,0,0,.23,.233,.23);
      const cuff=tube(root,trim,.18,.18);
      const arm=tube(root,skin,.172,.134);
      const elbow=oval(root,skin,0,0,0,.136,.136,.136);
      const forearm=fitted(root,skin,[.136,.155,.15,.132,.108,.094,.088]);
      const glove=group(root);
      if(!isHitter && side<0){
        oval(glove,'#652f19',0,0,0,.29,.345,.165);
        oval(glove,'#b8652d',0,0,-.08,.21,.26,.12);
      }else{
        oval(glove,'#f6fafc',0,0,0,.143,.152,.14);
        oval(glove,trim,0,-.11,0,.146,.045,.134);
      }
      limbs.push({side,thigh,calf,knee,shoe,sleeve,shoulder,cuff,arm,elbow,forearm,glove});
    }
    function pose(rotation,bend,reach,width,load=0,turn=0){
      const shift=.16*load-.22*turn;
      hip.position.z=shift;
      hip.position.y=2.90-bend;
      torso.rotation.y=rotation;
      torso.scale.x=width;
      head.rotation.y=-rotation-.62;
      for(const l of limbs){
        const s=l.side;
        const stride=s<0?.21*load-.19*turn:0;
        const lift=s<0?.17*load:0;
        const ankle=v(.81*s,.22+lift,.69*s+stride);
        const knee=v(.72*s,1.48-bend*.6+lift,.57*s-.39-bend+shift+stride*.5);
        l.knee.position.copy(knee);
        link(l.thigh,v(.27*s,hip.position.y,shift),knee);
        link(l.calf,knee,ankle);
        l.shoe.position.copy(ankle);l.shoe.position.y=lift;l.shoe.rotation.y=-s*.46+.45*turn;
        const joint=v(s*.575*width,1.34,0).applyQuaternion(torso.quaternion).add(hip.position);
        l.shoulder.position.copy(joint);
        const hand=reach(s);
        const mid=joint.clone().lerp(hand,.5);
        const offset=Math.sqrt(Math.max(.04,.92**2-joint.distanceToSquared(hand)/4));
        const axis=hand.clone().sub(joint).normalize();
        const pole=s<0?v(1,-.55,-1):v(.62,-1,.15);
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        mid.addScaledVector(pole,offset);
        l.elbow.position.copy(mid);
        link(l.sleeve,joint,joint.clone().lerp(mid,.64));
        link(l.cuff,joint.clone().lerp(mid,.59),joint.clone().lerp(mid,.67));
        link(l.arm,joint.clone().lerp(mid,.6),mid);
        link(l.forearm,mid,hand);l.glove.position.copy(hand);
      }
    }
    return {root,torso,beard,skin,jersey,trim,pose};
  }
  const hitter=athlete(true),pitcher=athlete();
  pitcher.root.position.set(-1.45,0,-50);pitcher.root.rotation.y=Math.PI;
  const alloy=keep(new T.MeshStandardMaterial({metalness:.36,roughness:.33}));
  const bat=group(hitter.root);
  const wood=tube(bat,alloy,.048,.104);wood.scale.y=2.82;wood.position.y=1.19;
  const barrel=tube(bat,alloy,.105,.105);barrel.scale.y=1.05;barrel.position.y=2.12;
  for(const y of [-.23,.44,1.73,1.81,2.64])oval(bat,'#1b2338',0,y,0,.107,.043,.107);
  hitter.root.traverse(part=>{
    if(part.isMesh)part.castShadow=true;
  });
  const leather=keep(texture(512,256,(c,w,h)=>{
    c.fillStyle='#efff34';c.fillRect(0,0,w,h);
    for(const row of [72,184]){
      c.strokeStyle='#bb3826';c.lineWidth=3;c.beginPath();
      for(let x=0;x<=w;x++){
        const y=row+30*Math.cos(x*Math.PI/128);
        c.lineTo(x,y);
      }
      c.stroke();
      for(let x=0;x<w;x+=9){
        const y=row+30*Math.cos(x*Math.PI/128);
        c.beginPath();c.moveTo(x-3,y-6);c.lineTo(x+3,y+6);c.stroke();
      }
    }
  }));
  const ball=oval(world,keep(new T.MeshStandardMaterial({
    map:leather,emissive:'#585400',roughness:.74
  })),0,0,0,.19,.19,.19);
  const ballShade=shade(0,0,.8,.5);
  let lastLabel='';
  function render({view,player,phase,p,swing,t,position,hr=0,best=0,game=null,play=null}){
    const [,main,accent]=uniforms[player.kit];
    const side=player.hand==='Left'?-1:1;
    hitter.root.visible=view!==2;
    footShade.visible=hitter.root.visible;
    hitter.root.position.x=footShade.position.x=-2.82*side;
    hitter.root.scale.x=side;
    updateBoard(player.name,hr,best,game);
    defense(game,play,t,main);
    pitcher.jersey.color.set(game&&game.side===0?'#2368a8':'#bb202c');
    hitter.skin.color.set(tones[player.tone]);
    hitter.jersey.color.set(main);hitter.trim.color.set(accent);
    hitter.beard.visible=player.beard;
    alloy.color.set(bats[player.bat]);
    if(lastLabel!==JSON.stringify(player)){
      lastLabel=JSON.stringify(player);
      stitch(player,side);
    }
    // Drive to contact, then finish across the body instead of reversing the bat.
    const turn=T.MathUtils.smoothstep(swing,0,.36);
    const finish=T.MathUtils.smoothstep(swing,.36,.96);
    const load=phase==='pitch'?Math.sin(Math.PI*Math.min(p,1)):0;
    const grip=v(.89+turn*.49-finish*.84,4.14-turn*.99+finish*1.18,.54-turn*.65+load*.14-finish*.81);
    const direction=v(.26+.74*turn-1.55*finish,.94*(1-turn)+.6*finish,.31*(1-turn)-.64*Math.sin(finish*Math.PI*.82)).normalize();
    bat.position.copy(grip);bat.quaternion.setFromUnitVectors(up,direction);
    hitter.pose(-.94+turn*1.15+finish*.58,.21+load*.14-.09*turn,s=>grip.clone().addScaledVector(direction,s*.134),
      player.build==='Power'?1.16:player.build==='Lean'?.91:1,load,turn);
    const pitch=Math.sin(Math.min(1,p*5)*Math.PI);
    pitcher.pose(.1,.1,s=>v(s*.64,s===1?3.05+pitch:3.55,-.81),1);
    ball.visible=ballShade.visible=!!position;
    if(position){
      ball.position.set(...position);
      ball.rotation.set(.45+p*6+t*17,.6+t*7,p*2+t*8);
      ballShade.position.set(position[0],.04,position[2]);
    }
    const eye=[v(0,3.88,11),v(0,11,17),v(-.85*side,4.85,5.8)][view];
    const target=[v(0,2.8,-6),v(0,0,-10),v(0,3.3,-8)][view];
    if(phase==='flight'&&position){
      const mix=T.MathUtils.smoothstep(t,.035,.26);
      const chase=v(...position);
      const offset=v(-position[0],0,-position[2]).normalize().multiplyScalar(47);
      offset.y=16;
      eye.lerp(chase.clone().add(offset),mix);
      target.lerp(chase,T.MathUtils.smoothstep(t,0,.048));
    }
    if(position)ball.scale.setScalar(visibleRadius(eye.distanceTo(ball.position)));
    camera.position.copy(eye);camera.lookAt(target);
    renderer.render(world,camera);
  }
  // Use the full width of the landscape panel without cropping the stance.
  function resize(){
    const frame=canvas.parentElement;
    if(!frame?.clientHeight||!frame.clientWidth)return;
    const aspect=T.MathUtils.clamp(frame.clientWidth/frame.clientHeight,1.2,2.45);
    if(Math.abs(camera.aspect-aspect)<.01)return;
    camera.aspect=aspect;camera.updateProjectionMatrix();
    const height=Math.round(Math.sqrt(972000/aspect));
    renderer.setSize(Math.round(height*aspect),height,false);
    renderer.render(world,camera);
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  if(canvas.parentElement)observer?.observe(canvas.parentElement);
  return {render,dispose(){
    observer?.disconnect();
    resources.forEach(asset=>asset.dispose());
    renderer.dispose();
  }};
}
