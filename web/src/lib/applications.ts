import { z } from "zod";
import { todayPk } from "./booking";
import { documentsSchema } from "./documents";

const optionalNumber = (max: number) =>
  z.union([z.literal(""), z.coerce.number().min(0).max(max)]).optional().transform((v) => (v === "" || v === undefined ? null : v));

/** Latest date of birth allowed for an applicant aged 18 (Pakistan time). */
export function maxBirthDate(today = todayPk()): string {
  const [y, m, d] = today.split("-");
  return `${Number(y) - 18}-${m}-${d}`;
}

export const applicationSchema = z.object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    cnic: z.string().trim().regex(/^\d{5}-\d{7}-\d$/, "Use the format 00000-0000000-0."),
    phone: z.string().trim().regex(/^03\d{2}-?\d{7}$/, "Use a mobile number like 0300-1234567."),
    email: z.string().trim().email("Enter a valid email address. You'll use it to sign in once approved."),
    gender: z.enum(["female", "male"], { errorMap: () => ({ message: "Choose one." }) }),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth.")
      .refine((d) => d <= maxBirthDate(), "You must be 18 or older."),
    cityId: z.string().uuid("Choose a city."),
    family: z.enum(["healthcare", "domestic_office"], { errorMap: () => ({ message: "Choose a type of work." }) }),
    services: z.array(z.string().uuid()).min(1, "Choose at least one service."),
    yearsExperience: optionalNumber(60),
    expectedRate: optionalNumber(1_000_000),
    expectedRateUnit: z.enum(["hourly", "per_shift", "monthly"]).optional(),
    coverNote: z.string().trim().max(1000).optional(),
    documents: documentsSchema,
    consent: z.literal("on", { errorMap: () => ({ message: "You need to agree before applying." }) }),
  });

export const checkSchema = z.object({
  method: z.enum(["manual_everisys", "sms_8009", "verisys_api", "esahulat_biometric", "hr_interview", "reference"]),
  result: z.enum(["pass", "fail", "inconclusive"]),
  note: z.string().trim().min(3, "Add a short note.").max(1000),
});

export const CHECK_LABEL: Record<string, string> = {
  manual_everisys: "Identity: NADRA e-Verisys (manual)",
  sms_8009: "Identity: NADRA SMS 8009",
  verisys_api: "Identity: Verisys API",
  esahulat_biometric: "Identity: e-Sahulat biometric",
  hr_interview: "HR interview",
  reference: "Reference check",
  credential: "Credential",
};

export const APP_STATUS_LABEL: Record<string, string> = {
  pending_review: "New",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
};
