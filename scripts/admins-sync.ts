import "./load-env";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_ADMIN_EMAILS, parseAdminEmails } from "../lib/admins";
import { syncAdmins } from "../lib/admins-sync";

const db = new PrismaClient();
const allowlist = parseAdminEmails(
  process.env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAILS.join(","),
);
syncAdmins(db, allowlist, process.env.ADMIN_SEED_PASSWORD ?? "")
  .then((plan) => {
    console.log(
      `Admins synced: ${plan.create.length} created, ${plan.promote.length} converted, ` +
        `${plan.refresh.length} refreshed, ${plan.keepPassword.length} kept their own password, ` +
        `${plan.demote.length} demoted to client.`,
    );
    for (const d of plan.demote) console.log("  demoted:", d.email);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
