import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useEffect, useState } from "react";
export const Route = createFileRoute("/account/settings/notifications")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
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
    push: false,
  });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("frashioncart.notifications") || "null");
      if (saved) setSettings(saved);
    } catch (error) {
      console.warn("Unable to load saved notification settings", error);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("frashioncart.notifications", JSON.stringify(settings));
  }, [settings]);

  return (
    <AccountLayout title="Notifications">
      <div className="max-w-2xl divide-y divide-border border-y border-border">
        {Object.entries(settings).map(([key, value]) => (
          <label key={key} className="flex items-center justify-between py-5">
            <span className="text-sm capitalize">
              {key === "push" ? "Push notifications" : `${key} notifications`}
            </span>
            <input
              type="checkbox"
              checked={value}
              onChange={(event) =>
                setSettings((current) => ({ ...current, [key]: event.target.checked }))
              }
              className="h-5 w-5 accent-[var(--primary)]"
            />
          </label>
        ))}
      </div>
    </AccountLayout>
  );
}
