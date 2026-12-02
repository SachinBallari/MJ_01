import Link from "next/link";
import { Button, StatusPill } from "@/components/ui";
import { ActionForm } from "@/components/ui/action-form";
import { moderateCreator } from "@/features/admin/actions";
import { ist, money } from "@/lib/format";
import type { Booking } from "@prisma/client";
export function Approval({ id }: { id: string }) {
  return (
    <div className="stack">
      <ActionForm action={moderateCreator.bind(null, id)}>
        <input type="hidden" name="op" value="approve" />
        <Button variant="primary" size="sm">
          Approve
        </Button>
      </ActionForm>
      <details>
        <summary>Reject profile</summary>
        <ActionForm action={moderateCreator.bind(null, id)}>
          <input type="hidden" name="op" value="reject" />
          <label>
            Rejection reason
            <textarea required name="reason" />
          </label>
          <Button variant="danger">Reject</Button>
        </ActionForm>
      </details>
    </div>
  );
}
export type BookingRow = Booking & {
  client: { user: { name: string } };
  creator: { user: { name: string } };
};
export function BookingTable({ rows }: { rows: BookingRow[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {["Booking", "Creator", "Client", "Session", "Total", "Status"].map(
              (s) => (
                <th key={s}>{s}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>
                <Link className="table-link" href={"/admin/bookings/" + b.code}>
                  {b.code}
                </Link>
              </td>
              <td>{b.creator.user.name}</td>
              <td>{b.client.user.name}</td>
              <td>{ist(b.startAt)}</td>
              <td>{money(b.totalInPaise)}</td>
              <td>
                <StatusPill status={b.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No matching bookings. Adjust the filters.</p>}
    </div>
  );
}
