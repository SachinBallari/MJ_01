"use client";
import { Button } from "@/components/ui";
export function Print() {
  return (
    <Button className="no-print" onClick={() => window.print()}>
      Print receipt
    </Button>
  );
}
