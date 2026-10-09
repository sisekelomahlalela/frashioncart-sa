import { createFileRoute } from "@tanstack/react-router";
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
          <h2 className="font-display text-2xl">Regional Language</h2>
          <div className="mt-4 max-w-sm">
            <label className="eyebrow mb-1.5 block">Locale & Currency</label>
            <select className="w-full border-b border-border bg-transparent py-2.5 text-sm outline-none focus:border-foreground">
              <option>English (South Africa) · ZAR (R)</option>
              <option>isiZulu (South Africa) · ZAR (R)</option>
              <option>isiXhosa (South Africa) · ZAR (R)</option>
              <option>Afrikaans (South Africa) · ZAR (R)</option>
            </select>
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
