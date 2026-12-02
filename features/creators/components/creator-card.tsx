import { Entrance } from "@/components/marketing/entrance";
import { PersonCard } from "@/components/ui";
import type { ListedCreator } from "@/lib/discovery";
import { money } from "@/lib/format";
export function CreatorCard({ c }: { c: ListedCreator }) {
  return (
    <Entrance>
      <PersonCard
        name={c.user.name}
        subtitle={c.headline + " · " + c.city}
        avatar={c.user.avatarUrl}
        href={"/creators/" + c.handle}
        tags={c.categories}
        rating={c.ratingAvg}
        price={c.services[0] ? money(c.services[0].priceInPaise) : undefined}
      />
    </Entrance>
  );
}
