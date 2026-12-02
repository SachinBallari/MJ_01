import { AuthForm } from "@/features/auth/auth-form";
export const metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <AuthForm mode="reset" token={(await params).token} />;
}
