import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { intent?: "seller" | "customer" } => ({
    intent: search.intent === "seller" ? "seller" : undefined,
  }),
  head: () => ({ meta: [{ title: "Sign In — FrashionCart S.A." }] }),
  component: () => <AuthExperience initialMode="login" />,
});
