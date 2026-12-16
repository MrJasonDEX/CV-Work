/** UI helper only. Authorisation must also be enforced by Supabase RLS and server functions. */
export function can(user, permission) {
  return Boolean(user?.permissions?.includes(permission) || user?.permissions?.includes("*"));
}

export function requirePermission(user, permission) {
  if (!can(user, permission)) throw new Error("You don't have permission to do that.");
}
