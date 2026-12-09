export type AppRole = "client" | "worker" | "hr" | "admin" | "owner";

/** Areas of the app and the roles allowed into each. Enforcement of data access is in Postgres RLS; this only routes. */
export const AREA_ROLES: Record<string, AppRole[]> = {
  "/dashboard": ["client"],
  "/worker": ["worker"],
  "/hr": ["hr", "admin"],
  "/admin": ["admin"],
};

export function homeFor(role: AppRole | undefined): string {
  switch (role) {
    case "worker":
      return "/worker";
    case "hr":
      return "/hr";
    case "admin":
      return "/admin";
    default:
      return "/dashboard";
  }
}

/** Returns where to send the user, or null if they may stay. */
export function gate(pathname: string, role: AppRole | undefined, signedIn: boolean): string | null {
  const area = Object.keys(AREA_ROLES).find((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!area) return null;
  if (!signedIn) return `/sign-in?next=${encodeURIComponent(pathname)}`;
  return role && AREA_ROLES[area].includes(role) ? null : homeFor(role);
}

export function roleFromClaims(claims: Record<string, unknown> | null | undefined): AppRole | undefined {
  const r = claims?.["user_role"];
  return typeof r === "string" && ["client", "worker", "hr", "admin", "owner"].includes(r) ? (r as AppRole) : undefined;
}
