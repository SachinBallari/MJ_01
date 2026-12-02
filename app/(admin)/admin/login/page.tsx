import { AuthForm } from "@/features/auth/auth-form";
export const metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AuthForm mode="admin" />;
}
