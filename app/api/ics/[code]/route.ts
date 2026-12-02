import { APP_NAME } from "@/lib/config";
import { ownedBooking } from "@/lib/rbac";
const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const esc = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/[,;]/g, (c) => "\\" + c);
export async function GET(
  _: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { b } = await ownedBooking((await params).code);
  if (["REQUESTED", "QUOTED", "PENDING_PAYMENT", "CANCELLED", "REFUNDED", "DECLINED", "EXPIRED"].includes(b.status))
    return new Response("Booking is not confirmed", { status: 409 });
  return new Response(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      ("PRODID:-//" + APP_NAME + "//Booking//EN"),
      "BEGIN:VEVENT",
      "UID:" + b.code + "@tagx",
      "DTSTAMP:" + stamp(new Date()),
      "DTSTART:" + stamp(b.startAt),
      "DTEND:" + stamp(b.endAt),
      "SUMMARY:" + esc(b.serviceTitle),
      "LOCATION:" + esc(b.isRemote ? "Remote" : (b.location ?? "")),
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="' + b.code + '.ics"',
        "Cache-Control": "private, no-store",
      },
    },
  );
}
