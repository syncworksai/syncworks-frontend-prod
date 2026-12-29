// The app dashboard is the desktop default. Room artwork is an explicit view,
// not a consequence of the saved theme. Phone routing remains independent.
export function isDesktopOfficeView(pathname,search=""){
 const path=String(pathname||"").replace(/\/+$/,"")||"/";
 return path==="/customer"&&["office","immersive"].includes(new URLSearchParams(search).get("view"));
}
