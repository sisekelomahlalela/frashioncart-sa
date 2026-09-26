import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import { useState } from "react";
import { nameField, type FieldErrors } from "@shared/validation";

export const Route = createFileRoute("/account/profile")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <ProfilePage />
    </RequireRole>
  ),
});
function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  if (!user) return null;
  return (
    <AccountLayout title="Personal details">
      <form
        className="max-w-2xl space-y-6"
        onSubmit={async (event) => {
          event.preventDefault();
          const parsed = nameField.and(nameField).safeParse(firstName.trim() + lastName.trim());
          if (!firstName.trim() || !lastName.trim() || !parsed.success) {
            setErrors({ _form: "Enter your first and last name." });
            return;
          }
          setErrors({});
          try {
            await updateProfile({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phone: phone.trim(),
            });
            setMessage("Your details have been updated.");
          } catch {
            setMessage("We couldn't save your details. Please try again.");
          }
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="First name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            required
          />
          <Field
            label="Last name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            required
          />
        </div>
        <Field label="Email" value={user.email} readOnly />
        <Field
          label="Phone number"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          type="tel"
        />
        <div className="flex gap-3">
          <button className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background">
            Save changes
          </button>
          <button
            type="button"
            onClick={() => {
              setFirstName(user.firstName);
              setLastName(user.lastName);
              setPhone(user.phone ?? "");
              setMessage("");
            }}
            className="border border-border px-6 py-3 text-xs uppercase tracking-widest"
          >
            Cancel
          </button>
        </div>
        {errors._form && (
          <p role="alert" className="text-sm text-destructive">
            {errors._form}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-[color:var(--success)]">
            {message}
          </p>
        )}
      </form>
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
        className="w-full border-b border-border bg-transparent py-3 text-sm outline-none focus:border-foreground"
      />
    </label>
  );
}
