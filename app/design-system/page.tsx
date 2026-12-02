import { notFound } from "next/navigation";
import { Showcase } from "./showcase";
export const metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};
export default function DesignSystem() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SHOW_DS !== "1"
  )
    notFound();
  return <Showcase />;
}
