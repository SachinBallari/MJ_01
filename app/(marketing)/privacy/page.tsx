import { APP_NAME } from "@/lib/config";
export const metadata = { title: "Privacy" };
export default function Page() {
  return (
    <main className="wrap stack">
      <h1>Privacy</h1>
      <h3>Account and booking data</h3>
      <p>
        {APP_NAME} uses your contact details, profile, booking notes and messages
        to arrange sessions and provide support. Approved creator profiles,
        portfolios and visible reviews appear in the directory.
      </p>
      <h3>Payments and access</h3>
      <p>
        The platform stores payment references and amounts. Razorpay handles
        payment details in payment gateway mode. Messages are available to
        booking participants and platform admins.
      </p>
      <h3>Your account</h3>
      <p>
        Update your information in settings. Booking and transaction records may
        be retained when an account is closed.
      </p>
    </main>
  );
}
