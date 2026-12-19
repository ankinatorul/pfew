// A single compatibility boundary keeps retired URLs out of the POC journey.
export function retiredTripRedirect(
  tripId: string,
  values: Record<string, string | undefined>,
) {
  const view = values.view || "hub";
  const targets: Record<string, string> = {
    budget: "bookings",
    documents: "bookings",
    ideas: "itinerary",
    research: "prep",
    check: "prep",
    destinations: "hub",
    people: "hub",
    stays: "bookings",
    transport: "itinerary",
    places: "map",
    favourites: "map",
    favorites: "map",
    "smart-prep": "prep",
    smartprep: "prep",
    offline: "hub",
    customize: "hub",
    import: "bookings",
    settings: "hub",
    add: "itinerary",
    reminders: "prep",
  };
  if (!(view in targets) && !(view === "prep" && values.group === "reminders"))
    return null;
  const q = new URLSearchParams({ view: targets[view] || "prep" });
  if (values.day) q.set("day", values.day);
  if (view === "ideas") q.set("explore", "1");
  if (view === "stays") q.set("category", "accommodation");
  if (["import", "stays"].includes(view) && values.edit)
    q.set("edit", values.edit);
  if (view === "people") q.set("panel", "share");
  if (
    view === "destinations" ||
    view === "settings" ||
    (view === "add" && values.kind === "destination")
  ) {
    q.set("view", "hub");
    q.set("panel", "edit");
    if (view === "destinations" || values.kind === "destination")
      q.set("destination", values.edit || "new");
  } else if (view === "add") {
    q.set("plan", values.edit || "new");
    if (values.kind) q.set("kind", values.kind);
  }
  if (view === "reminders" || values.group === "reminders") {
    q.set("group", "shared");
    if (values.edit) q.set("edit", values.edit);
  }
  return `/trips/${encodeURIComponent(tripId)}?${q}`;
}
export function tripSectionUrl(tripId: string, view: string, day?: string) {
  const query = { view, ...(day ? { day } : {}) };
  return (
    retiredTripRedirect(tripId, query) ||
    `/trips/${encodeURIComponent(tripId)}?${new URLSearchParams(query)}`
  );
}
export function currentTripHref(href: string) {
  if (!href.startsWith("/trips/")) return href;
  const url = new URL(href, "https://pfew.invalid");
  const id = /^\/trips\/([^/]+)$/.exec(url.pathname)?.[1];
  if (!id) return href;
  return (
    retiredTripRedirect(
      decodeURIComponent(id),
      Object.fromEntries(url.searchParams),
    ) || href
  );
}
export function shortTripDates(start: string, end: string) {
  const date = (s: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s)
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(s + "T12:00:00Z"))
      : "";
  return [date(start), date(end)].filter(Boolean).join(" – ");
}
