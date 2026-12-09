import { describe, expect, it } from "vitest";
import { applicationSchema, maxBirthDate } from "./applications";

const valid = {
  fullName: "Test Applicant",
  cnic: "00000-0000000-1",
  phone: "0300-0000001",
  email: "applicant@example.test",
  gender: "female",
  dateOfBirth: "1990-01-01",
  cityId: "00000000-0000-4000-8000-0000000000bb",
  family: "healthcare",
  services: ["00000000-0000-4000-8000-0000000000aa"],
  yearsExperience: "3",
  expectedRate: "",
  consent: "on",
  documents: JSON.stringify([
    { doc_type: "cnic_front", path: "pending/00000000-0000-4000-8000-000000000001/cnic_front.jpg" },
    { doc_type: "cnic_back", path: "pending/00000000-0000-4000-8000-000000000002/cnic_back.jpg" },
  ]),
};

describe("applicationSchema", () => {
  it("accepts a valid synthetic application and turns blanks into null", () => {
    const r = applicationSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect([r.data.yearsExperience, r.data.expectedRate]).toEqual([3, null]);
  });
  it("rejects bad CNIC, phone, no services, under-18 and missing consent", () => {
    const r = applicationSchema.safeParse({ ...valid, cnic: "123", phone: "555", services: [], dateOfBirth: "2015-01-01", consent: undefined });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual(["cnic", "consent", "dateOfBirth", "phone", "services"]);
  });
});

it("maxBirthDate is 18 years before today", () => {
  expect(maxBirthDate("2026-12-10")).toBe("2008-12-10");
});
