import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Player } from "@/components/iptv/Player";
import type { Channel } from "@/lib/iptv";
import { saveWatch, setWatchAccount } from "@/lib/watch-progress";

const movie: Channel = { id: "m1", name: "Filme", group: "VOD", kind: "movie", url: "sealed-one", logo: "", tvgId: "" };

beforeEach(() => {
  localStorage.clear();
  setWatchAccount("test-account");
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("");
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const videoOf = (container: HTMLElement) => {
  const v = container.querySelector("video");
  if (!v) throw new Error("video element missing");
  return v;
};

describe("VOD seek in the full-screen player", () => {
  it.each(["movie", "series"] as const)("seeks 15 seconds with left/right for %s, even with controls hidden", (kind) => {
    const view = render(<Player channel={{ ...movie, kind }} onClose={() => {}} />);
    const v = videoOf(view.container);
    v.currentTime = 200;
    act(() => vi.advanceTimersByTime(4000));
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(v.currentTime).toBe(185);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(v.currentTime).toBe(200);
  });

  it.each(["movie", "series"] as const)("offers resume at the saved second for %s", (kind) => {
    const channel: Channel = { ...movie, kind };
    saveWatch(channel, 245, 3600, kind === "series" ? "s1" : "");
    const view = render(<Player channel={channel} onClose={() => {}} />);
    expect(view.container.querySelector("video")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: /^Continuar$/ }));
    const v = videoOf(view.container);
    Object.defineProperty(v, "duration", { configurable: true, value: 3600 });
    fireEvent.loadedMetadata(v);
    expect(v.currentTime).toBe(245);
  });

  it("restarts from zero when requested", () => {
    saveWatch(movie, 245, 3600);
    const view = render(<Player channel={movie} onClose={() => {}} />);
    fireEvent.click(view.getByRole("button", { name: "Voltar ao início" }));
    expect(videoOf(view.container).currentTime).toBe(0);
  });

  it("saves playback and restores it after reopening", () => {
    const first = render(<Player channel={movie} onClose={() => {}} />);
    const v = videoOf(first.container);
    Object.defineProperty(v, "duration", { configurable: true, value: 3600 });
    v.currentTime = 325;
    fireEvent.timeUpdate(v);
    first.unmount();
    const next = render(<Player channel={movie} onClose={() => {}} />);
    fireEvent.click(next.getByRole("button", { name: /^Continuar$/ }));
    const resumed = videoOf(next.container);
    fireEvent.loadedMetadata(resumed);
    expect(resumed.currentTime).toBe(325);
  });
  it("jumps exactly 2 minutes per tap", () => {
    const view = render(<Player channel={movie} onClose={() => {}} />);
    const v = videoOf(view.container);
    v.currentTime = 200;
    fireEvent.click(view.getByRole("button", { name: "Avançar 2 minutos" }));
    expect(v.currentTime).toBe(320);
    fireEvent.click(view.getByRole("button", { name: "Recuar 2 minutos" }));
    expect(v.currentTime).toBe(200);
  });

  it("scrolls continuously while the button is held and the click that follows adds nothing", () => {
    const view = render(<Player channel={movie} onClose={() => {}} />);
    const v = videoOf(view.container);
    v.currentTime = 0;
    const fwd = view.getByRole("button", { name: "Avançar 2 minutos" });
    fireEvent.pointerDown(fwd);
    vi.advanceTimersByTime(1000);
    fireEvent.pointerUp(fwd);
    const afterHold = v.currentTime;
    expect(afterHold).toBeGreaterThanOrEqual(8);
    fireEvent.click(fwd);
    expect(v.currentTime).toBe(afterHold);
  });

  it("never rewinds below the start of the movie", () => {
    const view = render(<Player channel={movie} onClose={() => {}} />);
    const v = videoOf(view.container);
    v.currentTime = 60;
    fireEvent.click(view.getByRole("button", { name: "Recuar 2 minutos" }));
    expect(v.currentTime).toBe(0);
  });
});
