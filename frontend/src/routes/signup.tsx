import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Join the local FrashionCart demo" }] }),
  component: () => <AuthExperience initialMode="signup" />,
});
