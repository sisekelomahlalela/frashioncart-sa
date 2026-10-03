import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Continue with Google — FrashionCart" }] }),
  component: () => <AuthExperience initialMode="login" />,
});
