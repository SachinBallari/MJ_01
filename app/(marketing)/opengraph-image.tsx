import { APP_NAME } from "@/lib/config";
import { og } from "@/lib/og";
export const dynamic = "force-dynamic";
export const alt = (APP_NAME + " creator marketplace");
export const contentType = "image/png";
export default function Image() {
  return og(
    "Find, compare and book verified creative talent.",
    "Discover independent creators",
  );
}
