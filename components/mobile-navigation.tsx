import type { ElementType } from "react";
import type { NavigationLink as NavigationItem } from "../lib/app-navigation";
import { NavigationLink } from "./navigation-link";
export function MobileNavigation({
  primary,
  moreLink,
  desktop = false,
  LinkComponent = "a",
}: {
  primary: NavigationItem[];
  moreLink?: NavigationItem;
  desktop?: boolean;
  more?: NavigationItem[];
  LinkComponent?: ElementType;
}) {
  return (
    <nav
      className={desktop ? "app-extra-nav" : "app-mobile-nav mobile"}
      aria-label={desktop ? "Additional trip navigation" : "Mobile navigation"}
    >
      {[...primary, ...(moreLink?.href ? [moreLink] : [])].map((item) => (
        <NavigationLink
          key={item.key}
          item={item}
          LinkComponent={LinkComponent}
          compact
        />
      ))}
    </nav>
  );
}
