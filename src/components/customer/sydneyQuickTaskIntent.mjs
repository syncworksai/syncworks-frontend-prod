// Exact, narrow UI affordance matches the server allowlist; never forwards arbitrary text.
const prompts=new Set(["what's today's tasks","what are today's tasks","what are my tasks today","what's on my task list today","what tasks do i have today","show today's tasks","show my tasks today","today's tasks","tasks today","what do i need to do today","what do i have to do today"]);
const briefPrompts=new Set(["daily brief","daily briefing","my daily brief","give me my daily brief","give me my daily briefing","what is my daily brief","what's my daily brief","show my daily brief","sydney, give me my daily brief","sydney give me my daily brief","sydney, daily brief"]);
const normalize=value=>typeof value==="string"&&value.length<=180?value.trim().toLowerCase().replace(/’/g,"'").replace(/[?!.]+$/,"").trim().split(/\s+/).join(" "):"";
export function quickTaskIntent(value){return prompts.has(normalize(value));}
export function quickBriefIntent(value){return briefPrompts.has(normalize(value));}
