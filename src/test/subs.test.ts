import { describe, expect, it } from "vitest";
import { isPortuguese } from "@/components/iptv/Player";
describe("isPortuguese", () => {
  it("recognises Portuguese tracks", () => {
    expect(isPortuguese({ language: "por" })).toBe(true);
    expect(isPortuguese({ language: "pt-BR" })).toBe(true);
    expect(isPortuguese({ label: "Português" })).toBe(true);
    expect(isPortuguese({ language: "eng", label: "English" })).toBe(false);
    expect(isPortuguese({ language: "spa", label: "Spanish" })).toBe(false);
  });
});
