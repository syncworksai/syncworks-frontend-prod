// Exact, narrow UI affordance matches the server allowlist; never forwards arbitrary text.
const prompts=new Set(["what's today's tasks","what are today's tasks","what are my tasks today","what's on my task list today","what tasks do i have today","show today's tasks","show my tasks today","today's tasks","tasks today","what do i need to do today","what do i have to do today"]);
export function quickTaskIntent(value){return typeof value==="string"&&value.length<=180&&prompts.has(value.trim().toLowerCase().replace(/’/g,"'").replace(/[?!.]+$/,"").split(/\s+/).join(" "));}
