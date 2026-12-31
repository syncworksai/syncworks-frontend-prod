/** Presentation grouping only: keep saved standard-location overrides and original selection objects. */
export function buildWorkoutLocationGroups(savedGyms, quickLocations) {
  const savedIds = new Set(savedGyms.map(location => String(location?.id || "")));
  const quickIds = new Set(quickLocations.map(location => String(location?.id || "")));
  const allLocations = [
    ...savedGyms,
    ...quickLocations.filter(location => !savedIds.has(String(location.id))),
  ];
  return {
    allLocations,
    quickLocations: quickLocations.map(location =>
      allLocations.find(entry => String(entry?.id || "") === String(location.id))
    ).filter(Boolean),
    customLocations: savedGyms.filter(location => !quickIds.has(String(location?.id || ""))),
  };
}

/** At most two saved gym pills per page, never hide a standard option. */
export function savedWorkoutLocationPage(gyms, requestedPage) {
  const pageSize = 2;
  const pageCount = Math.max(1, Math.ceil(gyms.length / pageSize));
  const page = Math.min(pageCount - 1, Math.max(0, Math.floor(Number(requestedPage) || 0)));
  return { page, pageCount, items: gyms.slice(page * pageSize, (page + 1) * pageSize) };
}
