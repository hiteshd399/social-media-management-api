import "dotenv/config";
import pg from "pg";

const connection_string = process.env.DATABASE_URL;

if (!connection_string) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env first.");
  process.exit(1);
}

const safe_url = new URL(connection_string);
const client = new pg.Client({ connectionString: connection_string });

console.log(`Host: ${safe_url.hostname}:${safe_url.port || "5432"}`);
console.log(`Expected database: ${safe_url.pathname.slice(1)}`);
console.log(`Expected user: ${decodeURIComponent(safe_url.username)}`);

try {
  await client.connect();
  const result = await client.query(`
    SELECT
      current_database() AS database_name,
      current_user AS database_user,
      current_setting('server_version') AS server_version
  `);
  const identity = result.rows[0];

  console.log(`Connected database: ${identity.database_name}`);
  console.log(`Connected user: ${identity.database_user}`);
  console.log(`PostgreSQL version: ${identity.server_version}`);
  console.log("Database connection is ready.");
} catch (error) {
  console.error(`Database check failed: ${error.message}`);
  console.error(
    "If POSTGRES_USER or POSTGRES_PASSWORD changed after the volume was created, reset the local database volume or restore the original values.",
  );
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
