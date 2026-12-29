// Opt-in, bounded local-only speech loop. Never uses remote recognition.
export function createLocalWorkoutListener({
 Speech, authorized, onCommand, parse, onStatus, schedule=setTimeout, cancel=clearTimeout,
 now=Date.now, maxMs=20*60*1000, maxRestarts=30,
}) {
 let active=false,recognition=null,retry=null,expiry=null,deadline=0,restarts=0;
 function detach(){const r=recognition;recognition=null;if(r){r.onresult=null;r.onend=null;r.onerror=null;try{r.abort();}catch{}}}
 function stop(reason="Local mic stopped."){active=false;detach();if(retry!==null)cancel(retry);if(expiry!==null)cancel(expiry);retry=expiry=null;onStatus(false,reason);}
 function valid(){return active&&authorized()&&now()<deadline;}
 function launch(){
   if(!valid()){stop("Local listening ended. Tap to start another session.");return false;}
   let r;
   try{r=new Speech();if(!("processLocally" in r))throw Error();r.processLocally=true;if(r.processLocally!==true)throw Error();}
   catch{stop("Verified on-device recognition is unavailable. Use visual controls; no remote fallback.");return false;}
   recognition=r;r.lang="en-US";r.continuous=true;r.interimResults=false;r.maxAlternatives=1;
   r.onresult=e=>{
     if(recognition!==r||!valid()){if(recognition===r)stop("Local mic stopped because access or screen changed.");return;}
     for(let i=e.resultIndex??0;i<(e.results?.length||0);i++){if(!e.results[i]?.isFinal)continue;const c=parse(e.results[i]?.[0]?.transcript);if(c){onCommand(c);break;}}
   };
   const rearm=()=>{if(recognition!==r)return;detach();if(!valid()||restarts>=maxRestarts){stop("Local mic reached its session limit. Tap to restart.");return;}restarts++;retry=schedule(()=>{retry=null;launch();},350);};
   r.onend=rearm;
   r.onerror=e=>{if(recognition!==r)return;if(e?.error==="no-speech"){rearm();return;}stop("Local microphone unavailable or interrupted. Tap to retry; buttons remain available.");};
   try{r.start();onStatus(true,"Local mic listening. Say Sophie and a workout command. Tap Stop mic anytime.");return true;}
   catch{stop("Local microphone unavailable. Use the visual controls.");return false;}
 }
 return {start(){if(active||!authorized())return false;active=true;deadline=now()+maxMs;restarts=0;expiry=schedule(()=>stop("Local microphone reached its 20-minute limit. Tap to restart."),maxMs);return launch();},stop,rebind(){if(!valid())return false;detach();if(retry!==null)cancel(retry);retry=schedule(()=>{retry=null;launch();},350);return true;},isActive:()=>active};
}
