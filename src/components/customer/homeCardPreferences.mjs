// Personal mobile Home preferences: local, account-keyed, and only known routes.
export const HOME_CARD_CHOICES=Object.freeze([
 {id:"fitness",label:"SYNCFIT",route:"/customer/health",detail:"Workouts & health"},
 {id:"finance",label:"Finance",route:"/customer/finance",detail:"Money & budgets"},
 {id:"sports",label:"SYNCSPORTS",route:"/connect/sports",detail:"Games & teams"},
 {id:"projects",label:"Projects",route:"/customer/projects?scope=personal",detail:"Personal projects"},
 {id:"weather",label:"Weather",route:"/customer/weather",detail:"Forecast & conditions"},
 {id:"contacts",label:"Rolodex",route:"/customer/rolodex",detail:"Saved contacts"},
 {id:"inbox",label:"Inbox",route:"/customer/inbox",detail:"Messages & email"}
]);
export function validateHomeCards(value){return Array.isArray(value)&&value.length===2&&new Set(value).size===2&&value.every(id=>HOME_CARD_CHOICES.some(row=>row.id===id))?[...value]:["fitness","finance"];}
export function homeCardsKey(owner){return owner? "sw_home_cards_v1:"+String(owner):null;}
export function readHomeCards(owner,storage){try{const key=homeCardsKey(owner);return validateHomeCards(key?JSON.parse(storage.getItem(key)||"null"):null)}catch{return validateHomeCards(null)}}
export function writeHomeCards(owner,storage,value){const key=homeCardsKey(owner);if(!key||!Array.isArray(value)||value.length!==2||new Set(value).size!==2||!value.every(id=>HOME_CARD_CHOICES.some(row=>row.id===id)))return false;try{storage.setItem(key,JSON.stringify(value));return true}catch{return false}}
