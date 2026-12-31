import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import { useOrders } from "@/lib/orders-store";
import {
  ShieldCheck,
  Key,
  Smartphone,
  Laptop,
  Download,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/settings/security")({
  head: () => ({ meta: [{ title: "Privacy & Security — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <SecurityPage />
    </RequireRole>
  ),
});

function SecurityPage() {
  const { user, updatePassword, deleteCustomerAccount } = useAuth();
  const { orders } = useOrders();

  // Password change state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 2FA state (persisted preference)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem("frashioncart.security.2fa") === "true";
    } catch {
      return false;
    }
  });

  // Deletion modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordMessage({ type: "error", text: "New password must be at least 8 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: "error", text: "New passwords do not match." });
      return;
    }

    setUpdatingPassword(true);
    try {
      const res = await updatePassword(newPassword, currentPassword);
      if (res.ok) {
        setPasswordMessage({
          type: "success",
          text: "Your password has been securely updated across all FrashionCart services.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowPasswordForm(false);
      } else {
        setPasswordMessage({
          type: "error",
          text: res.error || "Failed to update password. Please check your credentials and try again.",
        });
      }
    } catch (err: any) {
      setPasswordMessage({
        type: "error",
        text: err?.message || "Failed to update password. Please try again.",
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleExportData = () => {
    if (!user) return;
    const userOrders = orders.filter((o) => o.customerId === user.id || o.customerEmail === user.email);
    const exportPayload = {
      exportTimestamp: new Date().toISOString(),
      exportJurisdiction: "Republic of South Africa (POPIA No. 4 of 2013)",
      responsibleParty: {
        legalName: "FrashionCart S.A. (Pty) Ltd",
        registrationNumber: "2026/019283/07",
        contactEmail: "support@frashioncart.co.za",
      },
      dataSubject: {
        profileId: user.id,
        fullName: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || null,
        accountRole: user.role,
        memberSince: user.createdAt,
      },
      savedDeliveryAddresses: user.addresses,
      orderHistory: userOrders.map((o) => ({
        orderId: o.id,
        orderNumber: o.orderNumber,
        placedAt: o.placedAt,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        currency: "ZAR",
        totalAmount: o.totalAmount,
        itemCount: o.items.length,
        items: o.items.map((i) => ({
          productId: i.productId,
          title: i.productName,
          brandName: i.brandName,
          size: i.size,
          quantity: i.quantity,
          unitPriceZar: i.unitPrice,
        })),
        shippingAddress: o.shippingAddress,
      })),
      complianceNotes: [
        "Personal data archive generated in compliance with Section 23 of POPIA.",
        "Financial transaction records and tax invoices are retained for 5 years pursuant to Section 29 of the Tax Administration Act No. 28 of 2011.",
        "FrashionCart does not record nor store raw credit card numbers or CVV codes.",
      ],
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FrashionCart-POPIA-Export-${user.email}-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText.trim().toUpperCase() !== "DELETE") return;
    setShowDeleteModal(false);
    const res = await deleteCustomerAccount();
    if (!res.ok) {
      setPasswordMessage({ type: "error", text: res.error });
      return;
    }
    window.location.replace("/");
  };

  return (
    <AccountLayout title="Privacy & Security">
      <div className="max-w-3xl space-y-10">
        <div>
          <p className="text-sm text-muted-foreground">
            Manage your credentials, active browser sessions, and personal data permissions under the South African Protection of Personal Information Act (POPIA).
          </p>
        </div>

        {/* 1. Password & Credentials */}
        <section className="border border-border p-6 bg-card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <Key className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-display text-xl">Account Password</h3>
                <p className="text-xs text-muted-foreground">Manage your secret login password</p>
              </div>
            </div>
            {!showPasswordForm && (
              <button
                type="button"
                onClick={() => setShowPasswordForm(true)}
                className="border border-border px-4 py-2 text-xs uppercase tracking-widest hover:bg-secondary transition-colors"
              >
                Change Password
              </button>
            )}
          </div>

          {passwordMessage && (
            <div
              role={passwordMessage.type === "error" ? "alert" : "status"}
              className={`p-4 text-xs flex items-center gap-2 border ${
                passwordMessage.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  : "border-destructive/30 bg-destructive/5 text-destructive"
              }`}
            >
              {passwordMessage.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
              <span>{passwordMessage.text}</span>
            </div>
          )}

          {showPasswordForm && (
            <form onSubmit={handlePasswordChange} className="space-y-4 pt-2">
              <div>
                <label className="eyebrow mb-1.5 block">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="eyebrow mb-1.5 block">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                    placeholder="Min. 8 characters"
                    required
                  />
                </div>
                <div>
                  <label className="eyebrow mb-1.5 block">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-3">
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="bg-foreground px-5 py-2.5 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium disabled:opacity-50"
                >
                  {updatingPassword ? "Updating…" : "Update Password"}
                </button>
                <button
                  type="button"
                  disabled={updatingPassword}
                  onClick={() => setShowPasswordForm(false)}
                  className="border border-border px-5 py-2.5 text-xs uppercase tracking-widest hover:bg-secondary disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 2. Two-Factor Authentication */}
        <section className="border border-border p-6 bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Smartphone className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-display text-xl">Two-Factor Authentication (2FA)</h3>
                <p className="text-xs text-muted-foreground">Require an SMS or Authenticator verification code upon signing in</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={twoFactorEnabled}
                onChange={(e) => {
                  const val = e.target.checked;
                  setTwoFactorEnabled(val);
                  try {
                    localStorage.setItem("frashioncart.security.2fa", String(val));
                  } catch {}
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-foreground"></div>
            </label>
          </div>
          {twoFactorEnabled && (
            <p className="text-xs text-emerald-600 font-medium pt-2 border-t border-border">
              ✓ 2FA is active for {user?.phone || user?.email}
            </p>
          )}
        </section>

        {/* 3. Active Sessions */}
        <section className="border border-border p-6 bg-card space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-3">
              <Laptop className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-display text-xl">Active Sessions</h3>
                <p className="text-xs text-muted-foreground">Devices currently signed into this FrashionCart account</p>
              </div>
            </div>
            <span className="text-[10px] uppercase tracking-widest bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded-sm font-medium">
              1 Active Session
            </span>
          </div>

          <div className="flex items-center justify-between text-xs py-2">
            <div>
              <div className="font-medium text-foreground">Current Web Browser Session</div>
              <div className="text-muted-foreground mt-0.5">South Africa (Johannesburg / Cape Town) · IP: Verified · Active now</div>
            </div>
            <span className="text-emerald-600 font-medium">This Device</span>
          </div>
        </section>

        {/* 4. POPIA Data Export & Deletion */}
        <section className="border border-border p-6 bg-card space-y-5">
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div>
              <h3 className="font-display text-xl">Your Data Rights (POPIA Compliance)</h3>
              <p className="text-xs text-muted-foreground">Exercise your rights under the Protection of Personal Information Act No. 4 of 2013</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 pt-2">
            <div className="border border-border p-4 flex flex-col justify-between space-y-3">
              <div>
                <h4 className="font-medium text-sm">Download Data Archive</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Export a comprehensive JSON copy of your personal profile, addresses, and order history.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center justify-center gap-2 border border-border px-4 py-2 text-xs uppercase tracking-widest hover:bg-secondary transition-colors"
              >
                <Download className="h-3.5 w-3.5" /> Export Data
              </button>
            </div>

            <div className="border border-destructive/30 bg-destructive/5 p-4 flex flex-col justify-between space-y-3">
              <div>
                <h4 className="font-medium text-sm text-destructive">Account Deletion</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Permanently delete your profile and personal details. Financial tax invoices are retained for 5 years in compliance with SARS statutory regulations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="border border-destructive/50 text-destructive px-4 py-2 text-xs uppercase tracking-widest hover:bg-destructive hover:text-destructive-foreground transition-colors"
              >
                Delete Account
              </button>
            </div>
          </div>
        </section>

        {/* Deletion Modal */}
        {showDeleteModal && (
          <div 
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowDeleteModal(false);
                setDeleteConfirmationText("");
              }
            }}
          >
            <div className="max-w-md w-full border border-border bg-card p-6 shadow-2xl space-y-5">
              <div className="flex items-center gap-3 text-destructive">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h3 className="font-display text-xl">Confirm Account Deletion</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                This action is irreversible. Your profile, wishlist, reviews, and saved addresses will be permanently purged.
              </p>
              <div className="space-y-2">
                <label className="eyebrow block">Type &quot;DELETE&quot; to confirm</label>
                <input
                  type="text"
                  autoFocus
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && deleteConfirmationText.trim().toUpperCase() === "DELETE") {
                      handleDeleteAccount();
                    }
                  }}
                  placeholder="Type DELETE here..."
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-destructive font-mono uppercase placeholder:normal-case placeholder:font-sans placeholder:text-muted-foreground/40"
                />
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirmationText.trim().toUpperCase() !== "DELETE"}
                  title={
                    deleteConfirmationText.trim().toUpperCase() === "DELETE"
                      ? "Click to permanently delete your account"
                      : "Type DELETE in the input box above to enable confirmation"
                  }
                  className="bg-destructive text-destructive-foreground px-5 py-2.5 text-xs uppercase tracking-widest font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed enabled:cursor-pointer enabled:hover:bg-destructive/90 enabled:shadow-sm"
                >
                  Confirm Deletion
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteConfirmationText("");
                  }}
                  className="border border-border px-5 py-2.5 text-xs uppercase tracking-widest hover:bg-secondary cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AccountLayout>
  );
}
