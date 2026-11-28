import { describe, expect, it } from "vitest";
import { productionDeleteBlocker } from "@/lib/productions/delete-blocker";

describe("productionDeleteBlocker", () => {
  it("should let a production with no songs be deleted", () => {
    expect(productionDeleteBlocker(0)).toBeNull();
  });

  it("should name how many songs are still linked to it", () => {
    expect(productionDeleteBlocker(4)).toBe(
      "This production is still linked to 4 songs. Take it off those songs first.",
    );
  });
});
