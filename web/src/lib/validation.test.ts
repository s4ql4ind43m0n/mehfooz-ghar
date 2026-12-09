import { describe, expect, it } from "vitest";
import { safeNext, signInSchema, signUpSchema } from "./validation";

describe("signUpSchema", () => {
  it("accepts a valid synthetic sign-up", () => {
    expect(signUpSchema.safeParse({ fullName: "Test Client", email: "a@example.test", password: "long-enough-pw" }).success).toBe(true);
  });
  it("rejects short passwords, bad emails and empty names", () => {
    const r = signUpSchema.safeParse({ fullName: " ", email: "nope", password: "short" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual(["email", "fullName", "password"]);
  });
});

describe("signInSchema", () => {
  it("requires both fields", () => {
    expect(signInSchema.safeParse({ email: "a@example.test", password: "" }).success).toBe(false);
  });
});

describe("safeNext", () => {
  it("allows only same-site paths", () => {
    expect(safeNext("/dashboard")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
