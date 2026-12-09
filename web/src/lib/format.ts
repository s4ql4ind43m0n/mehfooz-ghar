/** Up to two initials from the letter-starting words of a name ("Ayesha (demo)" -> "A"). */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join("");
}

/** "hourly" -> "hour", "per_shift" -> "shift", "monthly" -> "month". */
export function rateUnitLabel(unit: string): string {
  return unit === "hourly" ? "hour" : unit === "per_shift" ? "shift" : unit === "monthly" ? "month" : unit;
}
