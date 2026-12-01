import { useSyncExternalStore } from "react";
import type { Channel } from "@/lib/iptv";

export const CONTINUE_GROUP = "Continuar a Ver";
export type WatchEntry = { key: string; id: string; kind: "movie" | "series"; name: string; group: string; seriesId: string; position: number; duration: number; updatedAt: number };
let account = "";
let entries: WatchEntry[] = [];
const empty: WatchEntry[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
const storageKey = () => `nexa-watch:${account}`;
export const watchKey = (c: Channel) => c.kind === "movie" ? `movie:${c.group}:${c.name}` : `series:${c.id}`;

export function setWatchAccount(id: string) {
  account = id;
  try {
    const data: unknown = id ? JSON.parse(localStorage.getItem(storageKey()) ?? "[]") : [];
    entries = Array.isArray(data) ? data.filter((e): e is WatchEntry => !!e && typeof e.key === "string" && typeof e.name === "string" && typeof e.seriesId === "string" && (e.kind === "movie" || e.kind === "series") && Number.isFinite(e.position) && e.position > 0 && Number.isFinite(e.duration) && Number.isFinite(e.updatedAt)) : [];
  } catch { entries = []; }
  notify();
}
export function saveWatch(c: Channel, position: number, duration: number, seriesId = "") {
  if (!account || c.kind === "live" || !Number.isFinite(position) || position < 0) return;
  const key = watchKey(c);
  entries = entries.filter((e) => e.key !== key);
  if (position > 0 && !(duration > 0 && position >= duration - 5)) {
    entries = [{ key, id: c.id, kind: c.kind, name: c.name, group: c.group, seriesId, position, duration: Number.isFinite(duration) ? duration : 0, updatedAt: Date.now() }, ...entries];
  }
  try { localStorage.setItem(storageKey(), JSON.stringify(entries)); } catch { /* Keep progress in memory when device storage is full. */ }
  notify();
}
export function useWatchProgress() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => entries, () => empty);
}
const nativeItems = new Map<string, { channel: Channel; seriesId: string; account: string }>();
export function registerNativeWatch(channel: Channel, seriesId: string) {
  nativeItems.set(watchKey(channel), { channel, seriesId, account });
}
export function receiveNativeProgress(event: Event) {
  const detail: unknown = (event as CustomEvent<unknown>).detail;
  if (!detail || typeof detail !== "object") return;
  const d = detail as Record<string, unknown>;
  if (typeof d["key"] !== "string" || typeof d["position"] !== "number" || typeof d["duration"] !== "number") return;
  const item = nativeItems.get(d["key"]);
  if (item && item.account === account) saveWatch(item.channel, d["position"], d["duration"], item.seriesId);
}