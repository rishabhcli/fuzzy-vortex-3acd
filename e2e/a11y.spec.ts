import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function expectNoSeriousViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  if (serious.length > 0) {
    console.log(JSON.stringify(serious, null, 2));
  }
  expect(serious).toEqual([]);
}

test.describe("accessibility", () => {
  test("login screen has no serious/critical violations", async ({ page }) => {
    await page.goto("/login");
    await expectNoSeriousViolations(page);
  });

  test("project workspace screens have no serious/critical violations", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Continue as Sam/ }).click();
    await expect(page).toHaveURL("/");
    await expectNoSeriousViolations(page);

    await page.getByLabel("Project name").fill(`Accessibility Check ${Date.now()}`);
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/\/projects\/.+\/sources/);
    await expectNoSeriousViolations(page);

    await page
      .getByLabel("Paste document text")
      .fill(
        "Deliverable: Sample deliverable for accessibility testing.\nAcceptance criteria: It works.\nOwner: QA Team.",
      );
    await page.getByRole("button", { name: "Import pasted text" }).click();
    await expect(page.getByText(/proposed/)).toBeVisible();

    await page.getByRole("button", { name: "Review requirements graph" }).click();
    await expect(page).toHaveURL(/\/graph$/);
    await expectNoSeriousViolations(page);

    await page.getByRole("link", { name: "Change requests" }).click();
    await expectNoSeriousViolations(page);

    await page.getByRole("link", { name: "Audit trail" }).click();
    await expectNoSeriousViolations(page);
  });

  test("primary controls are reachable by keyboard", async ({ page }) => {
    await page.goto("/login");
    await page.keyboard.press("Tab");
    const firstFocused = await page.evaluate(() => document.activeElement?.tagName);
    expect(firstFocused).toBe("BUTTON");
  });
});
