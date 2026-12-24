import { batter, uniforms, tones, bats } from './softballPark.mjs';

export function profile(data) {
  const pick=(value,options)=>options.includes(value)?value:options[0];
  return {
    name:typeof data?.name==='string' && data.name.trim()?data.name.trim().slice(0,18):'Slugger',
    number:/^\d{1,2}$/.test(data?.number)?String(data.number):'07',
    hand:pick(data?.hand,['Right','Left']),
    build:pick(data?.build,['Athletic','Power','Lean']),
    tone:Number.isInteger(data?.tone) && tones[data.tone]?data.tone:2,
    kit:pick(data?.kit,Object.keys(uniforms)),
    bat:pick(data?.bat,Object.keys(bats)),
    beard:data?.beard===true
  };
}

export function editor(root,userId,apply) {
  const key=userId!=null?'sw.softball.v1.'+userId:null;
  let saved=profile();
  try { if(key)saved=profile(JSON.parse(localStorage.getItem(key))); } catch { /* Session only */ }
  const modal=root.querySelector('#editor');
  const form=modal.querySelector('form');
  const fields=form.elements;
  const ctx=modal.querySelector('canvas').getContext('2d');
  const read=()=>profile({...Object.fromEntries(new FormData(form)),tone:Number(fields.tone.value),beard:fields.beard.checked});
  function preview(){
    const p=read();
    ctx.save(); ctx.clearRect(0,0,480,360);
    ctx.translate(240,330);ctx.scale(.95,.95);
    batter(ctx,p); ctx.restore();
  }
  form.oninput=preview;
  modal.querySelector('#discard').onclick=()=>modal.close();
  root.querySelector('#edit').onclick=()=>{
    for(const [k,v] of Object.entries(saved)){
      if(k==='beard')fields[k].checked=v;
      else fields.namedItem(k).value=v;
    }
    preview(); modal.showModal();
  };
  function save(next){
    saved=next;
    let persisted=false;
    try { if(key){localStorage.setItem(key,JSON.stringify(saved));persisted=true;} } catch { /* Private browsing */ }
    apply(saved,persisted);
  }
  for(const hand of ['Left','Right']){
    const button=root.querySelector(hand==='Left'?'#lefty':'#righty');
    button.onclick=()=>{
      if(!button.disabled && saved.hand!==hand)save({...saved,hand});
    };
  }
  form.onsubmit=e=>{
    e.preventDefault();
    modal.close();
    save(read());
  };
  return saved;
}

export const editorMarkup=`
<dialog id="editor" aria-labelledby="sb-edit-title">
 <form>
  <h2 id="sb-edit-title">Edit player</h2>
  <canvas width="480" height="360" aria-label="Uniform and stance preview"></canvas>
  <div class="sb-options">
   <label>Jersey name<input name="name" maxlength="18" required></label>
   <label>Number<input name="number" inputmode="numeric" maxlength="2" pattern="[0-9]{1,2}" required></label>
   <label>Jersey<select name="kit">${Object.keys(uniforms).map(k=>'<option>'+k+'</option>').join('')}</select></label>
   <label>Bat<select name="bat">${Object.keys(bats).map(k=>'<option>'+k+'</option>').join('')}</select></label>
   <label>Batting side<select name="hand"><option>Right</option><option>Left</option></select></label>
   <label>Build<select name="build"><option>Athletic</option><option>Lean</option><option>Power</option></select></label>
   <label>Skin tone<select name="tone">${['Light','Tan','Medium','Brown','Deep'].map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')}</select></label>
   <label>Beard<input type="checkbox" name="beard"/></label>
  </div>
  <p>Solo name and number · Team cup uses its batting order. Appearance applies to all hitters on this device.</p>
  <div class="sb-options"><button type="button" id="discard">Cancel</button><button type="submit">Save player</button></div>
 </form>
</dialog>`;
