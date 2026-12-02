import { Flag } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui";
import { submitReport } from "./actions";
import { REPORT_REASONS } from "./reasons";

const NOUN = { CREATOR: "profile", PORTFOLIO: "portfolio item", REVIEW: "review" } as const;

export function ReportButton({
  targetType,
  targetId,
  compact = false,
}: {
  targetType: keyof typeof NOUN;
  targetId: string;
  compact?: boolean;
}) {
  return (
    <Dialog
      title={"Report this " + NOUN[targetType]}
      trigger={
        <button type="button" className={compact ? "text-link report-link" : "btn ghost sm"}>
          <Flag size={14} aria-hidden="true" /> Report
        </button>
      }
    >
      <ActionForm action={submitReport.bind(null, targetType, targetId)}>
        <fieldset className="stack-sm">
          <legend>What is wrong?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r} className="check-row">
              <input type="radio" name="reason" value={r} required /> {r}
            </label>
          ))}
        </fieldset>
        <label>
          Details
          <textarea name="details" maxLength={2000} placeholder="What should our team look at?" />
        </label>
        <small className="muted">Reports are private. The creator does not see who reported them.</small>
        <div>
          <Button>Send report</Button>
        </div>
      </ActionForm>
    </Dialog>
  );
}
