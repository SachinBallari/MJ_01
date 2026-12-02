import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/rbac";
import { availability } from "@/features/booking/availability";
import { settings } from "@/lib/settings";
import { pricing } from "@/features/booking/pricing";
import { Picker } from "@/features/booking/components/picker";
import { Brand } from "@/components/shell/AppShell";
import { formatPhone, isValidStoredPhone } from "@/lib/validation/phone";
import "./booking.css";
export const metadata = { title: "Request a booking" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{
    service?: string;
    date?: string;
    start?: string;
    eventType?: string;
    notes?: string;
    me?: string;
    category?: string;
  }>;
}) {
  const u = await requireRole("CLIENT");
  if (!u.onboardingCompletedAt) redirect("/onboarding/client");
  const sp = await searchParams;
  const [data, config] = await Promise.all([
    availability((await params).handle, sp.date),
    settings(),
  ]);
  if (!data || !data.c.services.length) notFound();
  const requested =
    sp.service ??
    data.c.services.find((s) => sp.category && s.category.toLowerCase() === sp.category.toLowerCase())?.id;
  const { c, days, slots } = data;
  const services = c.services.map((s) => ({
    ...s,
    amounts: pricing(
      s.priceInPaise,
      config.commissionPercent,
      config.taxPercent,
    ),
  }));
  return (
    <main className="wrap stack">
      <Brand />
      <h1>Request a booking</h1>
      <p>
        {c.user.name} · {c.city}
      </p>
      <Picker
        handle={c.handle}
        name={c.user.name}
        avatar={c.user.avatarUrl}
        services={services}
        initial={services.find((s) => s.id === requested)?.id ?? services[0].id}
        days={days}
        slots={slots}
        phone={isValidStoredPhone(u.phone) ? formatPhone(u.phone) : ""}
        prefill={{
          day: sp.date,
          start: sp.start,
          eventType: sp.eventType,
          notes: sp.notes,
          matchEventId: sp.me,
        }}
      />
    </main>
  );
}
