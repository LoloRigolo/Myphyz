/**
 * Applique les migrations Drizzle sur la base Turso (lancé avant `next build`).
 * Sur Vercel, chaque environnement (Preview / Production) utilise sa propre TURSO_DATABASE_URL.
 */
import "dotenv/config";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";

if (process.env.VERCEL && url.startsWith("file:")) {
  console.error("✗ TURSO_DATABASE_URL n'est pas défini pour cet environnement Vercel.");
  process.exit(1);
}

async function main() {
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("✓ migrations appliquées");
  client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
