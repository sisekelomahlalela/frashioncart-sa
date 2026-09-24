type UserLike = {
  role?: string | null;
};

const protectedPrefixes = ["/account", "/customer", "/brand", "/admin"];

export function shouldRequireAuth(pathname: string) {
  return protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function validateProtectedRoute(pathname: string, user: UserLike | null) {
  if (!shouldRequireAuth(pathname)) {
    return { ok: true };
  }

  if (!user) {
    return { ok: false, redirectTo: "/login", reason: "unauthenticated" as const };
  }

  return { ok: true, role: user.role ?? "customer" };
}

export function validateRoleAccess(
  pathname: string,
  user: UserLike | null,
  allowedRoles: string[],
) {
  const authValidation = validateProtectedRoute(pathname, user);
  if (!authValidation.ok) {
    return authValidation;
  }

  const role = user?.role ?? "customer";
  if (!allowedRoles.includes(role)) {
    return {
      ok: false,
      redirectTo: "/403",
      reason: "forbidden" as const,
    };
  }

  return { ok: true, role };
}
