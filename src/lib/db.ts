import { Pool, type PoolClient } from "pg";

/**
 * One pool per process. Cached on globalThis so dev-mode hot reloads reuse it
 * instead of opening a new pool on every edit.
 */
const globalForPool = globalThis as unknown as { wastePool?: Pool };

export function pool(): Pool {
  if (!globalForPool.wastePool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not set. Copy .env.example to .env.local and add your Postgres connection string.",
      );
    }

    globalForPool.wastePool = new Pool({
      connectionString,
      // Hosted Postgres (Neon, Supabase, RDS) terminates TLS with a chain the
      // container may not carry; local databases usually speak plaintext.
      ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 10_000,
    });
  }
  return globalForPool.wastePool;
}

export async function query<T extends object>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await pool().query(text, params);
  return result.rows as T[];
}

/** Runs `work` inside a transaction, rolling back if it throws. */
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
