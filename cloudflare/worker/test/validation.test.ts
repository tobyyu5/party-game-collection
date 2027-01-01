import { describe, expect, it } from "vitest";
import { nextQuestionIndex, normalizeRoomCode, validateDisplayName, validateRoomCapacity } from "../src/validation";

describe("room input validation", () => {
  it("trims and validates display names", () => {
    expect(validateDisplayName("  Toby  ")).toBe("Toby");
    expect(() => validateDisplayName("")).toThrow();
    expect(() => validateDisplayName("123456789012345678901")).toThrow();
  });

  it("keeps room capacity within the supported range", () => {
    expect(validateRoomCapacity(undefined)).toBe(12);
    expect(validateRoomCapacity(30)).toBe(30);
    expect(validateRoomCapacity(40)).toBe(40);
    expect(() => validateRoomCapacity(1)).toThrow();
    expect(() => validateRoomCapacity(41)).toThrow();
  });

  it("normalizes both supported room-code lengths", () => {
    expect(normalizeRoomCode(" ab12cd ")).toBe("AB12CD");
    expect(normalizeRoomCode("ab12cd34")).toBe("AB12CD34");
    expect(() => normalizeRoomCode("bad")).toThrow();
  });

  it("advances question indexes and wraps at the deck boundary", () => {
    expect(nextQuestionIndex(0, 10)).toBe(1);
    expect(nextQuestionIndex(9, 10)).toBe(0);
    expect(() => nextQuestionIndex(0, 0)).toThrow();
  });
});
