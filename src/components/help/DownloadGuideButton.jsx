import React,{useState} from "react";
import {Download} from "lucide-react";
import {buildQuickStartPdf,quickStartFilename} from "./quickStartPdf.mjs";

export default function DownloadGuideButton({audience="All",permissions={},compact=false}){
 const [notice,setNotice]=useState(""),[failed,setFailed]=useState(false);
 function download(){
  try{
   const bytes=buildQuickStartPdf(audience,permissions);
   const blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob);
   const anchor=document.createElement("a");anchor.href=url;anchor.download=quickStartFilename(audience);
   document.body.appendChild(anchor);anchor.click();anchor.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),30000);
   setFailed(false);setNotice("PDF requested. If it opens in a preview, use Share or Save to Files.");
  }catch{setFailed(true);setNotice("Could not prepare the PDF. Please try again or use the Help guides.");}
 }
 return <div className="sw-help-guide-download"><button type="button" aria-label="Download beginner guide (PDF)" onClick={download}><Download size={16} aria-hidden="true"/><span>{failed?"Retry PDF":compact?"Guide PDF":"Download beginner guide (PDF)"}</span></button><span className="sr-only" role="status">{notice}</span></div>;
}
