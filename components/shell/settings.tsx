import { requireRole } from "@/lib/rbac";
import { env } from "@/lib/env";
import { ActionForm } from "@/components/ui/action-form";
import { Button, Card } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { PhoneField } from "@/components/ui/phone-field";
import { MediaField } from "@/features/creators/components/editors";
import { formatPhone, isValidStoredPhone } from "@/lib/validation/phone";
import {
  changePassword,
  changePhone,
  closeAccount,
  updateAccount,
} from "@/features/clients/account-actions";

export function PasswordForm() {
  return (
    <Card className="stack">
      <h2 className="section-title">Password</h2>
      <p>Changing your password signs you out on every device.</p>
      <ActionForm action={changePassword}>
        <label>
          Current password
          <input type="password" name="current" autoComplete="current-password" required />
        </label>
        <label>
          New password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </label>
        <label>
          Confirm new password
          <input type="password" name="confirm" autoComplete="new-password" required />
        </label>
        <small className="muted">At least 8 characters, with a letter and a number.</small>
        <div>
          <Button>Change password</Button>
        </div>
      </ActionForm>
    </Card>
  );
}

export async function AccountSettings() {
  const u = await requireRole("CLIENT", "CREATOR");
  const validPhone = isValidStoredPhone(u.phone);
  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Your profile, mobile number, password and account.</p>
        </div>
      </header>
      <Card className="stack">
        <h2 className="section-title">Profile</h2>
        <ActionForm action={updateAccount}>
          <label>
            Name
            <input name="name" required maxLength={80} defaultValue={u.name} />
          </label>
          {u.client && (
            <label>
              City
              <input name="city" maxLength={80} defaultValue={u.client.city ?? ""} />
            </label>
          )}
          <MediaField initial={u.avatarUrl ?? ""} upload={!!env.BLOB_READ_WRITE_TOKEN} />
          <div>
            <Button>Save profile</Button>
          </div>
        </ActionForm>
      </Card>
      <Card className="stack" id="phone">
        <h2 className="section-title">Mobile number</h2>
        <p>
          {validPhone
            ? "Current number: " + formatPhone(u.phone)
            : "Add a valid mobile number. You need one to request bookings."}
          {" "}Changing it does not change the number on bookings you have already made.
        </p>
        <ActionForm action={changePhone}>
          <PhoneField
            label="New mobile number"
            defaultValue={validPhone ? u.phone : ""}
            defaultCountry={u.phoneCountry}
          />
          <label>
            Current password
            <input type="password" name="current" autoComplete="current-password" required />
          </label>
          <div>
            <Button>Update mobile number</Button>
          </div>
        </ActionForm>
      </Card>
      <PasswordForm />
      <Card className="stack">
        <h2 className="section-title">Delete account</h2>
        <p>
          We remove your login and public profile. Booking and payment records stay, as the law
          requires. Finish or cancel active bookings first.
        </p>
        <div>
          <Dialog
            title="Delete your account?"
            trigger={<Button variant="danger">Delete account</Button>}
          >
            <ActionForm action={closeAccount}>
              <p>This cannot be undone.</p>
              <label>
                Current password
                <input type="password" name="current" autoComplete="current-password" required />
              </label>
              <label>
                Type DELETE to confirm
                <input name="confirm" pattern="DELETE" required autoComplete="off" />
              </label>
              <Button variant="danger">Delete my account</Button>
            </ActionForm>
          </Dialog>
        </div>
      </Card>
    </div>
  );
}
