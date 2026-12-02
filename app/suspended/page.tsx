import { logout } from "@/features/auth/actions";
import { Card, Button } from "@/components/ui";
import { Brand } from "@/components/shell/AppShell";
export const metadata = {
  title: "Account suspended",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <main className="narrow stack">
      <Brand />
      <Card className="stack">
        <h1 className="auth-title">Account suspended. Contact support.</h1>
        <p>
          You can&apos;t book, message or change your profile while your account is suspended.
          Email support@tagx.app and include the email you signed up with.
        </p>
        <form action={logout}>
          <Button>Sign out</Button>
        </form>
      </Card>
    </main>
  );
}
