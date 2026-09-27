import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Create Account — FashionCart" }] }),
  component: () => <AuthExperience initialMode="signup" />,
});
