import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { resetDatabase } from "../../services/api/src/db/reset-database.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO_ROOT = path.resolve(HERE, "..");
const BASE_URL = process.env.DEMO_BASE_URL ?? "http://127.0.0.1:15420";
const VIDEO_DIR = path.join(DEMO_ROOT, "capture");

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

interface SceneMark {
  scene: string;
  atMs: number;
}

/**
 * Pacing tuned to the narration lengths in demo/narration.md, not to run the
 * flow as fast as possible - this is a recording, not a functional test.
 */
const BEAT = 1200;
const READ = 3200;
const HOLD = 6500;

async function main(): Promise<void> {
  await mkdir(VIDEO_DIR, { recursive: true });
  console.log("Resetting database for a deterministic capture...");
  await resetDatabase();

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: VIDEO_DIR, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();

  const marks: SceneMark[] = [];
  const start = Date.now();
  const mark = (scene: string) => marks.push({ scene, atMs: Date.now() - start });

  await page.goto(BASE_URL);
  await page.getByRole("button", { name: /Continue as Dana/ }).click();
  await page.getByLabel("Project name").waitFor();
  await page.waitForTimeout(BEAT);

  await page.getByLabel("Project name").fill("Riverstone Analytics Portal");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.waitForURL(/\/projects\/.+\/sources/);
  await page.waitForTimeout(BEAT);

  // --- Scene 2: import and citations (~35s) ---
  mark("scene_02_import_start");
  await page.getByLabel("Paste document text").click();
  await page.keyboard.type(SOW_TEXT, { delay: 6 });
  await page.waitForTimeout(READ);
  await page.getByRole("button", { name: "Import pasted text" }).click();
  await page.getByText(/requirement node\(s\)/).waitFor();
  await page.waitForTimeout(HOLD);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(READ);
  mark("scene_02_import_end");

  // --- Scene 3: review and freeze baseline v1 (~35s) ---
  mark("scene_03_review_start");
  await page.getByRole("button", { name: "Review requirements graph" }).click();
  await page.waitForURL(/\/graph$/);
  await page.waitForTimeout(BEAT);

  const citation = page.locator(".evidence-span").first();
  await citation.scrollIntoViewIfNeeded();
  await citation.hover();
  await page.waitForTimeout(HOLD);

  await page.getByRole("button", { name: "Freeze baseline" }).click();
  await page.waitForTimeout(READ); // shows the blocked/trust-boundary message

  let approveButtons = page.getByRole("button", { name: "Approve" });
  while ((await approveButtons.count()) > 0) {
    await approveButtons.first().click();
    await page.waitForTimeout(320);
    approveButtons = page.getByRole("button", { name: "Approve" });
  }
  await page.waitForTimeout(BEAT);
  await page.getByRole("button", { name: "Freeze baseline" }).click();
  await page.waitForURL(/\/baseline/);
  await page.waitForTimeout(HOLD);
  mark("scene_03_review_end");

  // --- Scene 4: analyzing the SSO request (~45s) ---
  mark("scene_04_analysis_start");
  await page.getByRole("link", { name: "Change requests" }).click();
  await page.waitForTimeout(BEAT);
  await page.getByLabel("Request text").click();
  await page.keyboard.type(CHANGE_REQUEST_TEXT, { delay: 5 });
  await page.waitForTimeout(READ);
  await page.getByRole("button", { name: "Classify against baseline" }).click();
  await page.waitForURL(/\/changes\/.+/);
  await page.getByText("out of baseline", { exact: true }).waitFor();
  await page.waitForTimeout(HOLD);

  const exclusionCitation = page.getByText(
    "Excludes: Third-party identity providers and single sign-on (SSO) integrations of any kind.",
  );
  await exclusionCitation.scrollIntoViewIfNeeded();
  await exclusionCitation.hover();
  await page.waitForTimeout(HOLD);
  await page.waitForTimeout(READ);
  mark("scene_04_analysis_end");

  // --- Scene 5: draft, edit, approve (~28s) ---
  mark("scene_05_artifact_start");
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(READ);
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByText(/new requirement\(s\) proposed for baseline v2/).waitFor();
  await page.waitForTimeout(HOLD);
  mark("scene_05_artifact_end");

  // --- Scene 6: baseline v2 and audit (~30s) ---
  mark("scene_06_baseline_v2_start");
  await page.getByRole("link", { name: "Requirements graph" }).click();
  await page.waitForTimeout(BEAT);
  approveButtons = page.getByRole("button", { name: "Approve" });
  while ((await approveButtons.count()) > 0) {
    await approveButtons.first().click();
    await page.waitForTimeout(320);
    approveButtons = page.getByRole("button", { name: "Approve" });
  }
  await page.waitForTimeout(BEAT);
  await page.getByRole("button", { name: "Freeze baseline" }).click();
  await page.waitForURL(/\/baseline/);
  await page.waitForTimeout(HOLD);

  await page.getByRole("link", { name: "Audit trail" }).click();
  await page.waitForTimeout(HOLD);
  mark("scene_06_baseline_v2_end");

  await page.waitForTimeout(BEAT);
  await context.close();
  await browser.close();

  await writeFile(path.join(VIDEO_DIR, "scene-marks.json"), JSON.stringify(marks, null, 2));
  console.log("Capture complete. Video saved under demo/capture/, scene marks in scene-marks.json");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
