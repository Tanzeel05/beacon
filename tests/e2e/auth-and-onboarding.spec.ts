import { test, expect } from "@playwright/test";

// Dev-mode Turbopack compiles each route on first visit, which can take
// several seconds — generous timeouts here account for that, not app latency.
const NAV_TIMEOUT = 20_000;

test("signup creates an account and seeds a demo project with a working flag", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/signup");
  await page.getByLabel("Full name").fill("E2E Test User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: NAV_TIMEOUT });
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();

  await page.locator("main").getByText("Demo Project").click();
  await expect(page).toHaveURL(/\/projects\//, { timeout: NAV_TIMEOUT });
  await expect(page.getByRole("heading", { name: "Demo Project", level: 1 })).toBeVisible();
  await expect(page.getByTestId("flag-row-new-checkout-flow")).toBeVisible();
});

test("login rejects an invalid password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@beacon.dev");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByText("Invalid email or password.")).toBeVisible();
});
