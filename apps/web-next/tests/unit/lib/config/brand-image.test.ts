import { describe, expect, it } from "vitest";
import { resolveBrandImage } from "@/lib/config/brand-image";

describe("brand-image", () => {
  it("should use the configured image", () => {
    expect(resolveBrandImage("/brand/gspotdjs.jpg")).toBe(
      "/brand/gspotdjs.jpg",
    );
  });

  it("should trim the configured image", () => {
    expect(resolveBrandImage("  /brand/gspotdjs.jpg ")).toBe(
      "/brand/gspotdjs.jpg",
    );
  });

  it.each([undefined, "", "   "])(
    "should have no image when the setting is %j",
    (configured) => {
      expect(resolveBrandImage(configured)).toBeUndefined();
    },
  );
});
