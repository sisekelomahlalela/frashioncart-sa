import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AccountLayout, ThemeOptions } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useTheme } from "@/lib/theme-store";

export const Route = createFileRoute("/account/settings/appearance")({
  head: () => ({ meta: [{ title: "App Settings — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <AppearancePage />
    </RequireRole>
  ),
});

function AppearancePage() {
  const [locale, setLocale] = useState("en-ZA");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("frashioncart.locale");
      if (saved) setLocale(saved);
    } catch {}
  }, []);

  const {
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
  } = useTheme();

  return (
    <AccountLayout title="App Settings">
      <div className="max-w-3xl space-y-12">
        <section>
          <h2 className="font-display text-2xl">Editorial Theme & Aesthetics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Customize how FrashionCart renders across your devices.
          </p>
          <div className="mt-5">
            <ThemeOptions />
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl">Accessibility & Typography</h2>
          <div className="mt-5 divide-y divide-border border-y border-border bg-card">
            <Toggle
              label="Larger Typography"
              description="Scale up body typography and pricing legibility."
              checked={largeText}
              onChange={setLargeText}
            />
            <Toggle
              label="High Contrast Mode"
              description="Strengthen border outlines and increase contrast for editorial elements."
              checked={highContrast}
              onChange={setHighContrast}
            />
            <Toggle
              label="Reduce Motion"
              description="Minimize layout shifts and animated page transitions."
              checked={reducedMotion}
              onChange={setReducedMotion}
            />
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl">Regional Language & Currency</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            FrashionCart is engineered specifically for the South African fashion ecosystem.
          </p>
          <div className="mt-5 max-w-md space-y-3">
            <label htmlFor="locale-select" className="eyebrow block">
              Locale & Currency
            </label>
            <select
              id="locale-select"
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value);
                try {
                  localStorage.setItem("frashioncart.locale", e.target.value);
                } catch {}
              }}
              className="w-full border border-border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-foreground transition-colors"
            >
              <option value="en-ZA" className="bg-card text-foreground">
                English (South Africa) · ZAR (R) — Primary
              </option>
              <option value="zu-ZA" className="bg-card text-foreground">
                isiZulu (South Africa) · ZAR (R)
              </option>
              <option value="xh-ZA" className="bg-card text-foreground">
                isiXhosa (South Africa) · ZAR (R)
              </option>
              <option value="af-ZA" className="bg-card text-foreground">
                Afrikaans (South Africa) · ZAR (R)
              </option>
            </select>
            <p className="text-xs text-muted-foreground leading-5">
              All marketplace catalog pricing, VAT breakdowns (15%), and PayFast/OZOW checkouts are natively settled in South African Rand (ZAR · R).
            </p>
          </div>
        </section>
      </div>
    </AccountLayout>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-5 p-4 cursor-pointer hover:bg-secondary/30 transition-colors">
      <div>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-foreground"
      />
    </label>
  );
}
