// Founder-private planning reference only. Static public Census places, not
// postal cities, address validation, active service areas, geocoding or routing.
// Lazy-load this module when entering the City planning UI; searches are local.
import data00 from './censusPlaces2026Data00.mjs';
import data01 from './censusPlaces2026Data01.mjs';
import data02 from './censusPlaces2026Data02.mjs';
import data03 from './censusPlaces2026Data03.mjs';
import data04 from './censusPlaces2026Data04.mjs';
import data05 from './censusPlaces2026Data05.mjs';
import data06 from './censusPlaces2026Data06.mjs';
import data07 from './censusPlaces2026Data07.mjs';
import data08 from './censusPlaces2026Data08.mjs';
import data09 from './censusPlaces2026Data09.mjs';

export const CENSUS_PLACES_SOURCE=Object.freeze({
 vintage:2026,rowCount:32363,jurisdictions:52,coverage:'50 states, District of Columbia and Puerto Rico; excludes other Island Areas and is not a complete postal-address/city directory',
 sourceUrl:'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_place_national.zip',
 sourcePage:'https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2026.html',
 recordLayout:'https://www.census.gov/programs-surveys/geography/technical-documentation/records-layout/gaz-record-layouts.2026.html',
 typeCodes:'https://www.census.gov/library/reference/code-lists/legal-status-codes.html',
 publicUse:'https://www.census.gov/about/policies/open-gov.html',
 citation:'U.S. Census Bureau, 2026 National Places Gazetteer Files, downloaded 2026-12-30. Census open data, source attributed; planning directory transformation only.',
 archiveSha256:'af678e2d990827c89ee39b98c82de6e90b693c7361ff0e559ae3076670dd2863',
 textSha256:'e10cb8004732684fa2a75b9d6030c6c9171674d6b112cff29dbc1bc31a9b82fa',
 canonicalProjectionSha256:'d1b5b39461daef74fffd68d598559aa7c9d992f87b5210035a05c518cd75765a',
 planningOnly:true,coverageVerified:false,
});
const TYPES=[['00',''],['21','borough'],['25','city'],['37','municipality'],['43','town'],['47','village'],['53','city and borough'],['55','comunidad'],['57','CDP'],['62','zona urbana'],['CG','consolidated government'],['CN','corporation'],['MG','metropolitan government'],['UC','urban county'],['UG','unified government']];
const shards=[data00,data01,data02,data03,data04,data05,data06,data07,data08,data09];
const packed=Object.assign({},...shards);
export const CENSUS_PLACE_STATE_CODES=Object.freeze(Object.keys(packed).sort());
const validState=new Set(CENSUS_PLACE_STATE_CODES);
const norm=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const compare=(a,b)=>a<b?-1:a>b?1:0;
let byId=null,entries=null;
function load(){
 if(entries)return;
 const lookup=new Map(),rows=[];
 for(const state of CENSUS_PLACE_STATE_CODES){
  const [stateFips,text]=packed[state];
  for(const line of text.split('\n')){
   const [lsad,suffix]=TYPES[parseInt(line[0],16)];
   const funcstat=line[1],geoid=stateFips+line.slice(2,7),name=line.slice(7),canonicalName=suffix?name+' '+suffix:name;
   if(!/^\d{7}$/.test(geoid)||!name||lookup.has(geoid))throw new Error('Invalid static Census place data');
   const item=Object.freeze({geoid,state,name,canonicalName,type:suffix||'place (LSAD not specified)',lsad,funcstat});
   lookup.set(geoid,item);rows.push({item,key:norm(name),canonicalKey:norm(canonicalName)});
  }
 }
 if(lookup.size!==CENSUS_PLACES_SOURCE.rowCount||CENSUS_PLACE_STATE_CODES.length!==CENSUS_PLACES_SOURCE.jurisdictions)throw new Error('Incomplete static Census place data');
 rows.sort((a,b)=>compare(a.key,b.key)||compare(a.item.state,b.item.state)||compare(a.item.geoid,b.item.geoid));
 byId=lookup;entries=rows;
}
export function getCensusPlace(geoid){
 if(typeof geoid!=='string'||!/^\d{7}$/.test(geoid))return null;
 load();return byId.get(geoid)||null;
}
const empty=()=>({items:[],total:0,nextOffset:null});
export function searchCensusPlaces(query='',options={}){
 if(typeof query!=='string'||query.length>120||!options||typeof options!=='object'||Array.isArray(options))return empty();
 const {state:rawState='',offset:rawOffset=0,limit:rawLimit=25}=options;
 if(typeof rawState!=='string')return empty();
 let state=rawState.trim().toUpperCase();
 if(state&&!validState.has(state))return empty();
 const trailing=query.match(/^(.*),\s*([A-Za-z]{2})\s*$/u);
 if(trailing){const code=trailing[2].toUpperCase();if(!validState.has(code)||(state&&state!==code))return empty();state=code;query=trailing[1];}
 const key=norm(query);
 if(query.trim()&&!key)return empty();
 const offset=Number.isSafeInteger(rawOffset)&&rawOffset>=0?rawOffset:0;
 const limit=Number.isSafeInteger(rawLimit)?Math.min(50,Math.max(1,rawLimit)):25;
 load();const items=[];let total=0;
 for(const row of entries){
  if((state&&row.item.state!==state)||(key&&!row.key.startsWith(key)&&!row.canonicalKey.startsWith(key)))continue;
  if(total>=offset&&items.length<limit)items.push(row.item);
  total++;
 }
 return {items,total,nextOffset:offset+items.length<total?offset+items.length:null};
}
