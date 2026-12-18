import type { ElementType } from "react";
import { Plus } from "lucide-react";

// Keep the first-trip Welcome unchanged; returning travelers enter Overview.
export function HomeView({
  firstName,
  LinkComponent = "a",
}: {
  firstName: string;
  LinkComponent?: ElementType;
}) {
  return (
    <div className="home-page home-hq">
      <section className="home-welcome" aria-labelledby="home-title">
        <p className="home-greeting">
          Hello, {firstName}! <span aria-hidden="true">👋</span>
        </p>
        <h1 id="home-title">
          Less oh no.
          <br />
          More let’s go.
        </h1>
        <p className="home-welcome-copy">
          Your personal travel HQ. Plan, prepare and keep everything in one
          happy place.
        </p>
        <LinkComponent className="home-create-button" href="/trips/new">
          Create a trip <Plus size={17} aria-hidden="true" />
        </LinkComponent>
      </section>
      <p className="home-first-trip">
        Your next adventure starts with a name and a few dates. Your saved plans
        will be right here.
      </p>
    </div>
  );
}
