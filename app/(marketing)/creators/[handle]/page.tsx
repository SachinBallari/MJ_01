import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart, MapPin, Star } from "lucide-react";
import { db } from "@/lib/prisma";
import { currentUser } from "@/lib/rbac";
import { publicCreator } from "@/lib/discovery";
import { money } from "@/lib/format";
import { Avatar, Card, Button } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { save } from "./save";
import { ActionForm } from "@/components/ui/action-form";
import { ReportButton } from "@/features/reports/report-button";
import { startEnquiry } from "@/features/enquiries/actions";
import { logOutcome } from "@/lib/matching/search";
type Props = {
  params: Promise<{ handle: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};
/** Search context carried from /find/results into the booking request. */
const CARRY = ["category", "eventType", "date", "start", "hours", "city", "notes", "me"] as const;
export async function generateMetadata({ params }: Props) {
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, handle: (await params).handle },
    include: { user: true },
  });
  return { title: c?.user.name ?? "Creator", description: c?.headline };
}
export default async function Page({ params, searchParams }: Props) {
  const sp = (await searchParams) ?? {};
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const carry = new URLSearchParams(
    CARRY.filter((k) => one(k)).map((k) => [k, one(k).slice(0, 1000)]),
  ).toString();
  const c = await db.creatorProfile.findFirst({
    where: { ...publicCreator, handle: (await params).handle },
    include: {
      user: true,
      portfolio: { where: { isHidden: false }, orderBy: { order: "asc" } },
      services: { where: { isActive: true }, orderBy: { order: "asc" } },
      reviews: {
        where: { isHidden: false },
        include: { client: { include: { user: true } } },
      },
    },
  });
  if (!c) notFound();
  const u = await currentUser();
  if (one("me")) await logOutcome(one("me"), "VIEW", c.id, Number(one("pos")) || undefined).catch(() => {});
  const bookHref = (serviceId?: string) =>
    "/book/" + c.handle + "?" + [serviceId ? "service=" + serviceId : "", carry].filter(Boolean).join("&");
  const saved =
    u?.client &&
    (await db.savedCreator.findUnique({
      where: { clientId_creatorId: { clientId: u.client.id, creatorId: c.id } },
    }));
  return (
    <main className="wrap stack">
      <div className="profile-cover" />
      <div className="between">
        <Avatar name={c.user.name} src={c.user.avatarUrl} size={88} />
        {u?.role === "CLIENT" && (
          <form action={save.bind(null, c.id)}>
            <Button variant="ghost">
              <Heart size={16} fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save creator"}
            </Button>
          </form>
        )}
      </div>
      <div className="row">
        <h1>{c.user.name}</h1>
        {c.idVerifiedAt && <span className="badge s-approved">Verified</span>}
      </div>
      <h3>{c.headline}</h3>
      <div className="row">
        <MapPin size={16} />
        {c.city}
        <Star size={16} />
        {c.ratingAvg.toFixed(1)} ({c.ratingCount}) · {c.languages.join(", ")}
      </div>
      <p>{c.bio}</p>
      {(c.eventTypes.length > 0 || c.styles.length > 0) && (
        <div className="row">
          {[...c.styles, ...c.eventTypes].map((t) => (
            <small className="tag" key={t}>
              {t}
            </small>
          ))}
        </div>
      )}
      <div className="row">
        <Button asChild variant="primary">
          <Link href={bookHref()}>Request booking</Link>
        </Button>
        {u?.role === "CLIENT" && (
          <Dialog title={"Ask " + c.user.name.split(" ")[0] + " a question"} trigger={<Button variant="ghost">Ask a question</Button>}>
            <ActionForm action={startEnquiry.bind(null, c.id)}>
              <label>
                Message
                <textarea name="body" required maxLength={3000} placeholder="Ask about dates, packages or travel" />
              </label>
              <Button>Send</Button>
            </ActionForm>
          </Dialog>
        )}
        {u && u.role !== "ADMIN" && u.creator?.id !== c.id && <ReportButton targetType="CREATOR" targetId={c.id} />}
      </div>
      <h2>Portfolio</h2>
      <div className="portfolio-grid">
        {c.portfolio.map((p) => (
          <Dialog
            key={p.id}
            title={p.title}
            trigger={
              <button aria-label={"View " + p.title}>
                <img src={mediaUrl(p.mediaUrl)} alt={p.title} loading="lazy" />
              </button>
            }
          >
            <img src={mediaUrl(p.mediaUrl)} alt={p.title} />
            {u && u.role !== "ADMIN" && u.creator?.id !== c.id && (
              <ReportButton targetType="PORTFOLIO" targetId={p.id} compact />
            )}
          </Dialog>
        ))}
      </div>
      <h2 id="services">Services</h2>
      <div className="grid">
        {c.services.map((s) => (
          <Card key={s.id} className="stack">
            <h3>{s.title}</h3>
            <p>{s.description}</p>
            <strong>{money(s.priceInPaise)}</strong>
            <p>
              {s.durationMinutes} minutes · Delivery in {s.deliveryDays} days
            </p>
            <ul>
              {s.inclusions.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <Button asChild variant="primary">
              <Link href={bookHref(s.id)}>Request booking</Link>
            </Button>
          </Card>
        ))}
      </div>
      <h2>Reviews</h2>
      {c.reviews.length ? (
        c.reviews.map((r) => (
          <Card key={r.id}>
            <strong>
              {r.client.user.name} · {r.rating}/5
            </strong>
            <p>{r.comment}</p>
            {u && u.role !== "ADMIN" && <ReportButton targetType="REVIEW" targetId={r.id} compact />}
          </Card>
        ))
      ) : (
        <p>Reviews appear after completed sessions.</p>
      )}
      <Link className="mobile-book btn primary" href={bookHref()}>
        Request booking
      </Link>
    </main>
  );
}
