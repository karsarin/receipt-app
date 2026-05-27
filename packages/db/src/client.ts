import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

if (typeof WebSocket === "undefined") {
  // Local Node dev (Vercel runtime provides global WebSocket natively).
  const ws = require("ws");
  neonConfig.webSocketConstructor = ws;
}

export type DbClient = NeonDatabase<typeof schema>;

export function createClient(databaseUrl: string): DbClient {
  const pool = new Pool({ connectionString: databaseUrl });
  return drizzle(pool, { schema });
}
