// Device-only statement preview. No upload, storage or financial record mutation.
export function parseReceiptCsv(text, maxRows=1000){
 const input=String(text||"").replace(/^\uFEFF/,"");
 if(input.length>2000000)throw Error("File is too large; choose a statement under 2 MB.");
 const rows=[];let row=[],field="",quoted=false,closed=false;
 const push=()=>{row.push(field);field="";closed=false;};
 const finish=()=>{push();if(row.some(cell=>cell.trim()))rows.push(row);row=[];if(rows.length>maxRows+30)throw Error("Choose a shorter statement (up to 1,000 transactions).");};
 for(let i=0;i<input.length;i++){
  const ch=input[i];
  if(quoted){if(ch==='"'){if(input[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=ch;continue}
  if(ch==='"'){if(field||closed)throw Error("Invalid quoted statement field.");quoted=true;continue}
  if(ch===","){push();continue}
  if(ch==="\n"||ch==="\r"){if(ch==="\r"&&input[i+1]==="\n")i++;finish();continue}
  if(closed&&!/\s/.test(ch))throw Error("Invalid CSV field separator.");
  field+=ch;
 }
 if(quoted)throw Error("Unclosed quoted field in statement.");
 if(field||row.length)finish();
 return rows;
}
const norm=s=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
const dateAliases=["date","datetime","date/time","transaction date","transaction datetime"];
const amountAliases=["amount","amount (total)","total amount","transaction amount"];
const idAliases=["id","transaction id","transaction identifier","reference id","transaction reference"];
const statusAliases=["status","transaction status"];
const valueIndex=(row,options)=>{const matches=row.map((v,i)=>options.includes(norm(v))?i:-1).filter(i=>i>=0);return matches.length===1?matches[0]:-1};
export function receiptDay(input){
 const s=String(input||"").trim();let m=/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(s);
 if(!m){const u=/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|\s)/.exec(s);if(u)m=[u[0],u[3],u[1].padStart(2,"0"),u[2].padStart(2,"0")]}
 if(!m)return null;const [y,mo,d]=m.slice(1).map(Number);if(y<1900||y>2100||mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate())return null;
 return m[1]+"-"+m[2]+"-"+m[3];
}
export function receiptCents(input){
 let s=String(input||"").trim().replace(/\s/g,""),negative=false;
 if(/^\(.*\)$/.test(s)){negative=true;s=s.slice(1,-1)}
 if(s.startsWith("-")){if(negative)return null;negative=true;s=s.slice(1)}else if(s.startsWith("+"))s=s.slice(1);
 if(s.startsWith("$"))s=s.slice(1);
 if(s.startsWith("-")){if(negative)return null;negative=true;s=s.slice(1)}
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,frac=""]=s.replaceAll(",","").split(".");
 const amount=Number(whole)*100+Number(frac.padEnd(2,"0"));
 return Number.isSafeInteger(amount)?(negative?-amount:amount):null;
}
export function inspectReceiptStatement(text,provider){
 if(!["VENMO","CASH_APP"].includes(provider))throw Error("Choose a statement source.");
 const rows=parseReceiptCsv(text);
 let header=-1,indices;
 for(let i=0;i<Math.min(rows.length,25);i++){
  const row=rows[i],columns={date:valueIndex(row,dateAliases),amount:valueIndex(row,amountAliases),id:valueIndex(row,idAliases),status:valueIndex(row,statusAliases)};
  if(columns.date>=0&&columns.amount>=0&&columns.id>=0){header=i;indices=columns;break}
 }
 if(header<0)throw Error("Could not identify a unique date, amount and transaction ID column. Download another official CSV statement; no records were saved.");
 const result=[];
 for(let i=header+1;i<rows.length;i++){
  const row=rows[i];
  const day=receiptDay(row[indices.date]),cents=receiptCents(row[indices.amount]),reference=String(row[indices.id]||"").trim(),status=indices.status>=0?String(row[indices.status]||"").trim():"";
  if(!day&&cents===null&&!reference)continue;
  if(result.length>=1000)throw Error("Choose a shorter statement (up to 1,000 transactions).");
  const safeRef=reference&&reference.length<=180?reference:"";
  result.push({line:i+1,date:day,amountCents:cents,reference:safeRef,status:status.slice(0,60),valid:!!day&&cents!==null&&!!safeRef,duplicate:false});
 }
 const counts=new Map();
 for(const r of result){if(r.reference)counts.set(norm(r.reference),(counts.get(norm(r.reference))||0)+1)}
 for(const r of result)r.duplicate=!!r.reference&&counts.get(norm(r.reference))>1;
 return result;
}
export function compareReceipt(rows,{date,amount,reference}){
 const day=receiptDay(date),cents=receiptCents(amount),ref=norm(reference);
 if(!day||cents===null||!ref)return {state:"INCOMPLETE",matches:0};
 const refs=(rows||[]).filter(row=>norm(row.reference)===ref);
 if(refs.length!==1||refs[0].duplicate)return {state:refs.length?"AMBIGUOUS":"NOT_FOUND",matches:refs.length};
 const row=refs[0];if(!row.valid||row.date!==day||row.amountCents!==cents)return {state:"DIFFERENT",matches:1};
 if(row.status&&!["complete","completed","settled","success","succeeded","paid"].includes(norm(row.status)))return {state:"STATUS_REVIEW",matches:1};
 return {state:"CANDIDATE",matches:1};
}
