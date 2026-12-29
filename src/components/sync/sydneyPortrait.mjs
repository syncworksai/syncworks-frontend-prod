// Approved Sydney headshot. Only replace the exact known legacy defaults;
// never rewrite a custom server/photo URL or another specialist's portrait.
export const SYDNEY_PORTRAIT="/brands/sydney-desktop-portrait.webp";
const oldSydneyPhotos=new Set(["/jarvis-avatars/victoria.jpeg","/jarvis-avatars/Victoria.png","/jarvis-avatars/newvictoria.png"]);
export const resolveSydneyPortrait=(id,photo)=>id==="executive-female"&&oldSydneyPhotos.has(photo)?SYDNEY_PORTRAIT:photo;
