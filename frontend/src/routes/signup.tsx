import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { intent?: "seller" | "customer" } => ({
    intent: search.intent === "seller" ? "seller" : undefined,
  }),
  head: () => ({ meta: [{ title: "Create an Account — FrashionCart S.A." }] }),
  component: () => <AuthExperience initialMode="signup" />,
});
