import Link from "next/link";
import { Avatar, Card } from "@/components/ui";
import { money } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { shortlist } from "@/features/matching/actions";
import type { ResultItem } from "@/lib/matching/search";

export function ResultCard({
  r,
  position,
  query,
  label,
  matchEventId,
  saved,
  canShortlist,
}: {
  r: ResultItem;
  position: number;
  query: string;
  label: string;
  matchEventId: string | null;
  saved: boolean;
  canShortlist: boolean;
}) {
  const c = r.creator;
  const href =
    "/creators/" + c.handle + "?" + query + (matchEventId ? "&me=" + matchEventId + "&pos=" + position : "");
  const thumbs = c.portfolio.filter((p) => p.mediaType === "IMAGE").slice(0, 3);
  return (
    <Card className="person result-card">
      <div className="between">
        <div className="row">
          <Avatar name={c.user.name} src={c.user.avatarUrl} size={54} />
          <span className="match" aria-label={r.matchPercent + "% match"}>
            {r.matchPercent}% match
          </span>
        </div>
        {c.idVerifiedAt && <span className="badge s-approved">Verified</span>}
      </div>
      <h3>
        <Link href={href}>{c.user.name}</Link>
      </h3>
      <p>
        {c.headline || r.styles.slice(0, 2).join(", ")} · {c.city}
      </p>
      {thumbs.length > 0 && (
        <div className="result-thumbs">
          {thumbs.map((p) => (
            <img key={p.id} src={mediaUrl(p.mediaUrl)} alt={p.title} loading="lazy" />
          ))}
        </div>
      )}
      <ul className="reasons" aria-label="Why this match">
        {r.reasons.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <div className="between">
        <span className="meter" aria-label={`Rated ${c.ratingAvg.toFixed(1)} out of 5 from ${c.ratingCount} reviews`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-on={n <= Math.round(c.ratingAvg)} />
          ))}
        </span>
        {r.price !== null && (
          <p className="price">
            From <b>{money(Math.round(r.price * 100))}</b>
          </p>
        )}
      </div>
      <div className="between result-actions">
        <label className="row compare-check">
          <input type="checkbox" name="ids" value={c.id} /> Compare
        </label>
        {canShortlist ? (
          <button
            className={"icon" + (saved ? " active" : "")}
            formAction={shortlist.bind(null, c.id, { query, label, matchEventId })}
            aria-pressed={saved}
            aria-label={(saved ? "Remove " : "Shortlist ") + c.user.name}
          >
            <Heart filled={saved} />
          </button>
        ) : (
          <Link className="icon" href={"/login?callbackUrl=" + encodeURIComponent("/find/results?" + query)} aria-label={"Sign in to shortlist " + c.user.name}>
            <Heart filled={false} />
          </Link>
        )}
      </div>
    </Card>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
      <path d="M12 21s-7-4.4-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z" />
    </svg>
  );
}
