import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { DEMO_SITES } from "@/lib/mock/sites";

describe("demo site data", () => {
  it("has unique ids and codes", () => {
    expect(new Set(DEMO_SITES.map((site) => site.id)).size).toBe(DEMO_SITES.length);
    expect(new Set(DEMO_SITES.map((site) => site.code)).size).toBe(DEMO_SITES.length);
  });

  it("keeps severity, priority and map positions inside valid ranges", () => {
    for (const site of DEMO_SITES) {
      expect(site.severity).toBeGreaterThanOrEqual(1);
      expect(site.severity).toBeLessThanOrEqual(5);
      expect(site.priorityScore).toBeGreaterThanOrEqual(0);
      expect(site.priorityScore).toBeLessThanOrEqual(100);
      expect(site.mapX).toBeGreaterThanOrEqual(0);
      expect(site.mapX).toBeLessThanOrEqual(100);
      expect(site.mapY).toBeGreaterThanOrEqual(0);
      expect(site.mapY).toBeLessThanOrEqual(100);
    }
  });

  it("keeps every detection box inside the image bounds", () => {
    for (const site of DEMO_SITES) {
      for (const detection of site.detections) {
        expect(detection.x).toBeGreaterThanOrEqual(0);
        expect(detection.y).toBeGreaterThanOrEqual(0);
        expect(detection.x + detection.width).toBeLessThanOrEqual(100);
        expect(detection.y + detection.height).toBeLessThanOrEqual(100);
        expect(detection.confidence).toBeGreaterThan(0);
        expect(detection.confidence).toBeLessThanOrEqual(1);
      }
    }
  });

  it("starts every timeline with a reported event in chronological order", () => {
    for (const site of DEMO_SITES) {
      expect(site.timeline[0]?.status).toBe("reported");
      const dates = site.timeline.map((event) => new Date(event.dateIso).getTime());
      expect(dates).toEqual([...dates].sort((a, b) => a - b));
    }
  });

  it("has an English title for every demo site", () => {
    const titles = en.sites as Record<string, string>;
    for (const site of DEMO_SITES) {
      expect(titles[site.titleKey], `missing title for ${site.titleKey}`).toBeTruthy();
    }
  });
});
