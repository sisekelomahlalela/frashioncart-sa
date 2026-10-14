import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth, type Address } from "@/lib/auth-store";
import { MapPin, Plus, Edit2, Trash2, CheckCircle2, Star, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { type FieldErrors } from "@shared/validation";

export const Route = createFileRoute("/account/addresses")({
  head: () => ({ meta: [{ title: "Address Book — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <AddressesPage />
    </RequireRole>
  ),
});

const SA_PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "Northern Cape",
  "North West",
  "Western Cape",
];

const EMPTY_FORM: Omit<Address, "id"> = {
  label: "Home",
  fullName: "",
  street: "",
  suburb: "",
  city: "",
  province: "Gauteng",
  postalCode: "",
  phone: "",
  country: "South Africa",
  isDefault: false,
};

function AddressesPage() {
  const { user, addAddress, updateAddress, removeAddress, setDefaultAddress } = useAuth();
  const [form, setForm] = useState<Omit<Address, "id">>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!user) return null;

  const validate = (): boolean => {
    const newErrors: FieldErrors = {};
    if (!form.fullName.trim()) newErrors.fullName = "Full name is required.";
    if (!form.street.trim()) newErrors.street = "Street address is required.";
    if (!form.city.trim()) newErrors.city = "City is required.";
    if (!form.province.trim()) newErrors.province = "Province is required.";
    if (!form.postalCode.trim() || !/^\d{4}$/.test(form.postalCode.trim())) {
      newErrors.postalCode = "Enter a valid 4-digit South African postal code.";
    }
    if (!form.phone.trim() || !/^(\+?27|0)\d{9}$/.test(form.phone.trim().replace(/[\s-]/g, ""))) {
      newErrors.phone = "Enter a valid South African phone number (e.g. 082 123 4567).";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleStartAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      fullName: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
      phone: user.phone || "",
      isDefault: user.addresses.length === 0,
    });
    setErrors({});
    setMessage(null);
    setShowForm(true);
  };

  const handleStartEdit = (addr: Address) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label || "Home",
      fullName: addr.fullName || "",
      street: addr.street || addr.line1 || "",
      suburb: addr.suburb || "",
      city: addr.city || "",
      province: addr.province || "Gauteng",
      postalCode: addr.postalCode || "",
      phone: addr.phone || "",
      country: addr.country || "South Africa",
      isDefault: Boolean(addr.isDefault),
    });
    setErrors({});
    setMessage(null);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    setMessage(null);
    try {
      if (editingId) {
        await updateAddress(editingId, form);
        setMessage({ type: "success", text: "Address updated successfully." });
      } else {
        await addAddress(form);
        setMessage({ type: "success", text: "New address saved to your address book." });
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setMessage({ type: "error", text: err?.message || "Failed to save address. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setMessage(null);
    try {
      await removeAddress(id);
      setDeletingId(null);
      setMessage({ type: "success", text: "Address removed from your address book." });
    } catch (err: any) {
      setMessage({ type: "error", text: err?.message || "Could not delete address." });
    }
  };

  const handleSetDefault = async (id: string) => {
    setMessage(null);
    try {
      await setDefaultAddress(id);
      setMessage({ type: "success", text: "Default delivery address updated." });
    } catch (err: any) {
      setMessage({ type: "error", text: err?.message || "Could not update default address." });
    }
  };

  return (
    <AccountLayout title="Address book">
      <div className="max-w-3xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">
              Manage your residential and business delivery addresses for seamless South African nationwide shipping.
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={handleStartAdd}
              className="inline-flex items-center gap-2 bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 transition-opacity font-medium"
            >
              <Plus className="h-4 w-4" /> Add New Address
            </button>
          )}
        </div>

        {message && (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={`p-4 text-xs flex items-center gap-2 border ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-destructive/30 bg-destructive/5 text-destructive"
            }`}
          >
            {message.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>{message.text}</span>
          </div>
        )}

        {/* Add/Edit Form Modal/Section */}
        {showForm && (
          <form onSubmit={handleSubmit} className="border border-border p-6 bg-card space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-xl">{editingId ? "Edit Address" : "Add New Delivery Address"}</h3>
              <span className="eyebrow text-muted-foreground">South Africa Only</span>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="eyebrow mb-1.5 block">Address Label</label>
                <select
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                >
                  <option value="Home">Home</option>
                  <option value="Work / Office">Work / Office</option>
                  <option value="Studio / Warehouse">Studio / Warehouse</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <Field
                label="Recipient Full Name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                error={errors.fullName}
                placeholder="e.g. Full Legal Name"
                required
              />
            </div>

            <Field
              label="Street Address (Building, Unit & Street Number)"
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              error={errors.street}
              placeholder="e.g. 142 Jan Smuts Avenue, Apt 4B"
              required
            />

            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                label="Suburb / Area"
                value={form.suburb}
                onChange={(e) => setForm({ ...form, suburb: e.target.value })}
                placeholder="e.g. Rosebank"
              />
              <Field
                label="City / Town"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                error={errors.city}
                placeholder="e.g. Johannesburg"
                required
              />
              <div>
                <label className="eyebrow mb-1.5 block">Province</label>
                <select
                  value={form.province}
                  onChange={(e) => setForm({ ...form, province: e.target.value })}
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                >
                  {SA_PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Postal Code (4 Digits)"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                error={errors.postalCode}
                placeholder="e.g. 2196"
                maxLength={4}
                required
              />
              <Field
                label="Delivery Contact Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                error={errors.phone}
                placeholder="e.g. +27 82 555 0192"
                type="tel"
                required
              />
            </div>

            <label className="flex items-center gap-3 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.isDefault)}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                className="h-4 w-4 accent-foreground"
              />
              <span className="text-xs text-foreground font-medium">Set as my default delivery address</span>
            </label>

            <div className="flex items-center gap-3 pt-4 border-t border-border">
              <button
                type="submit"
                disabled={saving}
                className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 disabled:opacity-50 font-medium"
              >
                {saving ? "Saving…" : editingId ? "Update Address" : "Save Address"}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="border border-border px-6 py-3 text-xs uppercase tracking-widest hover:bg-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Address Cards List */}
        <div className="grid gap-5 sm:grid-cols-2">
          {user.addresses.length === 0 && !showForm ? (
            <div className="col-span-2 border border-dashed border-border px-6 py-16 text-center">
              <MapPin className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="mt-3 font-display text-2xl">No delivery addresses saved</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your primary address to enjoy 1-click checkout and accurate delivery times.
              </p>
              <button
                type="button"
                onClick={handleStartAdd}
                className="mt-6 inline-block bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background"
              >
                Add Your First Address
              </button>
            </div>
          ) : (
            user.addresses.map((address) => {
              const isDefault = Boolean(address.isDefault);
              const streetAddr = address.street || address.line1 || "";
              return (
                <div
                  key={address.id}
                  className={`relative flex flex-col justify-between border p-5 transition-colors bg-card ${
                    isDefault ? "border-foreground shadow-sm" : "border-border hover:border-muted-foreground"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <div className="flex items-center gap-2">
                        <span className="eyebrow font-medium">{address.label || "Delivery Address"}</span>
                        {isDefault && (
                          <span className="inline-flex items-center gap-1 rounded bg-foreground px-2 py-0.5 text-[9px] uppercase tracking-widest text-background font-medium">
                            <Star className="h-2.5 w-2.5 fill-current" /> Default
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(address)}
                          aria-label="Edit address"
                          className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(address.id)}
                          aria-label="Delete address"
                          className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1 text-sm leading-relaxed">
                      <div className="font-medium text-foreground">{address.fullName}</div>
                      <div className="text-muted-foreground">{streetAddr}</div>
                      {address.suburb && <div className="text-muted-foreground">{address.suburb}</div>}
                      <div className="text-muted-foreground">
                        {address.city}, {address.province} {address.postalCode}
                      </div>
                      <div className="text-xs text-muted-foreground pt-1">
                        Tel: {address.phone}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action */}
                  <div className="mt-5 pt-3 border-t border-border flex items-center justify-between text-xs">
                    {!isDefault ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(address.id)}
                        className="text-xs uppercase tracking-widest underline underline-offset-4 text-muted-foreground hover:text-foreground"
                      >
                        Set as Default
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-medium">
                        ✓ Primary shipping destination
                      </span>
                    )}
                  </div>

                  {/* Deletion Confirmation Overlay */}
                  {deletingId === address.id && (
                    <div className="absolute inset-0 bg-background/95 backdrop-blur-sm p-5 flex flex-col justify-center items-center text-center z-10 border border-destructive">
                      <p className="text-xs font-medium mb-3">Remove this address permanently?</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(address.id)}
                          className="bg-destructive text-destructive-foreground px-4 py-2 text-[10px] uppercase tracking-widest font-medium"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="border border-border px-4 py-2 text-[10px] uppercase tracking-widest"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Delivery Data Privacy Notice */}
        <div className="border border-border p-4 bg-muted/10 text-xs text-muted-foreground flex items-start sm:items-center gap-3">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5 sm:mt-0" />
          <p>
            Delivery details are shared strictly with the independent designer and verified courier partner assigned to fulfill each order. Learn more in our{" "}
            <Link to="/privacy" className="text-primary underline font-medium">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </AccountLayout>
  );
}

function Field({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1.5">
      <span className="eyebrow block text-muted-foreground">{label}</span>
      <input
        {...props}
        className={`w-full border-b bg-transparent py-2 text-sm outline-none transition-colors ${
          error ? "border-destructive focus:border-destructive" : "border-border focus:border-foreground"
        }`}
      />
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </label>
  );
}
