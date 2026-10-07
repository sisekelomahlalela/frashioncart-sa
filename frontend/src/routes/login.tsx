import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Local demo login — FrashionCart" }] }),
  component: () => <AuthExperience initialMode="login" />,
});
