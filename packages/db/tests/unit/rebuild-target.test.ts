import { describe, expect, it } from "vitest";
import {
  databaseHost,
  isConfirmedRebuildTarget,
} from "../../src/rebuild-target.js";

const POOLED =
  "postgres://user:pw@ep-cool-name-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require";
const DIRECT =
  "postgres://user:pw@ep-cool-name-123456.us-east-2.aws.neon.tech/neondb?sslmode=require";

describe("databaseHost", () => {
  it("should return the host of a direct connection string", () => {
    expect(databaseHost(DIRECT)).toBe(
      "ep-cool-name-123456.us-east-2.aws.neon.tech",
    );
  });

  it("should take Neon's pooler marker off a pooled host", () => {
    expect(databaseHost(POOLED)).toBe(
      "ep-cool-name-123456.us-east-2.aws.neon.tech",
    );
  });

  it.each(["not a url", "", "postgres:///neondb"])(
    "should return undefined for %j",
    (url) => {
      expect(databaseHost(url)).toBeUndefined();
    },
  );
});

describe("isConfirmedRebuildTarget", () => {
  it.each([
    [DIRECT, "ep-cool-name-123456.us-east-2.aws.neon.tech"],
    [POOLED, "ep-cool-name-123456.us-east-2.aws.neon.tech"],
    [DIRECT, "ep-cool-name-123456-pooler.us-east-2.aws.neon.tech"],
    [DIRECT, "  EP-Cool-Name-123456.us-east-2.aws.neon.tech  "],
  ])("should confirm %s for %j", (url, confirmHost) => {
    expect(isConfirmedRebuildTarget(url, confirmHost)).toBe(true);
  });

  it.each([
    [DIRECT, "ep-other-name-999999.us-east-2.aws.neon.tech"],
    [DIRECT, "ep-cool-name-123456"],
    [DIRECT, ""],
    [DIRECT, "   "],
    ["not a url", "not a url"],
  ])("should refuse %s for %j", (url, confirmHost) => {
    expect(isConfirmedRebuildTarget(url, confirmHost)).toBe(false);
  });
});
