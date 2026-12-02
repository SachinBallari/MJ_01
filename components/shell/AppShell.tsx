import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import {
  LayoutDashboard,
  CalendarDays,
  Wallet,
  Bell,
  Settings,
  Users,
  Camera,
  Heart,
  BriefcaseBusiness,
  Menu,
  Search,
  ClipboardList,
  Star,
  ShieldCheck,
  LogOut,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { Avatar } from "@/components/ui";
import { Sheet } from "@/components/ui/dialog";
const icons = {
  Overview: LayoutDashboard,
  Bookings: CalendarDays,
  Earnings: Wallet,
  Payouts: Wallet,
  Payments: Wallet,
  Notifications: Bell,
  Settings: Settings,
  Security: ShieldCheck,
  Creators: Camera,
  Clients: Users,
  Services: BriefcaseBusiness,
  Availability: CalendarDays,
  Portfolio: Camera,
  Saved: Heart,
  Shortlist: Heart,
  Reviews: Star,
  Profile: Users,
  "Audit log": ClipboardList,
  Messages: MessageSquare,
  "Data sync": RefreshCw,
};
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label={APP_NAME + " home"}>
      <span className="brandmark">
        <i />
        <i />
        <i />
      </span>
      {APP_NAME}<span className="brand-period">.</span>
    </Link>
  );
}
export type NavItem = { label: keyof typeof icons; href: string };
export function AppShell({
  name,
  avatar,
  title,
  items,
  active,
  children,
  bell,
  signout,
}: {
  name: string;
  avatar?: string | null;
  title: string;
  items: NavItem[];
  active: string;
  children: React.ReactNode;
  bell?: React.ReactNode;
  signout?: React.ReactNode;
}) {
  const nav = items.map(({ label, href }) => {
    const Icon = icons[label];
    return (
      <Link
        href={href}
        key={href}
        title={label}
        aria-current={active === href ? "page" : undefined}
      >
        <Icon size={20} />
        <span>{label}</span>
      </Link>
    );
  });
  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <span className="workspace-label">{title}</span>
        <form
          className="shell-search"
          action={title === "Admin console" ? "/admin/bookings" : "/creators"}
        >
          <Search size={16} />
          <input aria-label="Search" name="q" placeholder="Search" />
        </form>
        {bell}
        <Avatar name={name} src={avatar} />
        {signout}
      </header>
      <aside className="rail">{nav}</aside>
      <main className="shell-main">{children}</main>
      <nav className="bottom-nav">
        {nav.slice(0, 3)}
        <Sheet
          title="Workspace menu"
          trigger={
            <button aria-label="Open menu">
              <Menu />
            </button>
          }
        >
          <div className="sheet-nav">
            {nav}
            {signout}
          </div>
        </Sheet>
      </nav>
    </div>
  );
}
export function SignoutIcon() {
  return <LogOut size={16} />;
}
