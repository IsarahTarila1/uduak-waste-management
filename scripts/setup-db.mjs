// Creates the schema and (unless --no-seed is passed) loads the sample data.
//
//   npm run db:setup
//   npm run db:setup -- --no-seed
//
// Reads DATABASE_URL from .env.local, or from the environment in CI.

import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    "DATABASE_URL is not set. Copy .env.example to .env.local and add your Postgres connection string.",
  );
  process.exit(1);
}

const withSeed = !process.argv.includes("--no-seed");

// TLS is configured here rather than through the URL's `sslmode`; see the note
// in src/lib/db.ts.
const url = new URL(connectionString);
const sslmode = url.searchParams.get("sslmode");
url.searchParams.delete("sslmode");
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);

const client = new pg.Client({
  connectionString: url.toString(),
  ssl: sslmode === "disable" || (isLocal && sslmode === null) ? false : { rejectUnauthorized: true },
});

const sqlFile = (name) => path.join(process.cwd(), "db", name);

try {
  await client.connect();

  await client.query(await readFile(sqlFile("schema.sql"), "utf8"));
  console.log("schema created");

  if (withSeed) {
    await client.query(await readFile(sqlFile("seed.sql"), "utf8"));
    console.log("sample data loaded");
  }

  const { rows } = await client.query(
    "select (select count(*) from customers) as customers, (select count(*) from bins) as bins",
  );
  console.log(`ready: ${rows[0].customers} customers, ${rows[0].bins} bins`);
} catch (error) {
  console.error(`setup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
