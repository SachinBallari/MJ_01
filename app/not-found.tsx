import Link from "next/link";
import { Card } from "@/components/ui";
export default function Page() {
  return (
    <main className="narrow">
      <Card className="stack">
        <h1>Page not found</h1>
        <p>This page is unavailable.</p>
        <Link className="btn dark" href="/creators">
          Explore creators
        </Link>
      </Card>
    </main>
  );
}
