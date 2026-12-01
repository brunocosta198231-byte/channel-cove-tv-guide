import { StrictMode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useBackClose } from "@/hooks/use-back-close";

function Overlay() { useBackClose(() => {}); return null; }
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
it("does not navigate backwards during StrictMode's effect replay", () => {
  vi.useFakeTimers();
  const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
  const push = vi.spyOn(window.history, "pushState").mockImplementation(() => {});
  const view = render(<StrictMode><Overlay /></StrictMode>);
  expect(back).not.toHaveBeenCalled();
  act(() => vi.runAllTimers());
  expect(push).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(back).toHaveBeenCalledTimes(1);
});