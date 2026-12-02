// Normalises stored phone numbers to E.164 (default country IN).
// Non-destructive: numbers that cannot be parsed are left as they are and
// reported; those users are asked to add a valid number in Settings.
// Usage: pnpm phones:migrate [--dry-run]
import "./load-env";
import { PrismaClient } from "@prisma/client";
import { normaliseLegacyPhone } from "../lib/validation/phone";

const db = new PrismaClient();
const dry = process.argv.includes("--dry-run");

async function main() {
  let fixed = 0,
    ok = 0;
  const invalid: string[] = [];
  const users = await db.user.findMany({
    where: { phone: { not: null } },
    select: { id: true, email: true, phone: true, phoneCountry: true },
  });
  for (const u of users) {
    const r = normaliseLegacyPhone(u.phone);
    if (!r) {
      invalid.push(u.email);
      continue;
    }
    if (r.phone === u.phone && r.phoneCountry === u.phoneCountry) {
      ok++;
      continue;
    }
    fixed++;
    if (!dry) await db.user.update({ where: { id: u.id }, data: { phone: r.phone, phoneCountry: r.phoneCountry } });
  }
  let bookings = 0;
  const rows = await db.booking.findMany({
    where: { contactPhone: { not: null } },
    select: { id: true, contactPhone: true },
  });
  for (const b of rows) {
    const r = normaliseLegacyPhone(b.contactPhone);
    if (r && r.phone !== b.contactPhone) {
      bookings++;
      if (!dry) await db.booking.update({ where: { id: b.id }, data: { contactPhone: r.phone } });
    }
  }
  console.log(
    `${dry ? "[dry run] " : ""}users: ${ok} already valid, ${fixed} normalised, ${invalid.length} invalid; bookings normalised: ${bookings}`,
  );
  if (invalid.length) console.log("Invalid (left unchanged, prompted in Settings):", invalid.join(", "));
}
main().finally(() => db.$disconnect());
