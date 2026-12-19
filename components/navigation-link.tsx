import type { ElementType } from "react";
import type { NavigationLink as NavigationItem } from "../lib/app-navigation";
export function NavigationLink({
  item,
  LinkComponent = "a",
  compact = false,
}: {
  item: NavigationItem;
  LinkComponent?: ElementType;
  compact?: boolean;
}) {
  void compact;
  return item.href ? (
    <LinkComponent
      className={"app-nav-link" + (item.active ? " active" : "")}
      href={item.href}
      aria-current={item.active ? "page" : undefined}
    >
      {item.label}
    </LinkComponent>
  ) : (
    <span className="app-nav-link" aria-disabled="true">
      {item.label}
    </span>
  );
}
