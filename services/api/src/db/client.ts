import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.js";

const connectionString =
  process.env.DATABASE_URL ?? "postgres://scopesignal:scopesignal@127.0.0.1:15410/scopesignal";

export const sql = postgres(connectionString, { max: 10 });
export const db = drizzle(sql, { schema });
export type Database = typeof db;
