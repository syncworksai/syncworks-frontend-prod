import {searchHelp,guideLinkAllowed} from "./helpGuides.mjs";

const AUDIENCES=new Set(["All","Personal","Business","Property"]);
export function printableHelpGuides(audience="All",permissions={}){
 const scope=AUDIENCES.has(audience)?audience:"All";
 return searchHelp("",scope).filter(guide=>guideLinkAllowed(guide,permissions));
}
function plain(value){
 return String(value??"").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[—–]/g,"-").replace(/→/g," > ").replace(/·/g," / ").replace(/[^\x20-\x7e\n]/g," ").replace(/[ \t]+/g," ").trim();
}
function pdfString(value){return plain(value).replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");}
function wrap(value,columns=82){
 const words=plain(value).split(/\s+/).filter(Boolean),lines=[];let line="";
 for(const word of words){
  if(word.length>columns){if(line){lines.push(line);line=""}for(let i=0;i<word.length;i+=columns)lines.push(word.slice(i,i+columns));continue;}
  if(line&&line.length+word.length+1>columns){lines.push(line);line=word;}else line+=(line?" ":"")+word;
 }if(line)lines.push(line);return lines.length?lines:[""];
}
function sectionRows(guide){
 const rows=[{kind:"heading",text:guide.title},...wrap(guide.summary).map(text=>({kind:"body",text}))];
 for(const [index,step] of guide.steps.entries())for(const text of wrap((index+1)+". "+step))rows.push({kind:"body",text});
 for(const text of wrap("Open: "+guide.action+" | https://syncworksapp.com"+guide.route))rows.push({kind:"route",text});
 rows.push({kind:"gap",text:""});return rows;
}
const rowHeight=kind=>kind==="heading"?20:kind==="gap"?8:14;
export function buildQuickStartPdf(audience="All",permissions={}){
 const scope=AUDIENCES.has(audience)?audience:"All",guides=printableHelpGuides(scope,permissions);
 const pages=[];let current=[],used=0;const contentHeight=650;
 for(const guide of guides){
  const section=sectionRows(guide),height=section.reduce((sum,row)=>sum+rowHeight(row.kind),0);
  if(current.length&&used+height>contentHeight){pages.push(current);current=[];used=0;}
  for(const row of section){const h=rowHeight(row.kind);if(current.length&&used+h>contentHeight){pages.push(current);current=[];used=0;}current.push(row);used+=h;}
 }
 if(current.length||!pages.length)pages.push(current);
 const objects=[];
 const put=value=>{objects.push(value);return objects.length;};
 const catalog=put(""),tree=put(""),regular=put("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),bold=put("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
 const pageIds=[];
 const line=(x,y,size,font,color,value)=>`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${y} Tm (${pdfString(value)}) Tj ET\n`;
 for(let index=0;index<pages.length;index++){
  const rows=pages[index];let body=line(42,749,22,"F2","0.12 0.12 0.12","SyncWorks | Quick Start");
  body+=line(42,726,11,"F1","0.31 0.28 0.23",scope==="All"?"Beginner guide for available workspaces":scope+" beginner guide");
  body+="0.66 0.54 0.35 RG 42 712 m 570 712 l S\n";
  let y=691;
  for(const row of rows){if(row.kind==="heading")body+=line(42,y,13,"F2","0.16 0.16 0.16",row.text);else if(row.kind==="body")body+=line(42,y,10,"F1","0.15 0.15 0.15",row.text);else if(row.kind==="route")body+=line(42,y,9,"F1","0.26 0.23 0.17",row.text);y-=rowHeight(row.kind);}
  body+="0.66 0.54 0.35 RG 42 42 m 570 42 l S\n";
  body+=line(42,27,9,"F1","0.30 0.30 0.30","Use your own login. Features depend on your workspace and verified access.");
  body+=line(522,27,9,"F1","0.30 0.30 0.30",`${index+1}/${pages.length}`);
  const stream=put(`<< /Length ${body.length} >>\nstream\n${body}endstream`);
  const page=put(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${stream} 0 R >>`);
  pageIds.push(page);
 }
 objects[catalog-1]=`<< /Type /Catalog /Pages ${tree} 0 R >>`;
 objects[tree-1]=`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id=>id+" 0 R").join(" ")}] >>`;
 let pdf="%PDF-1.4\n",offsets=[0];
 for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}
 const xref=pdf.length;pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(const pos of offsets.slice(1))pdf+=String(pos).padStart(10,"0")+" 00000 n \n";
 pdf+=`trailer\n<< /Size ${objects.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return new TextEncoder().encode(pdf);
}
export function quickStartFilename(audience="All"){
 const scope=AUDIENCES.has(audience)?audience:"All";
 return "SyncWorks-Quick-Start-"+scope.toLowerCase()+".pdf";
}
