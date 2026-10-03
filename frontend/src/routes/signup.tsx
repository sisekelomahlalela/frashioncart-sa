import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Join FrashionCart — Google sign-in" }] }),
  component: () => <AuthExperience initialMode="signup" />,
});
