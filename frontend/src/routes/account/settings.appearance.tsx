import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout, ThemeOptions } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useTheme } from "@/lib/theme-store";
export const Route = createFileRoute("/account/settings/appearance")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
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
    <AccountLayout title="App settings">
      <div className="max-w-2xl space-y-12">
        <section>
          <h2 className="font-display text-3xl">Appearance</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose how FrashionCart looks on this device.
          </p>
          <div className="mt-5">
            <ThemeOptions />
          </div>
        </section>
        <section>
          <h2 className="font-display text-3xl">Accessibility</h2>
          <div className="mt-5 divide-y divide-border border-y border-border">
            <Toggle
              label="Larger text"
              description="Increase reading size across the app."
              checked={largeText}
              onChange={setLargeText}
            />
            <Toggle
              label="Higher contrast"
              description="Strengthen borders and secondary text."
              checked={highContrast}
              onChange={setHighContrast}
            />
            <Toggle
              label="Reduce motion"
              description="Limit animation and movement."
              checked={reducedMotion}
              onChange={setReducedMotion}
            />
          </div>
        </section>
        <section>
          <h2 className="font-display text-3xl">Language</h2>
          <select className="mt-5 border-b border-border bg-transparent py-3 text-sm outline-none">
            <option>English (South Africa)</option>
          </select>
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
    <label className="flex items-center justify-between gap-5 py-5">
      <span>
        <span className="block text-sm">{label}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 accent-[var(--primary)]"
      />
    </label>
  );
}
