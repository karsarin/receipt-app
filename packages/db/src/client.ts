import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

// Node runtime (local dev + Vercel Functions) needs ws polyfill — browsers/edge have global WebSocket.
if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

export type DbClient = NeonDatabase<typeof schema>;

export function createClient(databaseUrl: string): DbClient {
  const pool = new Pool({ connectionString: databaseUrl });
  return drizzle(pool, { schema });
}
