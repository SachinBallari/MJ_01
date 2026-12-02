import { env } from "@/lib/env";
import { processSyncJobs } from "@/lib/sheets/worker";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== "Bearer " + env.CRON_SECRET)
    return new Response("Unauthorized", { status: 401 });
  return Response.json(await processSyncJobs(2000));
}
