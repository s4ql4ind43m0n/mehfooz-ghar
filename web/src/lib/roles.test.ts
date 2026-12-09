import { describe, expect, it } from "vitest";
import { gate, homeFor, roleFromClaims } from "./roles";

describe("gate", () => {
  it("lets anyone see public pages", () => {
    expect(gate("/", undefined, false)).toBeNull();
    expect(gate("/services/caregiver", undefined, false)).toBeNull();
  });
  it("sends signed-out users to sign in with a return path", () => {
    expect(gate("/dashboard", undefined, false)).toBe("/sign-in?next=%2Fdashboard");
  });
  it("lets each role into its own area only", () => {
    expect(gate("/dashboard", "client", true)).toBeNull();
    expect(gate("/worker/shifts", "worker", true)).toBeNull();
    expect(gate("/hr", "hr", true)).toBeNull();
    expect(gate("/hr", "admin", true)).toBeNull();
    expect(gate("/admin", "hr", true)).toBe("/hr");
    expect(gate("/hr", "client", true)).toBe("/dashboard");
    expect(gate("/dashboard", "worker", true)).toBe("/worker");
  });
  it("does not treat look-alike paths as protected areas", () => {
    expect(gate("/workers/abc", "client", true)).toBeNull();
    expect(gate("/hrm", undefined, false)).toBeNull();
  });
});

describe("roleFromClaims", () => {
  it("accepts only known roles", () => {
    expect(roleFromClaims({ user_role: "worker" })).toBe("worker");
    expect(roleFromClaims({ user_role: "superuser" })).toBeUndefined();
    expect(roleFromClaims({ user_role: 5 })).toBeUndefined();
    expect(roleFromClaims(undefined)).toBeUndefined();
  });
  it("sends unknown roles to the client area, which the gate then rechecks", () => {
    expect(homeFor(undefined)).toBe("/dashboard");
  });
});
