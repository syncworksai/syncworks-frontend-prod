// A calendar property is selectable only when present in the active portfolio list.
export function authorizedCalendarProperty(properties, id) {
  return id != null && String(id)!=="" && Array.isArray(properties) &&
    properties.some(property=>property?.id!=null && String(property.id)===String(id));
}
// Fail closed if a record identifies a different workspace or an unknown property.
// Explicitly scoped workspace-level records remain visible without a property.
export function scopedCalendarEvents(events, properties, workspaceId) {
  if (!workspaceId || !Array.isArray(events)) return [];
  return events.filter(event=>{
    const scope=event?.workspace_id ?? event?.workspace?.id ?? event?.portfolio_id;
    if (scope!=null && String(scope)!==String(workspaceId)) return false;
    const property=event?.property_id ?? event?.property?.id;
    return property!=null ? authorizedCalendarProperty(properties,property) : scope!=null;
  });
}
