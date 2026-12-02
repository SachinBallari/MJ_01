import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import {
  ArrowUpRight,
  Aperture,
  Camera,
  Clapperboard,
  Focus,
} from "lucide-react";
import { Button } from "@/components/ui";
const shots = [
  {
    file: "concrete-geometry",
    alt: "Sculptural concrete balconies framing a blue sky",
    category: "Graphic / UI Designer",
    name: "Form studies",
    icon: Focus,
  },
  {
    file: "golden-hour-portrait",
    alt: "Editorial portrait in warm evening light",
    category: "Photographer",
    name: "Golden hour",
    icon: Camera,
  },
  {
    file: "stage-spotlights",
    alt: "A musician silhouetted against stage lights",
    category: "Videographer",
    name: "After the encore",
    icon: Clapperboard,
  },
  {
    file: "dolomite-light",
    alt: "Evening light across the Dolomites",
    category: "Photographer",
    name: "Field notes",
    icon: Aperture,
  },
];
export function Hero() {
  return (
    <section className="hero">
      <div className="clouds" />
      <div className="hero-copy">
        <div className="hero-kicker mono">
          <span />
          The creator marketplace
        </div>
        <h1>
          Find, compare and book verified creative talent.
        </h1>
        <p>
          Portfolio-first discovery for photographers, filmmakers, artists, DJs and more, matched to your event, budget, date and city.
        </p>
        <div className="hero-actions">
          <Button variant="ghost" asChild>
            <Link href="/creators">Browse creators</Link>
          </Button>
          <Button variant="primary" asChild>
            <Link href="/find">
              Find talent for your event{" "}
              <span className="arrow-disc">
                <ArrowUpRight size={15} />
              </span>
            </Link>
          </Button>
        </div>
      </div>
      <div className="film-row">
        {shots.map(({ file, alt, category, name, icon: Icon }, i) => (
          <Link
            key={file}
            href={"/creators?category=" + category}
            className={"film f" + i}
          >
            <img
              fetchPriority={i === 1 ? "high" : "auto"}
              src={"/images/" + file + ".jpg"}
              alt={alt}
            />
            <span className="film-type mono">
              <Icon size={12} />
              {category}
            </span>
            <div className="film-caption">
              <span>{name}</span>
              <ArrowUpRight size={15} />
            </div>
          </Link>
        ))}
      </div>
      <div className="hero-index mono">
        Portfolio selections <span> / </span> {APP_NAME}
      </div>
    </section>
  );
}
