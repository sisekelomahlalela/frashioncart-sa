import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign In — FrashionCart S.A." }] }),
  component: () => <AuthExperience initialMode="login" />,
});
