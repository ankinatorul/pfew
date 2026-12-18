"use client";
import { useEffect, useRef, type ElementType } from "react";
import { MoreHorizontal } from "lucide-react";
import type { NavigationLink as NavigationItem } from "../lib/app-navigation";
import { NavigationLink } from "./navigation-link";

export function MobileNavigation({
  primary,
  desktop = false,
  more,
  LinkComponent = "a",
}: {
  desktop?: boolean;
  primary: NavigationItem[];
  more: NavigationItem[];
  LinkComponent?: ElementType;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (
        disclosure.current &&
        event.target instanceof Node &&
        !disclosure.current.contains(event.target)
      )
        disclosure.current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  return (
    <nav
      className={desktop ? "app-extra-nav" : "app-mobile-nav"}
      aria-label={desktop ? "Additional trip navigation" : "Mobile navigation"}
    >
      {primary.map((item) => (
        <NavigationLink
          key={item.key}
          item={item}
          LinkComponent={LinkComponent}
          compact
        />
      ))}
      {more.length > 0 && (
        <details
          className="app-more"
          ref={disclosure}
          onKeyDown={(event) => {
            if (event.key === "Escape" && disclosure.current) {
              disclosure.current.open = false;
              disclosure.current.querySelector("summary")?.focus();
            }
          }}
        >
          <summary
            className="app-nav-link"
            aria-label="More navigation"
            data-active={
              (more.some((item) => item.active) &&
                !primary.some((item) => item.active)) ||
              undefined
            }
          >
            <MoreHorizontal size={21} aria-hidden="true" />
            <span>More</span>
          </summary>
          <div
            className="app-more-panel"
            onClick={(event) => {
              if ((event.target as Element).closest("a") && disclosure.current)
                disclosure.current.open = false;
            }}
          >
            <p className="app-more-title">A little more for your trip</p>
            <nav aria-label="More trip sections" className="app-more-links">
              {more.map((item) => (
                <NavigationLink
                  key={item.key}
                  item={item}
                  LinkComponent={LinkComponent}
                />
              ))}
            </nav>
          </div>
        </details>
      )}
    </nav>
  );
}
