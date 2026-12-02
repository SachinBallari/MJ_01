import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import {
  Menu,
  Aperture,
  Clapperboard,
  Scissors,
  PenTool,
  Video,
  Compass,
  CalendarDays,
  CheckCheck,
} from "lucide-react";
import { Sheet } from "@/components/ui/dialog";
import { Brand } from "@/components/shell/AppShell";
import { Button } from "@/components/ui";
import { currentUser } from "@/lib/rbac";
import { home } from "@/lib/identity";
export const categoryIcons = [Aperture, Clapperboard, Scissors, PenTool, Video];
export async function PublicNav() {
  const user = await currentUser();
  const links = [
    ["Find talent", "/find"],
    ["Discover", "/creators"],
    ["How it works", "/how-it-works"],
    ["Pricing", "/pricing"],
  ];
  const nav = links.map(([label, url]) => (
    <Link key={url} href={url}>
      {label}
    </Link>
  ));
  return (
    <header className="public-nav">
      <Brand />
      <nav className="mono">{nav}</nav>
      <div className="nav-account mono">
        {user ? (
          <Button asChild size="sm">
            <Link href={home(user.role, !!user.onboardingCompletedAt)}>
              Dashboard
            </Link>
          </Button>
        ) : (
          <>
            <Link className="sign-link" href="/login">
              Log in
            </Link>
            <Button asChild variant="dark" size="sm">
              <Link href="/signup">Join {APP_NAME}</Link>
            </Button>
          </>
        )}
        <div className="mobile-menu">
          <Sheet
            title={"Explore " + APP_NAME}
            trigger={
              <button className="icon" aria-label="Navigation">
                <Menu />
              </button>
            }
          >
            <nav className="stack">
              {nav}
              <Link href="/login">Log in</Link>
            </nav>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="public-footer">
      <Brand />
      <p>Independent creators. Direct bookings.</p>
      <div className="row">
        <Link href="/creators">Discover</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
export function Steps() {
  return (
    <div className="grid3 steps">
      {(
        [
          [
            Compass,
            "Find your creator",
            "Explore portfolios, services and reviews to find a style that fits.",
          ],
          [
            CalendarDays,
            "Choose a session",
            "Pick a service and an available time. See every fee before you pay.",
          ],
          [
            CheckCheck,
            "Make it happen",
            "Keep project notes, messages and delivery together in your booking.",
          ],
        ] as const
      ).map(([Icon, title, body]) => (
        <article key={title}>
          <Icon size={26} />
          <h3>{title}</h3>
          <p>{body}</p>
        </article>
      ))}
    </div>
  );
}
