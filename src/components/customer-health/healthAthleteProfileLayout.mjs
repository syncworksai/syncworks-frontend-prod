/** Keep a local edit during cloud/snapshot refresh, never copy an old draft on opening. */
export function mergeAthleteDraft(previous, incoming, dirtyFields, opening) {
  if (opening) return { ...incoming };
  return Object.fromEntries(Object.entries(incoming).map(([key,value]) =>
    [key, dirtyFields.has(key) && Object.hasOwn(previous,key) ? previous[key] : value]));
}

/** The only fixed surface tracks the visible viewport (including the keyboard).
 * CSS falls back to dynamic viewport units when VisualViewport is unavailable.
 */
export function athleteViewportStyle(viewport) {
  const height = viewport?.height;
  if (!Number.isFinite(height) || height <= 0) return {};
  const top = Number.isFinite(viewport.offsetTop) ? Math.max(0,viewport.offsetTop) : 0;
  const left = Number.isFinite(viewport.offsetLeft) ? Math.max(0,viewport.offsetLeft) : 0;
  const width = Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : null;
  return {
    "--athlete-viewport-height": `${height}px`,
    "--athlete-viewport-top": `${top}px`,
    "--athlete-viewport-left": `${left}px`,
    ...(width ? {"--athlete-viewport-width": `${width}px`} : {}),
  };
}
