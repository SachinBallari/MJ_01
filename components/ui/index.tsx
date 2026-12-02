import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import { Slot } from "@radix-ui/react-slot";
import { ArrowUpRight, CalendarDays, Layers3 } from "lucide-react";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
type Variant = "primary" | "dark" | "ghost" | "danger";
export function Button({
  variant = "dark",
  size = "md",
  asChild = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={`btn ${variant} ${size} ${className}`} {...props} />;
}
export function Card({
  variant = "",
  className = "",
  ...props
}: HTMLAttributes<HTMLElement> & { variant?: "" | "highlight" | "dark" }) {
  return <section className={`card ${variant} ${className}`} {...props} />;
}
export function SummaryPanel({ children }: { children: ReactNode }) {
  return (
    <Card variant="dark" className="summary">
      {children}
    </Card>
  );
}
export function Chip({
  selected = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`chip ${selected ? "selected" : ""}`}
      {...props}
    />
  );
}
export const FilterPill = Chip;
export function Tabs({ children }: { children: ReactNode }) {
  return <div className="tabs">{children}</div>;
}
export function Avatar({
  src,
  name,
  size = 44,
}: {
  src?: string | null;
  name: string;
  size?: number;
}) {
  return src ? (
    <img
      src={mediaUrl(src)}
      width={size}
      height={size}
      className="avatar"
      alt={name}
    />
  ) : (
    <span
      className="avatar initials"
      aria-label={name}
      style={{ width: size, height: size }}
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
export function AvatarStack({ children }: { children: ReactNode }) {
  return <div className="avatar-stack">{children}</div>;
}
export function StatTile({
  value,
  label,
  delta,
}: {
  value: string | number;
  label: string;
  delta?: number;
}) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span>{label}</span>
      {delta !== undefined && (
        <small className={delta < 0 ? "negative" : "positive"}>
          {delta < 0 ? "↓" : "↑"} {Math.abs(delta)}
        </small>
      )}
    </div>
  );
}
export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`badge s-${status.toLowerCase()}`}>
      {status.toLowerCase().replaceAll("_", " ")}
    </span>
  );
}
export const Badge = StatusPill;
export function PersonCard({
  name,
  subtitle,
  avatar,
  href,
  tags,
  rating = 0,
  price,
}: {
  name: string;
  subtitle: string;
  avatar?: string | null;
  href: string;
  tags: string[];
  rating?: number;
  price?: string;
}) {
  return (
    <Card className="person">
      <div className="between">
        <Avatar name={name} src={avatar} size={54} />
        <Link href={href} aria-label={`View ${name}`} className="icon">
          <ArrowUpRight />
        </Link>
      </div>
      <h3>
        <Link href={href}>{name}</Link>
      </h3>
      <p>{subtitle}</p>
      <div className="between">
        <div className="row">
          {tags.slice(0, 2).map((t) => (
            <small className="tag" key={t}>
              {t}
            </small>
          ))}
        </div>
        <span className="meter" aria-label={`${rating} out of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-on={n <= Math.round(rating)} />
          ))}
        </span>
      </div>
      {price && (
        <p className="price">
          From <b>{price}</b>
        </p>
      )}
    </Card>
  );
}
export function BookingCard({
  title,
  name,
  avatar,
  role,
  date,
  status,
  href,
  highlight = false,
  children,
}: {
  title: string;
  name: string;
  avatar?: string | null;
  role?: string;
  date: string;
  status: string;
  href: string;
  highlight?: boolean;
  children?: ReactNode;
}) {
  return (
    <Card variant={highlight ? "highlight" : ""} className="booking-card">
      <div className="between">
        <div className="booking-person">
          <Avatar name={name} src={avatar} size={38} />
          <span>
            <b>{name}</b>
            {role && <small>{role}</small>}
          </span>
        </div>
        <Link className="icon" href={href} aria-label={`Open ${title}`}>
          <ArrowUpRight />
        </Link>
      </div>
      <h3>{title}</h3>
      <p className="booking-date">
        <CalendarDays size={15} />
        <span>{date}</span>
      </p>
      <StatusPill status={status} />
      {children}
    </Card>
  );
}
export function DateChip({
  day,
  date,
  selected,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  day: string;
  date: string;
  selected?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      className={`date-chip ${selected ? "chosen" : ""}`}
      {...props}
    >
      <small>{day}</small>
      <strong>{date}</strong>
    </button>
  );
}
export function TimeChip({
  selected,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      className={`chip ${selected ? "chosen" : ""}`}
      {...props}
    />
  );
}
export function Toggle(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="toggle" type="checkbox" role="switch" {...props} />;
}
export function Checkbox(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="checkbox" {...props} />;
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} />;
}
export function Textarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return <textarea {...props} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} />;
}
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card className="empty">
      <Layers3 />
      <h3>{title}</h3>
      {children}
    </Card>
  );
}
export function Skeleton() {
  return <div className="skeleton" aria-label="Loading" role="status" />;
}
