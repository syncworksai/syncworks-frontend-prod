// Independent, bounded, read-only mobile snapshot requests. No retries on
// authentication, permission, malformed response or business-lock failures.
export function isTransientHomeReadError(error){
 const status=Number(error?.response?.status||0);
 return error?.name==="HomeReadTimeout"||error?.code==="ECONNABORTED"||error?.code==="ERR_NETWORK"||[408,425,429,500,502,503,504].includes(status);
}
export async function boundedHomeRead(request,{signal,attemptMs=12000,retry=true}={}){
 const maxAttempts=retry?2:1;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  if(signal?.aborted)throw new Error("Read cancelled");
  const controller=new AbortController();
  let timeout;
  let onAbort;
  try{
   const stop=new Promise((_,reject)=>{
    onAbort=()=>{controller.abort();reject(new Error("Read cancelled"));};
    signal?.addEventListener("abort",onAbort,{once:true});
    timeout=setTimeout(()=>{const error=new Error("Read took too long.");error.name="HomeReadTimeout";reject(error);controller.abort();},attemptMs);
   });
   const result=await Promise.race([Promise.resolve().then(()=>request({signal:controller.signal,timeout:Math.max(1,attemptMs-300)})),stop]);
   return result;
  }catch(error){
   if(signal?.aborted||attempt+1===maxAttempts||!isTransientHomeReadError(error))throw error;
  }finally{clearTimeout(timeout);signal?.removeEventListener("abort",onAbort);}
 }
}
export function validHomeList(value){
 if(Array.isArray(value))return value;
 if(Array.isArray(value?.results))return value.results;
 throw new Error("Unexpected list response.");
}
