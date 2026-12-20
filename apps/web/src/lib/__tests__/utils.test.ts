import { describe, expect, it } from "vitest";
import { cn, formatCoords, getSeverityColor, getSeverityFromScore } from "@/lib/utils";

describe("getSeverityFromScore", () => {
  it("maps score bands to the 5-step severity scale", () => {
    expect(getSeverityFromScore(0)).toBe(1);
    expect(getSeverityFromScore(19)).toBe(1);
    expect(getSeverityFromScore(20)).toBe(2);
    expect(getSeverityFromScore(39)).toBe(2);
    expect(getSeverityFromScore(40)).toBe(3);
    expect(getSeverityFromScore(59)).toBe(3);
    expect(getSeverityFromScore(60)).toBe(4);
    expect(getSeverityFromScore(79)).toBe(4);
    expect(getSeverityFromScore(80)).toBe(5);
    expect(getSeverityFromScore(100)).toBe(5);
  });

  it("returns a CSS variable reference for each level", () => {
    expect(getSeverityColor(3)).toBe("var(--severity-3)");
  });
});

describe("formatCoords", () => {
  it("formats northern/eastern coordinates", () => {
    expect(formatCoords(36.7538, 3.0588)).toBe("36.7538°N, 3.0588°E");
  });

  it("formats southern/western coordinates with absolute values", () => {
    expect(formatCoords(-33.9249, -18.4241)).toBe("33.9249°S, 18.4241°W");
  });
});

describe("cn", () => {
  it("merges conflicting tailwind classes with the last one winning", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });
});
