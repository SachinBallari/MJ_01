import { AuthForm } from "@/features/auth/auth-form";
export const metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AuthForm mode="forgot" />;
}
