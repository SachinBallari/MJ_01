import { AuthForm } from "@/features/auth/auth-form";
export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; reset?: string }>;
}) {
  const q = await searchParams;
  return (
    <AuthForm
      mode="login"
      callbackUrl={q.callbackUrl}
      notice={q.reset ? "Password updated. Sign in with your new password." : undefined}
    />
  );
}
