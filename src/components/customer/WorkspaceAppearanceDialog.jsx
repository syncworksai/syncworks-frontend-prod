import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { WorkspaceAppearancePanel, useWorkspaceAppearance } from "./CustomerWorkspace";
import { WORKSPACE_APPEARANCE_REQUEST } from "./workspaceAppearanceNavigation.mjs";
import { MobileNavSettings } from "../navigation/RoleAwareMobileNav";
import "./WorkspaceAppearanceDialog.css";
import "../shell/WorkspaceDrawer.css";
import {useMobileDrawerViewport} from "../shell/useMobileDrawerViewport";

// One authenticated-route dialog. Keep the current URL, mode, selected business
// and mounted workspace intact. The native modal supplies focus trapping, Escape
// dismissal and proper top-layer behavior on desktop and mobile.
export default function WorkspaceAppearanceDialog() {
  const dialogRef = useRef(null);
  useMobileDrawerViewport(dialogRef);
  const titleId = useId();
  const location = useLocation();
  const [settings, update] = useWorkspaceAppearance();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const open = () => { if (!dialog.open) dialog.showModal(); };
    window.addEventListener(WORKSPACE_APPEARANCE_REQUEST, open);
    return () => {
      window.removeEventListener(WORKSPACE_APPEARANCE_REQUEST, open);
      if (dialog.open) dialog.close();
    };
  }, [location.pathname, location.search, location.hash]);
  return createPortal(
    <dialog ref={dialogRef} className="sw-workspace-drawer sw-appearance-dialog" aria-labelledby={titleId}>
      <header>
        <h2 id={titleId}>Appearance settings</h2>
        <button type="button" autoFocus className="sw-workspace-close" aria-label="Close appearance settings" onClick={() => dialogRef.current?.close()}>✕</button>
      </header>
      <WorkspaceAppearancePanel settings={settings} update={update} />
      <div className="sw-appearance-mobile-navigation"><MobileNavSettings /></div>
    </dialog>,
    document.body
  );
}
