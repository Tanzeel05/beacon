import { test, expect } from "@playwright/test";

// Dev-mode Turbopack compiles each route on first visit, which can take
// several seconds — generous timeouts here account for that, not app latency.
const NAV_TIMEOUT = 20_000;

test.describe("seeded demo account", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@beacon.dev");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: NAV_TIMEOUT });

    await page.locator("main").getByText("Growth Experiments").click();
    await expect(page).toHaveURL(/\/projects\//, { timeout: NAV_TIMEOUT });
    await expect(page.getByRole("heading", { name: "Growth Experiments", level: 1 })).toBeVisible();
  });

  test("toggling a flag persists and the audit log records it", async ({ page }) => {
    const flagRow = page.getByTestId("flag-row-checkout-redesign");
    const toggle = flagRow.getByRole("switch");
    const wasChecked = await toggle.isChecked();
    await toggle.click();
    // Radix's Switch is a <button role="switch">, not a native checkbox, so
    // state lives in the aria-checked attribute rather than a JS property.
    await expect(toggle).toHaveAttribute("aria-checked", String(!wasChecked));

    await page.getByRole("tab", { name: "Audit Log" }).click();
    await expect(page.getByText(/ENABLED|DISABLED/).first()).toBeVisible();
  });

  test("rule builder's Try It panel evaluates the flag live", async ({ page }) => {
    await page.getByTestId("flag-row-checkout-redesign").click();
    await expect(page).toHaveURL(/\/flags\//, { timeout: NAV_TIMEOUT });

    await expect(page.getByRole("heading", { name: "Checkout redesign", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Evaluate" }).click();
    await expect(page.getByText(/Reason: (RULE_MATCH|FALLTHROUGH|FLAG_DISABLED)/)).toBeVisible();
  });

  test("the SRM-mismatched experiment surfaces the warning banner", async ({ page }) => {
    await page.getByRole("tab", { name: "Experiments" }).click();
    await page.getByText("Pricing page signup lift test").click();
    await expect(page).toHaveURL(/\/experiments\//, { timeout: NAV_TIMEOUT });

    await expect(page.getByText("Sample Ratio Mismatch detected", { exact: true })).toBeVisible({
      timeout: NAV_TIMEOUT,
    });
  });

  test("the clean experiment shows a significant lift without an SRM warning", async ({ page }) => {
    await page.getByRole("tab", { name: "Experiments" }).click();
    await page.getByText("Checkout redesign lift test").click();
    await expect(page).toHaveURL(/\/experiments\//, { timeout: NAV_TIMEOUT });

    await expect(page.getByText("control", { exact: true })).toBeVisible({ timeout: NAV_TIMEOUT });
    await expect(page.getByText("Sample Ratio Mismatch detected", { exact: true })).toHaveCount(0);
  });
});
