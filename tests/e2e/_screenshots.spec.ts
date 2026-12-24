import { test, expect } from "@playwright/test";

// Not part of the regular suite's assertions — run manually to refresh the
// screenshots embedded in README.md:
//   npx playwright test tests/e2e/_screenshots.spec.ts
const NAV_TIMEOUT = 20_000;

test("capture README screenshots", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 840 });

  await page.goto("/");
  await page.screenshot({ path: "docs/screenshots/landing.png" });

  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@beacon.dev");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: NAV_TIMEOUT });
  await page.screenshot({ path: "docs/screenshots/dashboard.png" });

  await page.locator("main").getByText("Growth Experiments").click();
  await expect(page).toHaveURL(/\/projects\//, { timeout: NAV_TIMEOUT });
  await expect(page.getByRole("heading", { name: "Growth Experiments", level: 1 })).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/project-flags.png" });

  await page.getByTestId("flag-row-checkout-redesign").click();
  await expect(page).toHaveURL(/\/flags\//, { timeout: NAV_TIMEOUT });
  await expect(page.getByRole("heading", { name: "Checkout redesign", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Evaluate" }).click();
  await expect(page.getByText(/Reason:/)).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/rule-builder.png", fullPage: true });

  await page.goBack();
  await page.getByRole("tab", { name: "Experiments" }).click();
  await page.getByText("Pricing page signup lift test").click();
  await expect(page).toHaveURL(/\/experiments\//, { timeout: NAV_TIMEOUT });
  await expect(page.getByText("Sample Ratio Mismatch detected", { exact: true })).toBeVisible({ timeout: NAV_TIMEOUT });
  await page.screenshot({ path: "docs/screenshots/experiment-srm.png", fullPage: true });

  await page.goto("/dashboard");
  await page.locator("main").getByText("Growth Experiments").click();
  await expect(page).toHaveURL(/\/projects\//, { timeout: NAV_TIMEOUT });
  await page.getByRole("tab", { name: "Experiments" }).click();
  await page.getByText("Checkout redesign lift test").click();
  await expect(page).toHaveURL(/\/experiments\//, { timeout: NAV_TIMEOUT });
  await expect(page.getByText("control", { exact: true })).toBeVisible({ timeout: NAV_TIMEOUT });
  await page.screenshot({ path: "docs/screenshots/experiment-clean-win.png", fullPage: true });
});
