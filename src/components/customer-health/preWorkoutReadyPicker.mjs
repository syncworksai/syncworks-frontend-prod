/** Six areas per page keep the compact body-input grid visible above pinned actions. */
export function readinessBodyPage(areas, requestedPage) {
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(areas.length / pageSize));
  const page = Math.min(pageCount - 1, Math.max(0, Math.floor(Number(requestedPage) || 0)));
  return { page, pageCount, items: areas.slice(page * pageSize, (page + 1) * pageSize) };
}
