// Generic founder preview. Never embed personal goals, names, or financial records here.
export const YEAR = 2027;
export const PILLARS = [
  ["income", "Income", "Build & provide"], ["business", "Business", "Build & provide"],
  ["finance", "Finances", "Build & provide"], ["family", "Family", "Live & grow"],
  ["health", "Health", "Live & grow"], ["growth", "Personal growth", "Live & grow"],
];
export const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const text = (v, limit=180) => typeof v === "string" ? v.slice(0,limit) : "";
const num = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12 ? v : null;
const bool = v => v === true;
export const monthLabel = index => MONTH_NAMES[index] || "January";
export function newBoard() {
  return {
    version:1,title:"2027 Vision",annualWord:"",people:["Me","Assistant"],
    goals:PILLARS.map(([id,title,group]) => ({
      id,title,group,objective:"",unit:"",target:null,current:null,
      milestones:Array.from({length:4},()=>({text:"",done:false})),
      reward:"",affordable:false,
    })),
    actions:[],reflections:[],
  };
}
export function storageKey(id) {
  return typeof id==="string" && id.trim() ? "sw-private-vision-2027-v1:"+encodeURIComponent(id) : null;
}
export function progress(goal) {
  const a=num(goal?.current), b=num(goal?.target);
  return a===null || b===null || b<=0 ? null : Math.min(100,Math.floor(a/b*100));
}
export function rewardReady(goal) { return Boolean(goal?.reward?.trim() && goal.affordable===true && progress(goal)===100 && goal.current>=goal.target); }
export function yearDay(date=new Date()) {
  const start=Date.UTC(YEAR,0,1), end=Date.UTC(YEAR+1,0,1), today=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return Math.min((end-start)/86400000,Math.max(0,Math.floor((today-start)/86400000)+1));
}
export function normalizeBoard(input) {
  const seed=newBoard();
  if (input?.version!==1) return seed;
  const goals=seed.goals.map(g=>{
    const x=Array.isArray(input.goals)&&input.goals.find(y=>y?.id===g.id);
    if (!x) return g;
    return {...g,title:text(x.title,40).trim()||g.title,objective:text(x.objective,300),unit:text(x.unit,28),target:num(x.target),current:num(x.current),
      milestones:g.milestones.map((m,i)=>({text:text(x.milestones?.[i]?.text,150),done:bool(x.milestones?.[i]?.done)&&Boolean(text(x.milestones?.[i]?.text,150).trim())})),
      reward:text(x.reward,150),affordable:bool(x.affordable)};
  });
  const actions=Array.isArray(input.actions)?input.actions.filter(x=>x && typeof x.id==="string" && x.id.length>0&&x.id.length<=80 && [0,1].includes(x.owner)&&PILLARS.some(p=>p[0]===x.goal)&&text(x.text,180).trim()).slice(0,40).map(x=>({id:x.id,owner:x.owner,goal:x.goal,text:text(x.text),done:bool(x.done)})):[];
  const reflections=Array.from({length:12},(_,month)=>{
    const r=Array.isArray(input.reflections)&&input.reflections.find(x=>x?.month===month);
    if (!r) return null;
    const photo=typeof r.photo==="string" && r.photo.length<=150000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo)?r.photo:"";
    return {month,goal:PILLARS.some(p=>p[0]===r.goal)?r.goal:"",win:text(r.win,300),next:text(r.next,300),photo};
  }).filter(Boolean);
  return {...seed,title:text(input.title,50).trim()||seed.title,annualWord:text(input.annualWord,30),people:seed.people.map((p,i)=>text(input.people?.[i],25).trim()||p),goals,actions,reflections};
}
export function readBoard(storage,key) {
  if (!key) return newBoard();
  try{return normalizeBoard(JSON.parse(storage.getItem(key)));}catch{return newBoard();}
}
export function setGoal(board,id,patch) {return normalizeBoard({...board,goals:board.goals.map(g=>g.id===id?{...g,...patch}:g)});}
export function setReflection(board,reflection){return normalizeBoard({...board,reflections:[...board.reflections.filter(r=>r.month!==reflection.month),reflection]});}
export function inputNumber(v) {return v.trim()===""?null:num(Number(v));}

// Accept a plain versioned board JSON without touching storage or networking.
export function parseBoardImport(source) {
  if (typeof source!=="string" || source.length>2200000) throw Error("Board import is too large.");
  let x;try{x=JSON.parse(source);}catch{throw Error("Paste valid board JSON.");}
  if(!x||x.version!==1||typeof x.title!=="string"||!x.title.trim()||x.title.length>50||!Array.isArray(x.goals)||x.goals.length!==PILLARS.length)throw Error("Invalid version 1 vision board.");
  const ids=x.goals.map(g=>g?.id);
  if(new Set(ids).size!==PILLARS.length||!PILLARS.every(p=>ids.includes(p[0])))throw Error("Import must contain each of the six known goals.");
  for(const g of x.goals){
    if(typeof g.title!=="string"||!g.title.trim()||g.title.length>40)throw Error("Each goal needs a name of 1–40 characters.");
    for(const field of ["target","current"])if(g[field]!=null&&num(g[field])===null)throw Error("Goal amounts must be nonnegative numbers or null.");
    if(g.target===0)throw Error("A recorded target must be greater than zero.");
  }
  if(x.actions!==undefined&&(!Array.isArray(x.actions)||x.actions.length>40))throw Error("Too many actions or an invalid action list.");
  if(x.reflections!==undefined&&(!Array.isArray(x.reflections)||x.reflections.length>12))throw Error("Too many reflections or an invalid reflection list.");
  return normalizeBoard(x);
}

