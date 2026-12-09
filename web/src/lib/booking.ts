import { z } from "zod";

export type BookingStatus = "requested" | "accepted" | "rejected" | "cancelled" | "in_progress" | "completed" | "rated";

const time = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time.");

/** Today's date in Pakistan (the service area), as YYYY-MM-DD. */
export function todayPk(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now);
}

export const bookingSchema = z
  .object({
    workerId: z.string().uuid(),
    subcategoryId: z.string().uuid("Choose a service."),
    patientName: z.string().trim().min(2, "Enter who the care is for.").max(120),
    patientAge: z.union([z.literal(""), z.coerce.number().int().min(0).max(120)]).optional(),
    patientNotes: z.string().trim().max(1000).optional(),
    serviceAddress: z.string().trim().min(5, "Enter the address.").max(300),
    cityId: z.string().uuid("Choose a city."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
    start: time,
    end: time,
  })
  .refine((b) => b.date >= todayPk(), { path: ["date"], message: "Choose today or a later date." })
  .refine((b) => b.start < b.end, { path: ["end"], message: "End time must be after the start time." });

export const reasonSchema = z.string().trim().min(3, "Give a short reason.").max(500);

export const reviewSchema = z.object({
  appointmentId: z.string().uuid(),
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  text: z.string().trim().max(1000).optional(),
});

type Action = { to: BookingStatus; label: string; needsReason?: boolean };

/** Buttons each side may see. The database (transition_appointment) is the authority; this mirrors it for the UI. */
export function actionsFor(side: "client" | "worker", status: BookingStatus, bookedDate?: string, today = todayPk()): Action[] {
  if (side === "worker") {
    if (status === "requested") return [{ to: "accepted", label: "Accept" }, { to: "rejected", label: "Decline", needsReason: true }];
    if (status === "accepted") return bookedDate && today < bookedDate ? [] : [{ to: "in_progress", label: "Start shift" }];
    if (status === "in_progress") return [{ to: "completed", label: "Mark completed" }];
    return [];
  }
  if (status === "requested" || status === "accepted") return [{ to: "cancelled", label: "Cancel booking", needsReason: true }];
  return [];
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: "Waiting for the worker",
  accepted: "Accepted",
  rejected: "Declined",
  cancelled: "Cancelled",
  in_progress: "In progress",
  completed: "Completed",
  rated: "Completed and reviewed",
};
