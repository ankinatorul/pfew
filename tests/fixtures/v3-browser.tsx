import { createRoot } from "react-dom/client";
import {
  cloneElement,
  isValidElement,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { AppShell } from "../../components/app-shell";
import Hub from "../../app/trips/[id]/page";
import Profile from "../../app/profile/page";
import { TripCollection } from "../../components/trip-collection";
import { TripBasicsForm } from "../../components/trip-basics";
import { BookingCollectionClient } from "../../components/booking-collection-client";
import type { TripCard } from "../../lib/trip-collection";
import { lifecycle } from "../../lib/domain";
import {
  store,
  navigate,
  saveTripDraft,
  ids,
  collectionRequest,
} from "./v3-runtime";
import { useLocation } from "./batch01-navigation";
async function serverNode(value: unknown): Promise<unknown> {
  if (isValidElement<Record<string, unknown>>(value)) {
    if (
      typeof value.type === "function" &&
      value.type.constructor.name === "AsyncFunction"
    )
      return serverNode(
        await (
          value.type as (p: Record<string, unknown>) => Promise<ReactNode>
        )(value.props),
      );
    const props = Object.fromEntries(
      await Promise.all(
        Object.entries(value.props).map(async ([k, v]) => [
          k,
          await serverNode(v),
        ]),
      ),
    );
    return cloneElement(value as ReactElement, props);
  }
  if (Array.isArray(value)) return Promise.all(value.map(serverNode));
  return value;
}
const fetchOriginal = window.fetch.bind(window);
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) =>
  String(input).startsWith("/api/booking-collection")
    ? Response.json(
        await collectionRequest(
          typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
        ),
      )
    : fetchOriginal(input, init)) as typeof fetch;
function Fixture() {
  const route = useLocation(),
    [content, setContent] = useState<ReactNode>(null),[refresh,setRefresh]=useState(0);
  useEffect(()=>{const update=()=>setRefresh(v=>v+1);window.addEventListener("pfew:v3:refresh",update);return()=>window.removeEventListener("pfew:v3:refresh",update);},[]);
  const trips = useMemo(() => {
    if (!route||refresh<0) return [];
    return store()
      .trips.filter((t) => t.creation_state !== "draft")
      .map((t) => ({
        ...t,
        shared: false,
        role: "owner" as const,
        lifecycle: lifecycle(
          t.start_date,
          t.end_date,
          t.timezone,
          new Date(),
        ) as TripCard["lifecycle"],
      }));
  }, [route,refresh]);
  useEffect(() => {
    let active = true;
    async function load() {
      const [path, query] = route.split("?"),
        q = new URLSearchParams(query);
      let node: ReactNode;
      if (path === "/profile") node = await Profile();
      else if (path === "/trips")
        node = (
          <>
            <h1>My Trips</h1>
            <TripCollection trips={trips} />
          </>
        );
      else if (path === "/trips/new") {
        const draft = store().trips.find((t) => t.id === q.get("draft"));
        node = draft ? (
          <BookingCollectionClient
            ownerUserId="v3-owner"
            trip={draft}
            initialEntries={store().entries}
            initialAttachments={[]}
            ready
            paymentDueReady
          />
        ) : (
          <TripBasicsForm
            userId="v3-owner"
            id={ids.draft}
            ready
            save={(id, revision, input) => saveTripDraft(id, revision, input)}
            onSaved={(d) => navigate(`/trips/new?draft=${d.id}`)}
          />
        );
      } else
        node = await Hub({
          params: Promise.resolve({ id: path.split("/")[2] }),
          searchParams: Promise.resolve(Object.fromEntries(q)),
        });
      const resolved = await serverNode(node);
      if (active) setContent(resolved as ReactNode);
    }
    void load().catch((e) => {
      if (e.destination) navigate(e.destination);
      else if (active) setContent(<p role="alert">{String(e)}</p>);
    });
    return () => {
      active = false;
    };
  }, [route, refresh,trips]);
  return (
    <AppShell
      trips={trips}
      profile={{
        name: "Traveler",
        email: "traveler@example.test",
        avatarUrl: null,
        initials: "T",
      }}
      userId="v3-owner"
      unavailable={false}
      fallbackId={ids.upcoming}
    >
      {content}
    </AppShell>
  );
}
createRoot(document.getElementById("fixture-root")!).render(<Fixture />);
