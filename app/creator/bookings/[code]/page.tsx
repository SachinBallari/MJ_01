import { Workspace } from "@/components/shell/workspace";
import { BookingDetail } from "@/features/booking/components/detail";
export const metadata = {
  title: "Booking details",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Workspace role="CREATOR" section="bookings">
      <BookingDetail role="CREATOR" code={(await params).code} />
    </Workspace>
  );
}
