import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useEffect, useState } from "react";
import { Bell, CheckCircle2, MessageSquare, Mail, Smartphone } from "lucide-react";

export const Route = createFileRoute("/account/settings/notifications")({
  head: () => ({ meta: [{ title: "Notifications — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <NotificationsPage />
    </RequireRole>
  ),
});

function NotificationsPage() {
  const [settings, setSettings] = useState({
    orders: true,
    delivery: true,
    promotions: false,
    email: true,
    sms: true,
    whatsapp: true,
    push: false,
  });
  const [savedMessage, setSavedMessage] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("frashioncart.notifications") || "null");
      if (saved) setSettings(saved);
    } catch (error) {
      console.warn("Unable to load saved notification settings", error);
    }
  }, []);

  const handleToggle = (key: keyof typeof settings, val: boolean) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    localStorage.setItem("frashioncart.notifications", JSON.stringify(next));
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 2000);
  };

  return (
    <AccountLayout title="Notifications">
      <div className="max-w-3xl space-y-8">
        <div>
          <p className="text-sm text-muted-foreground">
            Choose which order updates, courier tracking alerts, and curated designer collection announcements you receive.
          </p>
        </div>

        {savedMessage && (
          <div className="p-4 text-xs flex items-center gap-2 border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Notification preferences updated automatically.</span>
          </div>
        )}

        {/* Channels */}
        <section className="border border-border p-6 bg-card space-y-4">
          <div className="eyebrow border-b border-border pb-2">Communication Channels</div>
          <div className="divide-y divide-border">
            <NotificationToggle
              icon={<Mail className="h-4 w-4 text-primary" />}
              label="Email Notifications"
              description="Tax invoices, order confirmations, and bespoke designer drops."
              checked={settings.email}
              onChange={(v) => handleToggle("email", v)}
            />
            <NotificationToggle
              icon={<Smartphone className="h-4 w-4 text-primary" />}
              label="SMS Delivery Tracking"
              description="Real-time SMS updates when your courier is dispatched."
              checked={settings.sms}
              onChange={(v) => handleToggle("sms", v)}
            />
            <NotificationToggle
              icon={<MessageSquare className="h-4 w-4 text-primary" />}
              label="WhatsApp Concierge Updates"
              description="Direct WhatsApp status when high-value consignments are out for delivery."
              checked={settings.whatsapp}
              onChange={(v) => handleToggle("whatsapp", v)}
            />
          </div>
        </section>

        {/* Content categories */}
        <section className="border border-border p-6 bg-card space-y-4">
          <div className="eyebrow border-b border-border pb-2">Topic Preferences</div>
          <div className="divide-y divide-border">
            <NotificationToggle
              label="Order & Dispatch Status"
              description="Critical updates on order preparation, shipping, and receipt."
              checked={settings.orders}
              onChange={(v) => handleToggle("orders", v)}
            />
            <NotificationToggle
              label="Delivery Day Scheduling"
              description="Same-day delivery window confirmation by Courier Guy."
              checked={settings.delivery}
              onChange={(v) => handleToggle("delivery", v)}
            />
            <NotificationToggle
              label="Editorial & Private Sales"
              description="Early access to seasonal South African runway collections."
              checked={settings.promotions}
              onChange={(v) => handleToggle("promotions", v)}
            />
          </div>
        </section>
      </div>
    </AccountLayout>
  );
}

function NotificationToggle({
  icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon?: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-4 cursor-pointer">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5">{icon}</div>}
        <div>
          <span className="text-sm font-medium text-foreground block">{label}</span>
          <span className="text-xs text-muted-foreground block mt-0.5">{description}</span>
        </div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-foreground"
      />
    </label>
  );
}
