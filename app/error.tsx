"use client";
import { Card, Button } from "@/components/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="narrow">
      <Card className="stack">
        <h2>Unable to load this page</h2>
        <p>Try loading your workspace again.</p>
        <Button onClick={reset}>Try again</Button>
      </Card>
    </main>
  );
}
