export function tripSectionUrl(tripId: string, view: string, day?: string) {
  const query = new URLSearchParams({ view });
  if (day) query.set("day", day);
  return "/trips/" + encodeURIComponent(tripId) + "?" + query;
}
