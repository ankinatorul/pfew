// Isolated browser router transport only; production auth and RLS are unchanged.
import { useSyncExternalStore, type AnchorHTMLAttributes } from "react";
const event = "pfew:batch01-route";
function subscribe(fn: () => void) {
  window.addEventListener(event, fn);
  window.addEventListener("popstate", fn);
  return () => {
    window.removeEventListener(event, fn);
    window.removeEventListener("popstate", fn);
  };
}
export function useLocation() {
  return useSyncExternalStore(
    subscribe,
    () => location.pathname + location.search,
    () => "/",
  );
}
export function usePathname() {
  return useLocation().split("?")[0];
}
export function useSearchParams() {
  return new URLSearchParams(useLocation().split("?")[1] || "");
}
function change(url: string, replace = false) {
  history[replace ? "replaceState" : "pushState"]({}, "", url);
  window.dispatchEvent(new Event(event));
}
export const useRouter = () => ({
  push: (url: string) => change(url),
  replace: (url: string) => change(url, true),
  refresh: () => window.dispatchEvent(new Event(event)),
});
export default function Link({
  href = "/",
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...props}
      href={href}
      onClick={(e) => {
        props.onClick?.(e);
        if (!e.defaultPrevented) {
          e.preventDefault();
          change(href);
        }
      }}
    >
      {children}
    </a>
  );
}
export async function logout() {}
