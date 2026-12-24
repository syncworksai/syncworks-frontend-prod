import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../src/pages/coastal-office-v4.html',import.meta.url),'utf8');
const script=html.match(/<script>(const sources=.*?)<\/script>/s)?.[1];
assert.ok(script,'environment script present');
const ids=new Map(),messages=[],handlers={};
function element(){return {value:'',checked:false,disabled:false,dataset:{},children:[],append(x){this.children.push(x)},setAttribute(k,v){this[k]=v},classList:{toggle(){}}}}
function get(id){if(!ids.has(id))ids.set(id,element());return ids.get(id)}
get('clock-mode').value='auto';get('manual-time').value='18:00';get('weather').value='clear';
let now=new Date(2026,11,16,8,0).getTime(),tick;
class FakeDate extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}}
const parent={postMessage:x=>messages.push(x)};
vm.runInNewContext(script,{Date:FakeDate,Number,String,parent,document:{getElementById:get,createElement:element,addEventListener(){}},window:{addEventListener:(k,v)=>{handlers[k]=v}},setInterval:f=>{tick=f}});
const scene=()=>get('scene').src.split('/').at(-1);
const choose=k=>get('scenes').children.find(x=>x.dataset.scene===k).onclick();
assert.equal(scene(),'morning.webp');
now=new Date(2026,11,16,13,0).getTime();tick();assert.equal(scene(),'afternoon.webp');
choose('night');assert.equal(scene(),'night.webp');assert.equal(get('clock-mode').value,'manual');
get('manual-time').value='09:30';get('manual-time').onchange();assert.equal(scene(),'morning.webp');
choose('storm');assert.equal(scene(),'storm.webp');assert.equal(get('effects').dataset.weather,'storm');
get('weather').value='clear';get('weather').onchange();assert.equal(scene(),'morning.webp');
get('weather-mode').checked=true;get('weather-mode').onchange();assert.equal(messages.at(-1).enabled,true);
handlers.message({source:{},data:{type:'coastal-weather-result',status:'ready',weather:'snow',receivedAt:now}});assert.equal(scene(),'morning.webp');
handlers.message({source:parent,data:{type:'coastal-weather-result',status:'ready',weather:'snow',label:'Snow',receivedAt:now}});assert.equal(scene(),'snow.webp');
choose('afternoon');assert.equal(get('weather-mode').checked,true);assert.equal(scene(),'snow.webp');
now+=46*60*1000;tick();assert.equal(scene(),'afternoon.webp');assert.match(get('live-status').textContent,/stale/);
choose('storm');assert.equal(messages.at(-1).enabled,false);assert.equal(get('weather-mode').checked,false);assert.equal(scene(),'storm.webp');
get('weather').value='clear';get('weather').onchange();get('clock-mode').value='auto';get('clock-mode').onchange();assert.equal(scene(),'afternoon.webp');
console.log('Coastal clock, manual modes, weather message and stale fallback checks passed.');
