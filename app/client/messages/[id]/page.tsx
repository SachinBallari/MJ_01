import { Workspace } from "@/components/shell/workspace";
import { EnquiryView } from "@/features/enquiries/components/inbox";
export const metadata = { title: "Conversation", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Workspace role="CLIENT" section="messages">
      <EnquiryView role="CLIENT" id={(await params).id} />
    </Workspace>
  );
}
