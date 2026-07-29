import { expect, test } from "@playwright/test";

const SOW_TEXT = `Deliverable: Password-based login for portal users.
Acceptance criteria: A registered user can log in with a valid email and password and reach the dashboard.
Owner: Platform Engineering.

Deliverable: Weekly usage report emailed to account admins.
Acceptance criteria: Account admins receive an emailed PDF usage report every Monday at 08:00 local time.
Owner: Data Team.
Depends on: Password-based login for portal users.

Excludes: Third-party identity providers and single sign-on (SSO) integrations of any kind.

Assumption: All users are provisioned manually by Riverstone Analytics staff before launch.

Definition: "reasonable" means within 2 seconds under normal load, as defined in the performance test plan appendix.

Deadline: launch = 2026-09-01`;

const CHANGE_REQUEST_TEXT =
  "Hi team, before launch we would also like to add enterprise SSO for all of our corporate clients so their employees can log in with their existing corporate identity provider. Can we get this in before the September launch?";

test.describe("ScopeSignal judge journey", () => {
  test("import -> review -> freeze -> classify -> approve -> baseline v2 candidate", async ({
    page,
  }) => {
    // --- Sign in (demo persona) ---
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await page.getByRole("button", { name: /Continue as Dana/ }).click();
    await expect(page).toHaveURL("/");

    // --- Create project ---
    const projectName = `Riverstone Analytics Portal ${Date.now()}`;
    await page.getByLabel("Project name").fill(projectName);
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/\/projects\/.+\/sources/);

    // --- Import the SOW ---
    await page.getByLabel("Paste document text").fill(SOW_TEXT);
    await page.getByRole("button", { name: "Import pasted text" }).click();
    await expect(page.getByText(/proposed/)).toBeVisible();
    await expect(page.getByText(/requirement node\(s\)/)).toBeVisible();

    await page.getByRole("button", { name: "Review requirements graph" }).click();
    await expect(page).toHaveURL(/\/graph$/);

    // --- Trust/failure state: freezing before review is blocked ---
    await page.getByRole("button", { name: "Freeze baseline" }).click();
    await expect(page.getByText(/still need an approve\/reject decision/)).toBeVisible();

    // --- Approve every proposed node and edge via the bulk "Approve all" actions ---
    const nodesPanel = page.locator(".panel", { hasText: "Requirement nodes" });
    await nodesPanel.getByRole("button", { name: /Approve all/ }).click();
    await expect(nodesPanel.getByRole("button", { name: /Approve all/ })).toHaveCount(0, {
      timeout: 15000,
    });

    const edgesPanel = page.locator(".panel", { hasText: "Relations" });
    await edgesPanel.getByRole("button", { name: /Approve all/ }).click();
    await expect(edgesPanel.getByRole("button", { name: /Approve all/ })).toHaveCount(0, {
      timeout: 15000,
    });
    await expect(page.getByText("proposed", { exact: true })).toHaveCount(0);

    // --- Freeze baseline v1 ---
    await page.getByRole("button", { name: "Freeze baseline" }).click();
    await expect(page).toHaveURL(/\/baseline/);
    await expect(page.getByRole("heading", { name: "Baseline v1" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Diff vs. parent" })).toBeVisible();

    // --- Submit the SSO change request and verify the cited, out-of-baseline classification ---
    await page.getByRole("link", { name: "Change requests" }).click();
    await page.getByLabel("Request text").fill(CHANGE_REQUEST_TEXT);
    await page.getByRole("button", { name: "Classify against baseline" }).click();
    await expect(page).toHaveURL(/\/changes\/.+/);

    await expect(page.getByText("out of baseline", { exact: true })).toBeVisible();
    await expect(page.getByText("fixture mode", { exact: true })).toBeVisible();
    await expect(page.getByText("conflicts_with_exclusion")).toBeVisible();
    await expect(
      page.getByText(
        "Excludes: Third-party identity providers and single sign-on (SSO) integrations of any kind.",
      ),
    ).toBeVisible();

    // --- Approve the drafted artifact and confirm baseline-v2 candidates are proposed ---
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText(/new requirement\(s\) proposed for baseline v2/)).toBeVisible();

    // --- Audit trail records the full trust chain ---
    await page.getByRole("link", { name: "Audit trail" }).click();
    await expect(page.getByText("source ingested").first()).toBeVisible();
    await expect(page.getByText("baseline frozen")).toBeVisible();
    await expect(page.getByText("change request classified")).toBeVisible();
    await expect(page.getByText("artifact approved")).toBeVisible();
  });
});
