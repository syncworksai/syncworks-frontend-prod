import {validatedReturn,explicitRouteOwner} from "../components/navigation/routeOwnership.mjs";
// Only same-app role destinations already available to the authenticated user.
export function propertyPortalReturn(origin,access){
 const target=validatedReturn(new URLSearchParams({return:typeof origin==="string"?origin:""}).toString(),access);
 const owner=target&&explicitRouteOwner(target.split("?")[0]);
 return ["CUSTOMER","PM","SBO"].includes(owner)?target:"/customer";
}
