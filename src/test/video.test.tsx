import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Video } from "@/components/iptv/Video";
import type { Channel } from "@/lib/iptv";

const mock = vi.hoisted(() => ({ instances: [] as Array<{
  config: Record<string, unknown>;
  events: Map<string, (...args: unknown[]) => void>;
  loadSource: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
}> }));

vi.mock("hls.js", () => ({ default: class {
  static isSupported = () => true;
  static Events = { ERROR: "error", MANIFEST_PARSED: "manifest" };
  static ErrorTypes = { MEDIA_ERROR: "media" };
  events = new Map<string, (...args: unknown[]) => void>();
  loadSource = vi.fn();
  attachMedia = vi.fn();
  destroy = vi.fn();
  recoverMediaError = vi.fn();
  constructor(public config: Record<string, unknown>) { mock.instances.push(this); }
  on(event: string, handler: (...args: unknown[]) => void) { this.events.set(event, handler); }
} }));

const channel: Channel = { id: "rtp1", name: "RTP 1", group: "Portugal", kind: "live", url: "sealed-one", logo: "", tvgId: "rtp1" };

beforeEach(() => {
  mock.instances.length = 0;
  vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("");
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Live playback", () => {
  it("uses a short live buffer and requests playback when the manifest arrives", async () => {
    render(<Video channel={channel} controls={false} />);
    await waitFor(() => expect(mock.instances).toHaveLength(1));
    const hls = mock.instances[0];
    if (!hls) throw new Error("HLS not created");
    expect(hls.config).toMatchObject({ lowLatencyMode: true, liveSyncDurationCount: 1, maxBufferLength: 6, maxMaxBufferLength: 12, backBufferLength: 0, startFragPrefetch: true });
    await act(async () => hls.events.get("manifest")?.());
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it("stops the old stream and reuses the video surface on zapping", async () => {
    const view = render(<Video channel={channel} controls={false} />);
    const video = view.container.querySelector("video");
    await waitFor(() => expect(mock.instances).toHaveLength(1));
    const first = mock.instances[0];
    view.rerender(<Video channel={{ ...channel, id: "rtp2", url: "sealed-two" }} controls={false} />);
    await waitFor(() => expect(mock.instances).toHaveLength(2));
    expect(view.container.querySelector("video")).toBe(video);
    expect(first?.destroy).toHaveBeenCalledTimes(1);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
    expect(mock.instances[1]?.loadSource).toHaveBeenCalledWith("/api/stream?t=sealed-two");
    const calls = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    await act(async () => first?.events.get("manifest")?.());
    expect(vi.mocked(HTMLMediaElement.prototype.play).mock.calls).toHaveLength(calls);
  });

  it("leaves movie buffering on the native VOD path", () => {
    const view = render(<Video channel={{ ...channel, kind: "movie" }} />);
    expect(mock.instances).toHaveLength(0);
    expect(view.container.querySelector("video")?.getAttribute("src")).toBe("/api/stream?t=sealed-one");
    fireEvent.canPlay(view.container.querySelector("video") as HTMLVideoElement);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it("recovers autoplay after a user gesture rather than marking the stream offline", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    const ref = { current: null as HTMLVideoElement | null };
    const view = render(<Video channel={channel} videoRef={ref} controls={false} />);
    await waitFor(() => expect(mock.instances).toHaveLength(1));
    await act(async () => mock.instances[0]?.events.get("manifest")?.());
    fireEvent.click(await view.findByRole("button", { name: "Iniciar reprodução" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
    expect(view.queryByText(/não respondeu/)).toBeNull();
  });
});