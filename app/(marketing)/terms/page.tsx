import { settings } from "@/lib/settings";
export const metadata = { title: "Terms of service" };
export default async function Page() {
  const s = await settings();
  return (
    <main className="wrap stack">
      <h1>Terms of service</h1>
      <h3>Booking a session</h3>
      <p>
        A confirmed payment reserves the service and time shown on your receipt.
        Share the project brief and any agreed changes in the booking thread.
      </p>
      <h3>Cancellations and delivery</h3>
      <p>
        Client cancellations at least {s.cancellationWindowHours} hours before a
        confirmed session receive a full refund. Later client cancellations
        receive no refund. Creator cancellations receive a full refund.
      </p>
      <p>
        After delivery, accept the work or raise an issue within 72 hours. The
        platform team reviews disputed bookings.
      </p>
      <h3>Creator accounts</h3>
      <p>
        Creators submit profiles for approval and retain responsibility for the
        accuracy of their portfolio, prices and availability.
      </p>
    </main>
  );
}
