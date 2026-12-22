import { describe, expect, it } from "vitest";
import { toXlm, xlmToStroops } from "../lib/format";

describe("xlmToStroops", () => {
  it.each([
    ["123.4567890", 1_234_567_890n],
    ["12.5", 125_000_000n],
    ["0", 0n],
    ["0.0000001", 1n],
    ["-1.25", -12_500_000n],
    [" 7 ", 70_000_000n],
  ])("converts %s XLM to stroops", (input, expected) => {
    expect(xlmToStroops(input)).toBe(expected);
  });

  it.each(["", "abc", "1.23456789", "1e5", "1,5"])("rejects %j", (input) => {
    expect(() => xlmToStroops(input)).toThrow(/Invalid XLM amount/);
  });

  it("round-trips Horizon balances through toXlm", () => {
    expect(toXlm(xlmToStroops("12.5000000"))).toMatch(/^12\.50/);
  });
});
