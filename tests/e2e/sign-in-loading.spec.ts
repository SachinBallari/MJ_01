import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("sign-in forms keep credentials out of URLs before JavaScript loads", async ({ page }) => {
  for (const path of ["/login", "/admin/login"]) {
    await page.goto(path);
    const form = page.locator("form").filter({ has: page.getByLabel("Password", { exact: true }) });
    await expect(form).toHaveAttribute("method", "post");
    await expect(form.getByRole("button", { name: "Sign in" })).toBeDisabled();
  }
});
