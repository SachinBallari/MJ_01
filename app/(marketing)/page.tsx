import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Hero } from "@/components/marketing/hero";
import { categoryIcons, Steps } from "@/components/marketing/public";
import { CreatorCard } from "@/features/creators/components/creator-card";
import { listedCreators } from "@/lib/discovery";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { Button, Card } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [{ categories }, creators, completed, reviews, avg] = await Promise.all([
    settings(),
    listedCreators(),
    db.booking.count({ where: { status: "COMPLETED" } }),
    db.review.findMany({
      where: {
        isHidden: false,
        creator: { status: "APPROVED", user: { status: "ACTIVE" } },
      },
      include: { client: { include: { user: true } } },
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
    db.review.aggregate({ where: { isHidden: false }, _avg: { rating: true } }),
  ]);
  return (
    <main className="marketing-main">
      <Hero />
      <nav className="discipline-strip">
        {categories.map((c, i) => {
          const Icon = categoryIcons[i % categoryIcons.length];
          return (
            <Link href={"/creators?category=" + encodeURIComponent(c)} key={c}>
              <Icon strokeWidth={1.7} />
              {c}
            </Link>
          );
        })}
      </nav>
      <section className="section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">● &nbsp; The directory</div>
            <h2>Featured creators</h2>
          </div>
          <Link className="text-link" href="/creators">
            Explore all creators <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="feature-grid">
          {creators
            .filter((c) => c.featured)
            .slice(0, 4)
            .map((c) => (
              <CreatorCard c={c} key={c.id} />
            ))}
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <h2>How it works</h2>
        </div>
        <Steps />
      </section>
      <section className="section">
        <div className="section-heading">
          <h2>TAGX in numbers</h2>
        </div>
        <div className="bento">
          {[
            [creators.length, "Approved creators"],
            [completed, "Completed bookings"],
            [Number(avg._avg.rating ?? 0).toFixed(1), "Average rating"],
            [new Set(creators.map((c) => c.city)).size, "Cities"],
          ].map(([n, label]) => (
            <Card key={label}>
              <strong>{n}</strong>
              <p>{label}</p>
            </Card>
          ))}
        </div>
      </section>
      {reviews.length > 0 && (
        <section className="section">
          <div className="section-heading">
            <h2>From the booking thread</h2>
          </div>
          <div className="grid3">
            {reviews.map((r) => (
              <Card key={r.id}>
                <p>“{r.comment}”</p>
                <strong>{r.client.user.name}</strong> · {r.rating}/5
              </Card>
            ))}
          </div>
        </section>
      )}
      <section className="creator-band">
        <div>
          <div className="eyebrow">For independent creators</div>
          <h2>Put your work on {APP_NAME}.</h2>
        </div>
        <Button asChild variant="primary">
          <Link href="/signup?role=CREATOR">
            Join as a creator <ArrowUpRight size={17} />
          </Link>
        </Button>
      </section>
    </main>
  );
}
