import React, {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import "./CoastalOceanLab.css";

const assets="/coastal-office-v4/";
const objects=[
 ["lamp",14.2578,28.8194,14.974,34.7222],["monitor",37.4349,33.5648,24.8698,33.4491],
 ["paperwork",5.0781,63.0787,18.4245,11.6898],["notepad",22.4609,68.287,11.849,8.1019],
 ["telephone",25.7161,54.0509,10.4818,13.1944],["keyboard",34.8307,67.3611,36.7839,8.3333],
 ["mail",64.0625,50,11.71875,14.93056],["tablet",77.60417,51.04167,14.0625,18.40278],
 ["chair",26.5625,76.85185,47.52604,71.99074]
];
const vertex=`
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vCompression;
void main(){
 vec3 p=position;
 vec2 base=position.xy;
 vec3 tx=vec3(1.,0.,0.),ty=vec3(0.,1.,0.);
 for(int i=0;i<8;i++){
  float j=float(i);
  float k=.24*pow(1.32,j);
  float angle=-1.35+sin(j*2.39996)*.65;
  vec2 d=vec2(cos(angle),sin(angle));
  float amp=.30*pow(.72,j);
  float phase=k*dot(d,base)-sqrt(9.81*k)*uTime*.72+j*j*1.618;
  float sn=sin(phase),cs=cos(phase),q=.65;
  p.xy+=q*amp*d*cs;
  p.z+=amp*sn;
  vec3 deriv=vec3(-q*amp*k*d*sn,amp*k*cs);
  tx+=deriv*d.x;ty+=deriv*d.y;
 }
 vCompression=1.-(tx.x*ty.y-tx.y*ty.x);
 vNormal=normalize(mat3(modelMatrix)*cross(tx,ty));
 vWorld=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;
const fragment=`
uniform vec3 uSky;
uniform vec3 uDeep;
uniform vec3 uSun;
uniform vec3 uLight;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vCompression;
void main(){
 vec2 q=vWorld.xz;
 float dist=length(cameraPosition-vWorld);
 float detail=1.-smoothstep(12.,90.,dist);
 vec2 ripple=vec2(0.);
 for(int i=0;i<5;i++){
  float j=float(i);
  vec2 d=vec2(cos(j*2.39996),sin(j*2.39996));
  float k=3.1+j*1.73;
  ripple+=d*cos(dot(q,d)*k-uTime*sqrt(9.81*k)*.65+j*j)*.018;
 }
 vec3 n=normalize(vNormal+vec3(ripple.x,0.,ripple.y)*detail);
 vec3 v=normalize(cameraPosition-vWorld);
 float fresnel=.02+.98*pow(1.-clamp(dot(n,v),0.,1.),5.);
 vec3 reflected=reflect(-v,n);
 vec3 reflectedSky=mix(uSky,uSky*.55,smoothstep(0.,.8,max(reflected.y,0.)));
 float shore=-12.+2.5*sin(q.x*.065);
 float depth=max(0.,(shore-q.y)*.085);
 vec3 shallow=mix(vec3(.10,.32,.28),uDeep,smoothstep(0.,2.5,depth));
 vec3 color=mix(shallow,reflectedSky,fresnel);
 float surf=1.-smoothstep(.05,.65,abs(vWorld.y-(.085*(q.y-shore))));
 float foam=surf*smoothstep(.02,.20,vCompression);
 color=mix(color,mix(uSky,vec3(.65,.72,.72),.45),foam*.85);
 vec3 halfway=normalize(normalize(uSun)+v);
 float gleam=pow(max(dot(n,halfway),0.),110.);
 float broad=pow(max(dot(n,halfway),0.),10.);
 color+=uLight*(gleam*.65+broad*.035);
 float distanceToEye=length(cameraPosition-vWorld);
 color=mix(color,uSky,smoothstep(65.,165.,distanceToEye)*.85);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;
const skyVertex=`varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const skyFragment=`
uniform vec3 uHorizon;uniform vec3 uZenith;uniform vec3 uSun;uniform vec3 uLight;
varying vec3 vDirection;
void main(){
 vec3 d=normalize(vDirection);
 vec3 col=mix(uHorizon,uZenith,smoothstep(0.,.75,max(d.y,0.)));
 float s=max(dot(d,normalize(uSun)),0.);
 col+=uLight*(pow(s,28.)*.13+pow(s,2400.)*.9);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const looks={
 day:{horizon:0x95c3db,zenith:0x326baf,deep:0x084e65,sun:[-.55,.65,-.8],light:0xffe8b5},
 sunset:{horizon:0xe3a16c,zenith:0x34486f,deep:0x173c54,sun:[-.45,.10,-1],light:0xffa35e},
 night:{horizon:0x172c48,zenith:0x061329,deep:0x0a2435,sun:[.4,.32,-1],light:0x91b8f2}
};
export default function CoastalOceanLab(){
 const host=useRef(null),settings=useRef({look:"sunset",motion:true}),controller=useRef(null);
 const [look,setLook]=useState("sunset"),[motion,setMotion]=useState(true),[status,setStatus]=useState("Starting 3D renderer…");
 useEffect(()=>{settings.current={look,motion};controller.current?.refresh()},[look,motion]);
 useEffect(()=>{
  const target=host.current;if(!target)return;
  let renderer,observer,raf=0,disposed=false,failed=false,time=0,last=0,previous=0;
  let oceanGeometry,oceanMaterial,skyGeometry,skyMaterial,beachGeometry,beachMaterial;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;last=0;previous=0};
  function fail(){failed=true;stop();setStatus("3D unavailable on this device. Showing the photographic fallback.");if(renderer)renderer.domElement.style.visibility="hidden"}
  function cleanup(){disposed=true;stop();observer?.disconnect();document.removeEventListener("visibilitychange",refresh);reduced.removeEventListener?.("change",refresh);window.removeEventListener("resize",resize);if(renderer){renderer.domElement.removeEventListener("webglcontextlost",onLost);renderer.domElement.remove();renderer.dispose()}oceanGeometry?.dispose();oceanMaterial?.dispose();skyGeometry?.dispose();skyMaterial?.dispose();beachGeometry?.dispose();beachMaterial?.dispose();controller.current=null}
  function onLost(e){e.preventDefault();fail()}
  let scene,camera,water,sky;
  function paint(){
   const p=looks[settings.current.look];
   water.uSky.value.setHex(p.horizon);water.uDeep.value.setHex(p.deep);water.uSun.value.set(...p.sun).normalize();water.uLight.value.setHex(p.light);water.uTime.value=time;
   sky.uHorizon.value.setHex(p.horizon);sky.uZenith.value.setHex(p.zenith);sky.uSun.value.copy(water.uSun.value);sky.uLight.value.copy(water.uLight.value);
   beachMaterial.color.setHex(settings.current.look==="night"?0x343b45:settings.current.look==="sunset"?0xa77b57:0xb8a17e);
   renderer.render(scene,camera);
  }
  function loop(t){raf=0;if(disposed||failed||document.hidden||!settings.current.motion||reduced.matches)return;if(!previous||t-previous>=32){time+=last?Math.min((t-last)/1000,.1):0;last=t;previous=t;try{paint()}catch{fail();return}}raf=requestAnimationFrame(loop)}
  function refresh(){if(disposed||failed||!renderer)return;stop();try{paint()}catch{fail();return}if(!document.hidden&&settings.current.motion&&!reduced.matches)raf=requestAnimationFrame(loop)}
  function resize(){if(disposed||failed||!renderer)return;const w=target.clientWidth,h=target.clientHeight;if(!w||!h)return;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();refresh()}
  try{
   renderer=new THREE.WebGLRenderer({alpha:false,antialias:false,powerPreference:"low-power"});
   renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.domElement.setAttribute("aria-hidden","true");renderer.domElement.addEventListener("webglcontextlost",onLost);target.appendChild(renderer.domElement);
   scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(44,1,.1,260);camera.position.set(0,9,7);camera.lookAt(0,2,-24);
   water={uTime:{value:0},uSky:{value:new THREE.Color()},uDeep:{value:new THREE.Color()},uSun:{value:new THREE.Vector3()},uLight:{value:new THREE.Color()}};
   oceanGeometry=new THREE.PlaneGeometry(240,240,144,144);oceanMaterial=new THREE.ShaderMaterial({uniforms:water,vertexShader:vertex,fragmentShader:fragment});
   const surface=new THREE.Mesh(oceanGeometry,oceanMaterial);surface.rotation.x=-Math.PI/2;surface.position.z=-65;scene.add(surface);
   beachGeometry=new THREE.PlaneGeometry(150,65,96,40);
   beachGeometry.rotateX(-Math.PI/2);
   const bp=beachGeometry.attributes.position;
   for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getZ(i)-8;bp.setXYZ(i,x,.085*(z+12-2.5*Math.sin(x*.065)),z)}
   beachGeometry.computeVertexNormals();beachMaterial=new THREE.MeshBasicMaterial({color:0xb8a17e});scene.add(new THREE.Mesh(beachGeometry,beachMaterial));
   sky={uHorizon:{value:new THREE.Color()},uZenith:{value:new THREE.Color()},uSun:{value:new THREE.Vector3()},uLight:{value:new THREE.Color()}};
   skyGeometry=new THREE.SphereGeometry(190,24,12);skyMaterial=new THREE.ShaderMaterial({uniforms:sky,vertexShader:skyVertex,fragmentShader:skyFragment,side:THREE.BackSide,depthWrite:false});
   scene.add(new THREE.Mesh(skyGeometry,skyMaterial));
   controller.current={refresh};observer=new ResizeObserver(resize);observer.observe(target);window.addEventListener("resize",resize);document.addEventListener("visibilitychange",refresh);reduced.addEventListener?.("change",refresh);
   resize();if(!failed)setStatus("3D ocean • rendered on your device");
  }catch{fail()}
  return cleanup;
 },[]);
 return <section className="coastal-ocean-lab">
  <div className="coastal-ocean-toolbar"><strong>3D ocean experiment</strong><span role="status">{status}</span></div>
  <div className="coastal-ocean-stage">
   <div className="coastal-ocean-exterior" style={{backgroundImage:`url(${assets}${look==="day"?"afternoon":look}.webp)`}} ref={host}/>
   <img className="coastal-ocean-room" src={assets+"room.webp"} alt="Dark coastal office"/>
   {objects.map(([name,left,top,width,height])=><img key={name} className="coastal-ocean-prop" src={assets+name+".webp"} alt="" style={{left:left+"%",top:top+"%",width:width+"%",height:height+"%"}}/>)}
  </div>
  <div className="coastal-ocean-toolbar"><label>Lighting <select value={look} onChange={e=>setLook(e.target.value)}><option value="day">Daylight</option><option value="sunset">Sunset</option><option value="night">Night</option></select></label><label><input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/> Wave motion</label></div>
  <p>Experimental real-time 3D water and sky behind the existing photographic office. No simulated business links or live weather in this view; return to Coastal Office for those controls. Prototype sloped shoreline, geometric rolling waves and crest-driven foam. Photorealistic surf, live weather and full 3D furniture remain in development.</p>
 </section>;
}
