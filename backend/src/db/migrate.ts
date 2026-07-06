import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { pool } from "./pool";

async function migrate() {
  const schemaPath = join(__dirname, "schema.sql");
  const sql = readFileSync(schemaPath, "utf-8");

  console.log("Running PostgreSQL base schema...");
  await pool.query(sql);

  const migrationsDir = join(__dirname, "migrations");
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    console.log(`Running migration: ${file}`);
    const migrationSql = readFileSync(join(migrationsDir, file), "utf-8");
    await pool.query(migrationSql);
  }

  console.log("All migrations completed successfully.");
  await pool.end();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
