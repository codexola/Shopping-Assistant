import pg from "pg";

const admin = new pg.Pool({
  connectionString: "postgresql://postgres:1234@localhost:5432/postgres",
});

try {
  const role = await admin.query(
    "SELECT 1 FROM pg_roles WHERE rolname = 'fitfind'"
  );
  if (role.rowCount === 0) {
    await admin.query("CREATE USER fitfind WITH PASSWORD '1234'");
    console.log("Created user fitfind");
  } else {
    await admin.query("ALTER USER fitfind WITH PASSWORD '1234'");
    console.log("Updated fitfind password");
  }

  const db = await admin.query(
    "SELECT 1 FROM pg_database WHERE datname = 'fitfind'"
  );
  if (db.rowCount === 0) {
    await admin.query("CREATE DATABASE fitfind OWNER fitfind");
    console.log("Created database fitfind");
  } else {
    console.log("Database fitfind already exists");
  }

  await admin.end();

  const app = new pg.Pool({
    connectionString: "postgresql://fitfind:1234@localhost:5432/fitfind",
  });
  const test = await app.query("SELECT 1 AS ok");
  console.log("fitfind connection OK:", test.rows[0]);
  await app.end();
} catch (err) {
  console.error("Setup failed:", err.message);
  process.exit(1);
}
