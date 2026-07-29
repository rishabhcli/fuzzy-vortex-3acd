import { resetDatabase } from "../services/api/src/db/reset-database.js";

/** Deterministic reset so the E2E judge journey always starts from a clean, known state. */
export default async function globalSetup(): Promise<void> {
  await resetDatabase();
}
