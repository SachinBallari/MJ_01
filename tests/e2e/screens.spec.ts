import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
test.afterAll(() => db.$disconnect());
async function enter(page: Page, role: "CLIENT" | "CREATOR" | "ADMIN") {
  await page.goto(role === "ADMIN" ? "/admin/login" : "/login");
  await page
    .getByLabel("Email", { exact: true })
    .fill(
      role === "ADMIN"
        ? process.env.ADMIN_EMAILS!.split(",")[0]
        : role.toLowerCase() + "@demo.app",
    );
  await page
    .getByLabel("Password", { exact: true })
    .fill(role === "ADMIN" ? process.env.ADMIN_SEED_PASSWORD! : "Demo@1234");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/" + role.toLowerCase() + "$"));
}
async function check(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "load" });
  expect(response?.status(), path).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Unable to load this page" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toHaveCount(0);
  await expect(page.locator("h1").first()).toBeVisible();
}
async function shot(page: Page, name: string) {
  if (process.env.TAGX_SCREENSHOTS !== "1") return;
  await mkdir("docs/screenshots", { recursive: true });
  await page.screenshot({ path: "docs/screenshots/" + name + ".png" });
}
test("public screens, discovery, lightbox, metadata and responsive homepage", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of [
    "/",
    "/creators",
    "/creators/mira-kapoor",
    "/how-it-works",
    "/pricing",
    "/terms",
    "/privacy",
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password/example",
    "/admin/login",
    "/design-system",
  ])
    await check(page, path);
  await page.goto("/creators/mira-kapoor");
  await page
    .getByRole("button", { name: "View Light studies", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/creators?category=Photographer&week=on");
  await expect(
    page.getByRole("link", { name: "Mira Kapoor", exact: true }),
  ).toBeVisible();
  for (const size of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width: size, height: 900 });
    await check(page, "/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(size);
  }
  await shot(page, "home");
  const img = await page
    .locator('meta[property="og:image"]')
    .first()
    .getAttribute("content");
  expect(img).toBeTruthy();
  const og = await page.request.get(new URL(img!).pathname);
  expect(og.headers()["content-type"]).toContain("image/png");
  expect(og.status()).toBe(200);
  expect((await page.request.get("/robots.txt")).status()).toBe(200);
  expect((await page.request.get("/sitemap.xml")).status()).toBe(200);
  expect(errors).toEqual([]);
});
for (const role of ["CLIENT", "CREATOR", "ADMIN"] as const)
  test(
    role + " workspace pages, ownership and responsive layout",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await enter(page, role);
      const root = "/" + role.toLowerCase();
      const sections = {
        CLIENT: ["", "/saved", "/settings", "/notifications"],
        CREATOR: [
          "",
          "/services",
          "/portfolio",
          "/availability",
          "/earnings",
          "/reviews",
          "/profile",
          "/settings",
        ],
        ADMIN: [
          "",
          "/creators",
          "/clients",
          "/bookings",
          "/payments",
          "/payouts",
          "/reviews",
          "/settings",
          "/settings/security",
          "/audit-log",
        ],
      };
      for (const section of sections[role]) await check(page, root + section);
      const detail = await db.booking.findFirstOrThrow({
        where: {
          code: { startsWith: "TX-DEMO" },
          ...(role === "CLIENT"
            ? { client: { user: { email: "client@demo.app" } } }
            : role === "CREATOR"
              ? { creator: { user: { email: "creator@demo.app" } } }
              : {}),
        },
      });
      await check(page, root + "/bookings/" + detail.code);
      await page.goto(root + "/bookings/" + detail.code + "/receipt");
      await expect(
        page.getByRole("button", { name: "Print receipt" }),
      ).toBeVisible();
      if (role === "ADMIN")
        for (const kind of ["payments", "payouts"]) {
          const csv = await page.request.get("/api/admin/export/" + kind);
          expect(csv.headers()["content-type"]).toContain("text/csv");
        }
      for (const width of [375, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await check(page, root);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          root + " at " + width,
        ).toBeLessThanOrEqual(width);
        if (role === "CLIENT") {
          await check(page, "/book/mira-kapoor");
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
        }
      }
      if (role === "CREATOR") await shot(page, "studio");
      if (role === "CLIENT") await shot(page, "booking");
      expect(errors).toEqual([]);
    },
  );
