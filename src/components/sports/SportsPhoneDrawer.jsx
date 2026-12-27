import React from "react";
import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import "./SportsPhoneDrawer.css";
// The caller still owns scope, state, drafts and every mutation. Desktop layout is unchanged.
export default function SportsPhoneDrawer({label,onClose,desktopProps,innerClass,kind="detail",children,as:Tag="div"}){
 return <ResponsiveWorkspaceDrawer label={label} onDismiss={onClose} variant="side" desktopProps={desktopProps} drawerProps={{"data-sports-flow":kind}}>
  {phone=><Tag data-flow-content={phone?true:undefined} className={innerClass} role={phone?undefined:"dialog"} aria-modal={phone?undefined:"true"} aria-label={label}>{children}</Tag>}
 </ResponsiveWorkspaceDrawer>;
}
