import { Workspace } from "@/components/shell/workspace";
import { PasswordForm } from "@/components/shell/settings";
export const metadata = {
  title: "Admin security",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Workspace role="ADMIN" section="settings">
      <div className="stack">
        <h1>Account security</h1>
        <PasswordForm />
      </div>
    </Workspace>
  );
}
