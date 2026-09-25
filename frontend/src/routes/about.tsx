import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About — FrashionCart S.A" }] }),
  component: About,
});

function About() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 py-16 px-6 md:px-10">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-4xl mb-8">About FrashionCart</h1>
          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert">
            <p>
              FrashionCart is a curated marketplace for independent South African fashion brands. We
              provide a platform for local designers to showcase their work and connect with
              fashion-conscious consumers across the country.
            </p>
            <p className="mt-4">
              More detailed company information will be provided here by the owner.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
