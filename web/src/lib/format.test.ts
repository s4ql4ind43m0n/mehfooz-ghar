import { expect, it } from "vitest";
import { initials, rateUnitLabel } from "./format";

it("takes letters only, at most two", () => {
  expect(initials("Ayesha (demo)")).toBe("A");
  expect(initials("Sana Malik Khan")).toBe("SM");
  expect(initials("  ")).toBe("");
});

it("labels rate units", () => {
  expect(rateUnitLabel("per_shift")).toBe("shift");
  expect(rateUnitLabel("hourly")).toBe("hour");
});
