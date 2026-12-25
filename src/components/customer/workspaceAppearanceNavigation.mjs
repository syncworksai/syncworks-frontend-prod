// Appearance is a local settings dialog, never a workspace transition.
export const WORKSPACE_APPEARANCE_REQUEST = "sw:appearance-open";

export function requestWorkspaceAppearance(target = window) {
  target.dispatchEvent(new Event(WORKSPACE_APPEARANCE_REQUEST));
}
