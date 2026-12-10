import { Navigate, Outlet } from "react-router";
import { selectRoles, useAuthStore, type Role } from "@/features/auth";

/** Must sit inside RequireAuth. Anyone without one of the roles goes home, as the old instructor layout did. */
export function RequireRole({ anyOf }: { anyOf: Role[] }) {
  const roles = useAuthStore(selectRoles);
  return anyOf.some((role) => roles.includes(role)) ? <Outlet /> : <Navigate to="/" replace />;
}
