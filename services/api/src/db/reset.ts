import "dotenv/config";
import { resetDatabase } from "./reset-database.js";

resetDatabase()
  .then(() => console.log("Database reset and migrated."))
  .catch((error: unknown) => {
    console.error("Reset failed:", error);
    process.exit(1);
  });
