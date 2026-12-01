import { describe, expect, it } from "vitest";
import { detectDevice, shouldBlock } from "@/lib/presence";

describe("connection limit", () => {
  it("allows up to 3 connections", () => { expect(shouldBlock(2, false)).toBe(false); });
  it("blocks a 4th connection", () => { expect(shouldBlock(3, false)).toBe(true); });
  it("never blocks the admin", () => { expect(shouldBlock(10, true)).toBe(false); });
});
describe("device type", () => {
  it("detects Fire TV", () => { expect(detectDevice("Mozilla/5.0 (Linux; Android 9; AFTMM)")).toBe("tv"); });
  it("detects phone", () => { expect(detectDevice("Mozilla/5.0 (Linux; Android 13; SM-A52) Mobile Safari")).toBe("phone"); });
  it("detects desktop", () => { expect(detectDevice("Mozilla/5.0 (Windows NT 10.0) Chrome/120")).toBe("web"); });
});
