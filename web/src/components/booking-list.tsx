import { STATUS_LABEL, todayPk, type BookingStatus } from "@/lib/booking";
import { ReviewForm, TransitionButtons } from "./booking-actions";

export type BookingRow = {
  id: string; status: BookingStatus; requested_date: string; requested_window_start: string; requested_window_end: string;
  patient_name: string; patient_age: number | null; patient_notes: string | null; service_address: string;
  rejection_reason: string | null; cancellation_reason: string | null;
  service: string; counterpart: string; city: string;
};

const tone: Record<BookingStatus, string> = {
  requested: "bg-accent-100 text-accent-600",
  accepted: "bg-primary-100 text-primary-700",
  in_progress: "bg-primary-100 text-primary-700",
  completed: "bg-primary-100 text-primary-700",
  rated: "bg-sand text-ink-700",
  rejected: "bg-critical-bg text-critical",
  cancelled: "bg-sand text-ink-700",
};

function when(b: BookingRow) {
  const d = new Date(`${b.requested_date}T00:00:00`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${d}, ${b.requested_window_start.slice(0, 5)}–${b.requested_window_end.slice(0, 5)}`;
}

export function BookingList({ rows, side, empty }: { rows: BookingRow[]; side: "client" | "worker"; empty: React.ReactNode }) {
  if (!rows.length) return <div className="rounded-xl bg-white p-6 text-ink-700 shadow-sm">{empty}</div>;
  return (
    <ul className="space-y-3">
      {rows.map((b) => (
        <li key={b.id} className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{b.service} · {side === "client" ? b.counterpart : b.patient_name}</p>
              <p className="text-sm text-ink-500">{when(b)} · {b.city}</p>
            </div>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[b.status]}`}>{STATUS_LABEL[b.status]}</span>
          </div>
          {side === "worker" && (
            <dl className="mt-2 grid gap-1 text-sm text-ink-700">
              {b.patient_age !== null && <div><dt className="inline text-ink-500">Age: </dt><dd className="inline">{b.patient_age}</dd></div>}
              {["accepted", "in_progress"].includes(b.status) && <div><dt className="inline text-ink-500">Address: </dt><dd className="inline">{b.service_address}</dd></div>}
              {b.patient_notes && <div><dt className="inline text-ink-500">Notes: </dt><dd className="inline">{b.patient_notes}</dd></div>}
            </dl>
          )}
          {(b.rejection_reason || b.cancellation_reason) && (
            <p className="mt-2 text-sm text-ink-500">Reason: {b.rejection_reason ?? b.cancellation_reason}</p>
          )}
          {side === "worker" && b.status === "accepted" && todayPk() < b.requested_date && (
            <p className="mt-3 text-sm text-ink-500">You can start this shift on {new Date(`${b.requested_date}T00:00:00`).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}.</p>
          )}
          <TransitionButtons id={b.id} side={side} status={b.status} bookedDate={b.requested_date} />
          {side === "client" && b.status === "completed" && <ReviewForm appointmentId={b.id} />}
        </li>
      ))}
    </ul>
  );
}
