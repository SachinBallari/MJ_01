"use client";
import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
  Avatar,
  AvatarStack,
  Badge,
  BookingCard,
  Button,
  Card,
  Checkbox,
  Chip,
  DateChip,
  EmptyState,
  Input,
  PersonCard,
  Select,
  Skeleton,
  StatTile,
  SummaryPanel,
  Tabs,
  Textarea,
  TimeChip,
  Toggle,
} from "@/components/ui";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { AppShell } from "@/components/shell/AppShell";
export function Showcase() {
  const [active, set] = useState(false);
  return (
    <AppShell
      name={APP_NAME}
      title="Design system"
      items={[{ label: "Overview", href: "/design-system" }]}
      active="/design-system"
    >
      <div className="stack">
        <h1>Design system</h1>
        <div className="grid">
          {"ink ink-2 canvas surface surface-2 line muted subtle lime lime-ink lime-soft sky-1 sky-2 danger danger-soft warning warning-soft success success-soft info info-soft"
            .split(" ")
            .map((t) => (
              <Card key={t}>
                <i
                  style={{
                    display: "block",
                    height: 36,
                    background: `var(--${t})`,
                  }}
                />
                {t}
              </Card>
            ))}
        </div>
        <div className="row">
          {(["primary", "dark", "ghost", "danger"] as const).map((v) => (
            <Button key={v} variant={v} onClick={() => toast(v)}>
              {v}
            </Button>
          ))}
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </div>
        <Tabs>
          <Chip selected={!active} onClick={() => set(false)}>
            Upcoming
          </Chip>
          <Chip selected={active} onClick={() => set(true)}>
            Completed
          </Chip>
        </Tabs>
        <div className="row">
          <DateChip day="Mon" date="18" selected />
          <DateChip day="Tue" date="19" disabled />
          <TimeChip selected>10–11 AM</TimeChip>
          <TimeChip disabled>2–3 PM</TimeChip>
          <Toggle aria-label="Remote" />
          <Checkbox aria-label="Accept" />
        </div>
        <div className="grid">
          <Input aria-label="Name" placeholder="Name" />
          <Textarea aria-label="Notes" placeholder="Notes" />
          <Select aria-label="City">
            <option>Bengaluru</option>
          </Select>
        </div>
        <div className="grid">
          <PersonCard
            name="Anika Rao"
            subtitle="Portrait photographer"
            tags={["Photography"]}
            href="/creators"
            rating={5}
          />
          <BookingCard
            title="Portrait session"
            name="Anika Rao"
            date="10 AM IST"
            href="/creators"
            status="CONFIRMED"
            highlight
          />
          <SummaryPanel>
            <h3>Summary</h3>
            <p>Portrait session</p>
          </SummaryPanel>
        </div>
        <StatTile value={34} label="Bookings" delta={3} />
        <AvatarStack>
          <Avatar name="Anika Rao" />
          <Avatar name="Dev Shah" />
        </AvatarStack>
        <div className="row">
          {"REQUESTED QUOTED PENDING_PAYMENT CONFIRMED IN_PROGRESS DELIVERED COMPLETED CANCELLED REFUNDED DISPUTED DECLINED EXPIRED"
            .split(" ")
            .map((s) => (
              <Badge key={s} status={s} />
            ))}
        </div>
        <Dialog title="Booking details" trigger={<Button>Open dialog</Button>}>
          Your session details
        </Dialog>
        <Sheet title="Menu" trigger={<Button>Open sheet</Button>}>
          Workspace navigation
        </Sheet>
        <EmptyState title="No bookings yet">
          <Link href="/creators">Explore creators</Link>
        </EmptyState>
        <Skeleton />
      </div>
    </AppShell>
  );
}
