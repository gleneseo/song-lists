import { describe, expect, it } from "vitest";
import { artistDeleteBlocker } from "@/lib/artists/delete-blocker";

describe("artistDeleteBlocker", () => {
  it("should let an artist with no songs be deleted", () => {
    expect(artistDeleteBlocker(0, 0)).toBeNull();
  });

  it("should name how many songs are still the artist's own", () => {
    expect(artistDeleteBlocker(1, 0)).toBe(
      "This artist still has 1 song. Delete them, or give them another artist, first.",
    );
  });

  it("should put the artist's own songs first when they're also featured", () => {
    expect(artistDeleteBlocker(3, 2)).toMatch(
      /^This artist still has 3 songs\./,
    );
  });

  it("should name how many songs the artist is featured on", () => {
    expect(artistDeleteBlocker(0, 2)).toBe(
      "This artist is still featured on 2 songs. Take them off those songs first.",
    );
  });
});
