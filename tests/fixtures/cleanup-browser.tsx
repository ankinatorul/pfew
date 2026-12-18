import { createRoot } from "react-dom/client";
import {
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";
import { AppShell } from "../../components/app-shell";
import { TripCollection } from "../../components/trip-collection";
import { CollaborationView } from "../../components/collaboration-view";
import Profile from "../../app/profile/page";
import Hub from "../../app/trips/[id]/page";
import Help from "../../app/help/page";
import { useLocation } from "./batch01-navigation";
import { overviewTrip } from "./trip-overview";

const trips = [
  { ...overviewTrip, shared: false, lifecycle: "upcoming" as const },
];
// Resolve actual async server composition before mounting client components.
// Auth, reads and writes are isolated by the bundler in the browser spec.
async function serverNode(value: unknown): Promise<unknown> {
  if (isValidElement<Record<string, unknown>>(value)) {
    if (
      typeof value.type === "function" &&
      (value.type.constructor.name === "AsyncFunction" ||
        value.type === CollaborationView)
    )
      return serverNode(
        await (value.type as (p: unknown) => Promise<ReactNode>)(value.props),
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
function Fixture() {
  const route = useLocation();
  const [content, setContent] = useState<ReactNode>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      const [path, query] = route.split("?");
      let node: ReactNode;
      if (path === "/profile") node = await Profile();
      else if (path === "/help") node = await Help();
      else if (path === "/trips")
        node = (
          <>
            <h1>My Trips</h1>
            <TripCollection trips={trips} />
          </>
        );
      else
        node = await Hub({
          params: Promise.resolve({ id: overviewTrip.id }),
          searchParams: Promise.resolve(
            Object.fromEntries(new URLSearchParams(query)),
          ),
        });
      const resolved = await serverNode(node);
      if (active) setContent(resolved as ReactNode);
    }
    void load().catch((e) => {
      if (active) setContent(<p role="alert">{String(e)}</p>);
    });
    return () => {
      active = false;
    };
  }, [route]);
  return (
    <AppShell
      trips={trips}
      userId="cleanup-fixture"
      profile={{
        name: "Fixture traveler",
        email: "traveler@example.test",
        avatarUrl: null,
        initials: "FT",
      }}
      unavailable={false}
      fallbackId={overviewTrip.id}
    >
      {content}
    </AppShell>
  );
}
createRoot(document.getElementById("fixture-root")!).render(<Fixture />);
