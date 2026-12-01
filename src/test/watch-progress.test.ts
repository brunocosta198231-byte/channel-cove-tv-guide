import { beforeEach, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { saveWatch, setWatchAccount, useWatchProgress, watchKey, registerNativeWatch, receiveNativeProgress } from "@/lib/watch-progress";
import type { Channel } from "@/lib/iptv";
const movie: Channel = { id: "1", name: "Filme", group: "Cinema", kind: "movie", url: "private-token", tvgId: "", logo: "" };
beforeEach(() => { localStorage.clear(); setWatchAccount("a"); });
it("keeps progress per account and restores it on the same device without tokens", () => {
  const hook = renderHook(useWatchProgress);
  act(() => saveWatch(movie, 300, 7200));
  expect(hook.result.current[0]?.position).toBe(300);
  expect(localStorage.getItem("nexa-watch:a")).not.toContain("private-token");
  act(() => setWatchAccount("b"));
  expect(hook.result.current).toHaveLength(0);
  act(() => setWatchAccount("a"));
  expect(hook.result.current[0]?.position).toBe(300);
});
it("keeps episode positions separate and orders most recent first", () => {
  const hook = renderHook(useWatchProgress);
  act(() => { saveWatch({ ...movie, kind: "series", id: "ep1" }, 180, 2000, "s1"); saveWatch({ ...movie, kind: "series", id: "ep2" }, 420, 2000, "s1"); });
  expect(hook.result.current.map((e) => [e.id, e.position, e.seriesId])).toEqual([["ep2", 420, "s1"], ["ep1", 180, "s1"]]);
});
it("uses a stable movie identity even when playlist indices change", () => {
  expect(watchKey({ ...movie, id: "99", url: "new-token" })).toBe(watchKey(movie));
});
it("removes completed content and keeps unfinished content", () => {
  const hook = renderHook(useWatchProgress);
  act(() => saveWatch(movie, 500, 600));
  expect(hook.result.current).toHaveLength(1);
  act(() => saveWatch(movie, 600, 600));
  expect(hook.result.current).toHaveLength(0);
});
it("records native playback in seconds for the originating account only", () => {
  const hook = renderHook(useWatchProgress);
  registerNativeWatch(movie, "");
  act(() => receiveNativeProgress(new CustomEvent("nexa-progress", { detail: { key: watchKey(movie), position: 345, duration: 7200 } })));
  expect(hook.result.current[0]?.position).toBe(345);
  act(() => { setWatchAccount("b"); receiveNativeProgress(new CustomEvent("nexa-progress", { detail: { key: watchKey(movie), position: 600, duration: 7200 } })); });
  expect(hook.result.current).toHaveLength(0);
});