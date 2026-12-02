"use client";
import * as Base from "@radix-ui/react-dialog";
import { X } from "lucide-react";
export function Dialog({
  title,
  trigger,
  children,
  sheet = false,
}: {
  title: string;
  trigger: React.ReactNode;
  children: React.ReactNode;
  sheet?: boolean;
}) {
  return (
    <Base.Root>
      <Base.Trigger asChild>{trigger}</Base.Trigger>
      <Base.Portal>
        <Base.Overlay className="overlay" />
        <Base.Content
          className={sheet ? "dialog sheet" : "dialog"}
          aria-describedby={undefined}
        >
          <div className="between">
            <Base.Title>{title}</Base.Title>
            <Base.Close className="icon" aria-label="Close">
              <X />
            </Base.Close>
          </div>
          {children}
        </Base.Content>
      </Base.Portal>
    </Base.Root>
  );
}
export function Sheet(props: Omit<Parameters<typeof Dialog>[0], "sheet">) {
  return <Dialog {...props} sheet />;
}
