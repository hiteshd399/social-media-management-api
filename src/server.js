import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connect_database, disconnect_database } from "./db/prisma.js";

let server;

const start = async () => {
  try {
    await connect_database();
  } catch (error) {
    logger.fatal(
      { err: error },
      "Database connection failed. Run npm run db:doctor before starting the API.",
    );
    process.exit(1);
  }

  server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT },
      `Bedrock API is running on port ${env.PORT}`,
    );
  });

  server.on("error", (error) => {
    logger.fatal({ err: error }, "Unable to start the API");
    process.exit(1);
  });
};

let shutting_down = false;

const shutdown = async (signal) => {
  if (shutting_down) return;
  shutting_down = true;

  logger.info({ signal }, "Closing the API");

  if (!server) {
    await disconnect_database();
    process.exit(0);
  }

  server.close(async () => {
    await disconnect_database();
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

await start();
