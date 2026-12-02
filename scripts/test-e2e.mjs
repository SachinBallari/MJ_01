import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { parse } from "dotenv";
const file =
  process.env.TAGX_TEST_ENV ??
  (fs.existsSync(".env.test") ? ".env.test" : ".local/test.env");
if (!fs.existsSync(file))
  throw Error(
    "Create .env.test with a separate test database and the variables from .env.example.",
  );
const cfg = parse(fs.readFileSync(file));
for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
  if (!cfg[key] || !new URL(cfg[key]).pathname.endsWith("_test"))
    throw Error("The e2e database name must end in _test.");
}
const env = {
  ...process.env,
  ...cfg,
  PAYMENTS_MODE: "mock",
  AUTH_URL: "http://localhost:3100",
  NEXT_PUBLIC_SHOW_DS: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  RESEND_API_KEY: "",
  BLOB_READ_WRITE_TOKEN: "",
};
function run(args) {
  const r = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
    env,
    stdio: "inherit",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
run(["build"]);
run(["db:seed"]);
run(["exec", "playwright", "test", ...process.argv.slice(2)]);
