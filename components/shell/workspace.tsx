import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "./AppShell";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { logout } from "@/features/auth/actions";
import { BellMenu } from "./bell";
import { Button } from "@/components/ui";
import type { Role } from "@prisma/client";
import { kickSync } from "@/lib/sheets/worker";
const menus: Record<Role, NavItem["label"][]> = {
  CLIENT: ["Overview", "Shortlist", "Messages", "Notifications", "Settings"],
  CREATOR: [
    "Overview",
    "Messages",
    "Services",
    "Availability",
    "Portfolio",
    "Earnings",
    "Reviews",
    "Profile",
    "Settings",
  ],
  ADMIN: [
    "Overview",
    "Creators",
    "Clients",
    "Bookings",
    "Payments",
    "Payouts",
    "Reviews",
    "Data sync",
    "Settings",
    "Audit log",
  ],
};
export async function Workspace({
  role,
  section = "",
  children,
}: {
  role: Role;
  section?: string;
  children: React.ReactNode;
}) {
  const u = await requireRole(role);
  if (role === "ADMIN") kickSync();
  if (role !== "ADMIN" && !u.onboardingCompletedAt)
    redirect("/onboarding/" + role.toLowerCase());
  const root = "/" + role.toLowerCase(),
    items = menus[role].map((label) => ({
      label,
      href:
        root +
        (label === "Overview"
          ? ""
          : "/" + label.toLowerCase().replace(" ", "-")),
    }));
  const [rows, count] = await Promise.all([
    db.notification.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, href: true, readAt: true },
    }),
    db.notification.count({ where: { userId: u.id, readAt: null } }),
  ]);
  return (
    <AppShell
      name={u.name}
      avatar={u.avatarUrl}
      title={
        role === "ADMIN"
          ? "Admin console"
          : role === "CLIENT"
            ? "Client workspace"
            : "Creator studio"
      }
      active={root + (section ? "/" + section : "")}
      items={items}
      bell={<BellMenu initial={rows} unread={count} />}
      signout={
        <form action={logout}>
          <Button variant="ghost" size="sm">
            {role === "ADMIN" ? "Signed in as admin · " : ""}Sign out
          </Button>
        </form>
      }
    >
      {children}
    </AppShell>
  );
}
