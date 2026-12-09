import { describe, expect, it } from "vitest";
import { actionsFor, bookingSchema, todayPk } from "./booking";

const valid = {
  workerId: "00000000-0000-4000-8000-000000000001",
  subcategoryId: "00000000-0000-4000-8000-0000000000aa",
  patientName: "Test Patient",
  patientAge: "70",
  serviceAddress: "1 Example Road",
  cityId: "00000000-0000-4000-8000-0000000000bb",
  date: todayPk(),
  start: "09:00",
  end: "13:00",
};

describe("bookingSchema", () => {
  it("accepts a valid synthetic booking", () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects past dates and backwards time windows", () => {
    const r = bookingSchema.safeParse({ ...valid, date: "2020-01-01", start: "13:00", end: "09:00" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual(["date", "end"]);
  });
});

describe("todayPk", () => {
  it("uses Pakistan time, not UTC", () => {
    // 20:00 UTC on 9 Dec is 01:00 on 10 Dec in Karachi.
    expect(todayPk(new Date("2026-12-09T20:00:00Z"))).toBe("2026-12-10");
  });
});

describe("actionsFor", () => {
  it("mirrors the database's allowed transitions", () => {
    expect(actionsFor("worker", "requested").map((a) => a.to)).toEqual(["accepted", "rejected"]);
    expect(actionsFor("worker", "accepted").map((a) => a.to)).toEqual(["in_progress"]);
    expect(actionsFor("worker", "in_progress").map((a) => a.to)).toEqual(["completed"]);
    expect(actionsFor("worker", "completed")).toEqual([]);
    expect(actionsFor("client", "accepted").map((a) => a.to)).toEqual(["cancelled"]);
    expect(actionsFor("client", "in_progress")).toEqual([]);
  });
  it("requires reasons for declining and cancelling", () => {
    expect(actionsFor("worker", "requested").find((a) => a.to === "rejected")?.needsReason).toBe(true);
    expect(actionsFor("client", "requested")[0].needsReason).toBe(true);
  });
});

describe("start shift timing", () => {
  it("offers Start shift only on or after the booked date", () => {
    expect(actionsFor("worker", "accepted", "2026-12-12", "2026-12-11")).toEqual([]);
    expect(actionsFor("worker", "accepted", "2026-12-12", "2026-12-12").map((a) => a.to)).toEqual(["in_progress"]);
    expect(actionsFor("worker", "accepted", "2026-12-12", "2026-12-13").map((a) => a.to)).toEqual(["in_progress"]);
  });
});
