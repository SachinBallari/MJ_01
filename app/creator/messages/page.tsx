import { Workspace } from "@/components/shell/workspace";
import { Inbox } from "@/features/enquiries/components/inbox";
export const metadata = { title: "Messages", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <Workspace role="CREATOR" section="messages">
      <Inbox role="CREATOR" />
    </Workspace>
  );
}
