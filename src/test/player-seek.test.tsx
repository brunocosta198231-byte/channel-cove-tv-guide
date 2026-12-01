import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Player } from "@/components/iptv/Player";
import type { Channel } from "@/lib/iptv";

const movie: Channel = { id: "m1", name: "Filme", group: "VOD", kind: "movie", url: "sealed-one", logo: "", tvgId: "" };

beforeEach(() => {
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
