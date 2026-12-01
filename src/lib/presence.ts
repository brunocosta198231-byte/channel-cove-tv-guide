// Device presence: every open app sends a heartbeat; admins see who is online and what they watch.
export const MAX_CONNECTIONS = 3;
export const ONLINE_WINDOW_MS = 75_000;
export type Activity = "app" | "live" | "movie" | "series";
export type Device = "tv" | "phone" | "web";

/** A new device is refused when the account already has MAX_CONNECTIONS other active ones; admins are never limited. */
export function shouldBlock(otherActive: number, isAdmin: boolean) {
  return !isAdmin && otherActive >= MAX_CONNECTIONS;
}

export function detectDevice(ua: string): Device {
  if (/AFT|Android TV|GoogleTV|SMART-TV|SmartTV|BRAVIA|Tizen|WebOS|\bTV\b/i.test(ua)) return "tv";
  if (/Android|iPhone|iPad|Mobile/i.test(ua)) return /Android/i.test(ua) && !/Mobile/i.test(ua) ? "tv" : "phone";
  return "web";
}

let current: { activity: Activity; title: string | null } = { activity: "app", title: null };
const listeners = new Set<() => void>();
export function setActivity(activity: Activity, title: string | null = null) {
  current = { activity, title };
  listeners.forEach((l) => l());
}
export const getActivity = () => current;
export function onActivity(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
