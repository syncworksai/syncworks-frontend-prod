import React from "react";
import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import "./FinanceFormDrawer.css";

// One responsive dialog for financial record entry; only presentation changes.
// Desktop retains the original overlay and width; phone uses native top layer.
export default function FinanceFormDrawer({label,onDismiss,desktopOuter,desktopInner,error,kind="form",children}) {
 return <ResponsiveWorkspaceDrawer label={label} onDismiss={onDismiss} variant="side"
   desktopProps={{className:desktopOuter}} drawerProps={{"data-finance-flow":kind}}>
   {phone=><div data-flow-content={phone?true:undefined} className={desktopInner+" sw-finance-flow-content"}>
     {children}
     {error?<p role="alert" className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/[.06] p-3 text-xs text-amber-100">{error}</p>:null}
   </div>}
 </ResponsiveWorkspaceDrawer>;
}
