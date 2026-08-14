import { expect, test } from "@playwright/test";

test("administrator can open the dashboard", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Email").fill(process.env.ADMIN_EMAIL);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.locator("#current-user")).toHaveText(
    process.env.ADMIN_EMAIL,
  );
});
