// A compact display of verified saved text; the original content is never edited.
export function describeSydneyReply(value){
 const text=typeof value==="string"?value:"";
 const lines=text.split(/\r?\n/);
 const taskLines=lines.filter(line=>/^\s*(?:[-*•]\s*)?(?:(?:task\s*(?:id\s*)?)#?\s*\d+\s*[:.·|–—-]|#\d+\s+|\[\s*#?\d+\s*\]\s+)/i.test(line)||/\s·\s*task\s+#\d+\s*$/i.test(line));
 if(taskLines.length>=3)return {text,collapsed:true,label:`Task list · ${taskLines.length} listed items`};
 if(text.length>320||lines.length>7)return {text,collapsed:true,label:"Long reply · See more"};
 return {text,collapsed:false,label:""};
}
