import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth, type Address } from "@/lib/auth-store";
import { MapPin } from "lucide-react";
import { useState } from "react";
import { addressSchema, toFieldErrors, type FieldErrors } from "@shared/validation";
export const Route = createFileRoute("/account/addresses")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <AddressesPage />
    </RequireRole>
  ),
});
const EMPTY: Omit<Address, "id"> = {
  label: "Home",
  fullName: "",
  street: "",
  suburb: "",
  city: "",
  province: "Gauteng",
  postalCode: "",
  phone: "",
};
function AddressesPage() {
  const { user, addAddress, removeAddress } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  if (!user) return null;
  return (
    <AccountLayout title="Address book">
      <div className="max-w-2xl">
        <button
          onClick={() => setShowForm((open) => !open)}
          className="mb-6 bg-foreground px-4 py-3 text-xs uppercase tracking-widest text-background"
        >
          {showForm ? "Cancel" : "+ Add new address"}
        </button>
        {showForm && (
          <form
            className="mb-8 space-y-4 border border-border p-5"
            onSubmit={async (event) => {
              event.preventDefault();
              const parsed = addressSchema.safeParse(form);
              if (!parsed.success) {
                setErrors(toFieldErrors(parsed.error));
                return;
              }
              try {
                await addAddress(form);
                setForm(EMPTY);
                setShowForm(false);
                setErrors({});
                setMessage("Address saved.");
              } catch {
                setMessage("We couldn't save that address.");
              }
            }}
          >
            <Field
              label="Label"
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
            />
            <Field
              label="Full name"
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
            />
            <Field
              label="Street address"
              value={form.street}
              onChange={(event) => setForm({ ...form, street: event.target.value })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="City"
                value={form.city}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
              />
              <Field
                label="Postal code"
                value={form.postalCode}
                onChange={(event) => setForm({ ...form, postalCode: event.target.value })}
              />
            </div>
            <Field
              label="Phone"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
            {errors._form && (
              <p role="alert" className="text-xs text-destructive">
                {errors._form}
              </p>
            )}
            <button className="bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background">
              Save address
            </button>
          </form>
        )}
        {message && (
          <p role="status" className="mb-5 text-sm text-muted-foreground">
            {message}
          </p>
        )}
        {user.addresses.length ? (
          user.addresses.map((address) => (
            <div
              key={address.id}
              className="flex items-start justify-between border-b border-border py-5"
            >
              <div>
                <div className="eyebrow">{address.label}</div>
                <p className="mt-2 text-sm">
                  {address.fullName}
                  <br />
                  {address.street}
                  <br />
                  {address.city}, {address.province} {address.postalCode}
                </p>
              </div>
              <button
                onClick={async () => {
                  await removeAddress(address.id);
                  setMessage("Address removed.");
                }}
                className="text-xs uppercase tracking-widest underline"
              >
                Delete
              </button>
            </div>
          ))
        ) : (
          <div className="border border-dashed border-border px-6 py-16 text-center">
            <MapPin className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">No saved addresses.</p>
          </div>
        )}
      </div>
    </AccountLayout>
  );
}
function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="eyebrow mb-2 block">{label}</span>
      <input
        {...props}
        className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
      />
    </label>
  );
}
