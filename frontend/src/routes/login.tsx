import { createFileRoute } from "@tanstack/react-router";
import { AuthExperience } from "@/components/auth-experience";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Log In — FashionCart" }] }),
  component: () => <AuthExperience initialMode="login" />,
});
