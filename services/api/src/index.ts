import "dotenv/config";
import { buildServer } from "./server.js";

const port = Number(process.env.API_PORT ?? 15401);
const host = "127.0.0.1";

const app = buildServer();

app
  .listen({ port, host })
  .then(() => {
    console.log(`ScopeSignal API listening on http://${host}:${port}`);
  })
  .catch((error: unknown) => {
    console.error("Failed to start API server:", error);
    process.exit(1);
  });
