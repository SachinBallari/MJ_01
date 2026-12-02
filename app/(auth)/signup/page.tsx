import { AuthForm } from "@/features/auth/auth-form";
export const metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  return (
    <AuthForm
      mode="signup"
      role={(await searchParams).role === "CREATOR" ? "CREATOR" : "CLIENT"}
    />
  );
}
