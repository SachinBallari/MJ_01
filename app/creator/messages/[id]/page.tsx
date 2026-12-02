import { Workspace } from "@/components/shell/workspace";
import { EnquiryView } from "@/features/enquiries/components/inbox";
export const metadata = { title: "Conversation", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Workspace role="CREATOR" section="messages">
      <EnquiryView role="CREATOR" id={(await params).id} />
    </Workspace>
  );
}
