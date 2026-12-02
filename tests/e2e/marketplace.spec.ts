import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient(),
  run = Date.now().toString(36),
  email = "client-" + run + "@example.test",
  password = "Demo@1234",
  creatorEmail = "studio-" + run + "@example.test",
  handle = "studio-" + run;
let code = "",
  start = "",
  dayNumber = "",
  timeLabel = "";
const admin = process.env.ADMIN_EMAILS!.split(",")[0];
async function login(
  p: Page,
  address: string,
  pass = password,
  isAdmin = false,
) {
  await p.goto(isAdmin ? "/admin/login" : "/login");
  await p.getByLabel("Email", { exact: true }).fill(address);
  await p.getByLabel("Password", { exact: true }).fill(pass);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p).toHaveURL(/\/(client|creator|admin)(\?.*)?$/);
}
async function signup(p: Page, role: "CLIENT" | "CREATOR", address: string) {
  await p.goto("/signup");
  await p.locator('input[value="' + role + '"]').check();
  await p
    .getByLabel("Name", { exact: true })
    .fill(role === "CLIENT" ? "Studio Client" : "Studio Creator " + run);
  await p.getByLabel("Email", { exact: true }).fill(address);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await p.locator('[name="terms"]').check();
  await p.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(p).toHaveURL(/onboarding/);
}
async function book(p: Page) {
  await p.goto("/book/mira-kapoor");
  const days = p.locator(".date-chip:enabled");
  await days.nth(4).click();
  dayNumber = await days.nth(4).innerText();
  const time = p.locator(".booking-form .chip[type=button]:enabled").first();
  timeLabel = await time.innerText();
  await time.click();
  start = await p.locator('[name="start"]').inputValue();
  await p.getByLabel("Phone", { exact: true }).fill("9876543210");
  await p.getByRole("button", { name: "Proceed to pay", exact: true }).click();
  await expect(p).toHaveURL(/checkout\/TX-/);
  const bcode = new URL(p.url()).pathname.split("/")[2];
  await p.getByRole("button", { name: /^Pay ₹/ }).click();
  await p.getByRole("button", { name: "Simulate success" }).click();
  await expect(
    p.getByRole("heading", { name: "Booking confirmed" }),
  ).toBeVisible();
  return bcode;
}
test.describe.configure({ mode: "serial" });
test.afterAll(() => db.$disconnect());
test("client signs up, finishes onboarding, discovers a creator and pays", async ({
  page: p,
}) => {
  await signup(p, "CLIENT", email);
  await p.getByLabel("Phone").fill("9876543210");
  await p.getByLabel("City").fill("Pune");
  await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Photographer", { exact: true }).check();
  await p.getByRole("button", { name: "Finish setup" }).click();
  await expect(p.getByRole("heading", { name: "Hi, Studio" })).toBeVisible();
  await p.getByRole("link", { name: "Find a creator" }).first().click();
  await p.getByLabel("Search", { exact: true }).fill("Mira");
  await p.getByRole("button", { name: "Apply filters" }).click();
  await p.getByRole("link", { name: "Mira Kapoor", exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mira Kapoor" })).toBeVisible();
  code = await book(p);
  await p.getByRole("link", { name: "Go to my booking" }).click();
  await expect(p.locator(".s-confirmed").first()).toBeVisible();
  await p
    .getByLabel("Message", { exact: true })
    .fill("Looking forward to our session.");
  await p.getByRole("button", { name: "Send message" }).click();
  await expect(p.getByText("Looking forward to our session.")).toBeVisible();
});
test("a second client cannot select the reserved slot or read the booking", async ({
  page: p,
}) => {
  await login(p, "client@demo.app");
  await p.goto("/book/mira-kapoor");
  await p
    .locator(".date-chip")
    .filter({ hasText: dayNumber.trim().split(/\s+/).at(-1) })
    .first()
    .click();
  await expect(
    p.getByRole("button", { name: timeLabel, exact: true }),
  ).toHaveCount(0);
  expect(
    await db.booking.count({
      where: { code, startAt: new Date(start), status: "CONFIRMED" },
    }),
  ).toBe(1);
  await p.goto("/client/bookings/" + code);
  await expect(
    p.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
test("creator onboarding resumes and approval opens a public listing", async ({
  page: p,
  browser,
}) => {
  await signup(p, "CREATOR", creatorEmail);
  await p.getByLabel("Public handle").fill(handle);
  await p.getByLabel("Headline").fill("Independent test photographer");
  await p.getByLabel("City").fill("Pune");
  await p
    .getByLabel("Bio", { exact: true })
    .fill("Editorial portraits and creative studio sessions.");
  await p.getByLabel("Languages").fill("English, Hindi");
  await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByLabel("Photographer", { exact: true }).check();
  await p.getByLabel("Skills").fill("Portraits, Lighting");
  await p.getByRole("button", { name: "Save and continue" }).click();
  await expect(
    p.getByRole("heading", { name: "Portfolio", exact: true }),
  ).toBeVisible();
  await p.reload();
  for (let i = 0; i < 3; i++) {
    await p.getByRole("button", { name: "Add image" }).click();
    await p
      .getByLabel("Project title")
      .nth(i)
      .fill("Project " + i);
    await p
      .getByLabel("Image URL", { exact: true })
      .nth(i)
      .fill("https://picsum.photos/seed/tagx-0-" + i + "/800/600");
  }
  await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByRole("button", { name: "Add service" }).click();
  await p.getByLabel("Service title").fill("Studio portraits");
  await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByRole("switch", { name: "Monday" }).check();
  await p.getByLabel("UPI ID").fill("demo@upi");
  await p.getByRole("button", { name: "Submit for review" }).click();
  await expect(p.getByRole("heading", { name: "Under review" })).toBeVisible();
  const a = await browser.newPage();
  await login(a, admin, process.env.ADMIN_SEED_PASSWORD!, true);
  await a.goto("/admin/creators?q=" + handle);
  await a.getByRole("button", { name: "View profile" }).click();
  await a.getByRole("button", { name: "Approve", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await db.creatorProfile.findUnique({ where: { handle } }))?.status,
    )
    .toBe("APPROVED");
  await a.close();
  await p.goto("/creators?q=" + handle.replace("studio-", ""));
  await expect(
    p.getByRole("link", { name: "Studio Creator " + run, exact: true }),
  ).toBeVisible();
});
test("delivery, acceptance, review and payout settle the same booking", async ({
  page: p,
  browser,
}) => {
  await login(p, "creator@demo.app");
  await p.goto("/creator/bookings/" + code);
  await p.getByRole("button", { name: "Start session", exact: true }).click();
  await p.getByRole("button", { name: "Mark delivered", exact: true }).click();
  await expect(p.locator(".s-delivered").first()).toBeVisible();
  const c = await browser.newPage();
  await login(c, email);
  await c.goto("/client/bookings/" + code);
  await c.getByRole("button", { name: "Accept delivery", exact: true }).click();
  await c
    .getByLabel("Comment")
    .fill("Beautiful session and excellent delivery.");
  await c.getByRole("button", { name: "Leave review" }).click();
  await expect(c.getByText(/5\/5 · Beautiful session/)).toBeVisible();
  await c.close();
  const a = await browser.newPage();
  await login(a, admin, process.env.ADMIN_SEED_PASSWORD!, true);
  await a.goto("/admin/payouts");
  const row = a
    .locator("div.between")
    .filter({ has: a.locator("span", { hasText: code }) });
  await row.getByLabel("Payment reference").fill("TEST-" + run);
  await row.getByRole("button", { name: "Mark as paid" }).click();
  await expect(row.locator(".s-paid")).toBeVisible();
  await a.close();
});
test("enforces role boundaries and rejects an admin signup value", async ({
  page: p,
  browser,
}) => {
  await login(p, email);
  await p.goto("/admin");
  await expect(p).toHaveURL(/admin\/login$/);
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(password);
  await p.getByRole("button", { name: "Sign in" }).click();
  await expect(p.getByText("Invalid credentials")).toBeVisible();
  await p.goto("/creator");
  await expect(p).toHaveURL(/\/client$/);
  const c = await browser.newPage();
  await login(c, "creator@demo.app");
  await c.goto("/admin");
  await expect(c).toHaveURL(/admin\/login$/);
  await c.close();
  await p.goto("/signup");
  await p.getByLabel("Name", { exact: true }).fill("Invalid role");
  await p.getByLabel("Email").fill("invalid-" + run + "@example.test");
  await p.getByLabel("Password", { exact: true }).fill(password);
  await p.locator('[name="terms"]').check();
  await p
    .locator('[name="role"]:checked')
    .evaluate((el: HTMLInputElement) => (el.value = "ADMIN"));
  await p.getByRole("button", { name: "Create account" }).click();
  await expect(
    p.getByRole("alert").filter({ hasText: /Invalid enum/ }),
  ).toBeVisible();
  expect(
    await db.user.count({
      where: { email: "invalid-" + run + "@example.test" },
    }),
  ).toBe(0);
});
test("eligible client cancellation refunds and releases the slot", async ({
  page: p,
}) => {
  await login(p, email);
  const other = await book(p);
  await p.goto("/client/bookings/" + other);
  await expect(
    p.getByText("This cancellation gives the client a full refund."),
  ).toBeVisible();
  await p.getByRole("button", { name: "Cancel booking", exact: true }).click();
  await expect(p.locator(".s-refunded").first()).toBeVisible();
  const record = await db.payment.findFirst({
    where: { booking: { code: other } },
  });
  expect(record?.status).toBe("REFUNDED");
  await p.goto("/book/mira-kapoor");
  await p.locator(".date-chip:enabled").nth(4).click();
  await expect(
    p.getByRole("button", { name: timeLabel, exact: true }),
  ).toBeVisible();
});
