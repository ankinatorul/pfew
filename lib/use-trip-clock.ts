"use client";
import { useSyncExternalStore } from "react";
// Minute boundaries include modern trip-local midnight boundaries. Resume events
// repair suspended-tab timers without navigation or remounting an edited page.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
function tick() {
  for (const listener of listeners) listener();
  clearTimeout(timer);
  if (listeners.size) timer = setTimeout(tick, 60000 - (Date.now() % 60000));
}
function resume() {
  if (document.visibilityState !== "hidden") tick();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    queueMicrotask(tick);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearTimeout(timer);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    }
  };
}
export function useTripClock() {
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 60000) * 60000,
    () => null,
  );
}
