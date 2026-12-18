// Built-in Node.js tools for reading files and building file paths
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
// Our Express application (defines all /api routes and middleware)
import app from "./app";
// Structured logger for printing readable server logs
import { logger } from "./lib/logger";
// Functions to connect and disconnect from MongoDB
import { connectMongoDB, disconnectMongoDB } from "./lib/mongodb";

/**
 * Reads key=value pairs from a .env file into process.env.
 * We parse it manually so passwords containing '#' are NOT cut off as comments.
 */
function loadDotEnv(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    // Skip blank lines and comment lines starting with '#'
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    // Remove matching surrounding quotes ('...' or "...") if present
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    // Only set the variable if it wasn't already provided by the shell
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

// Look for .env in both the current working folder and artifacts/api-server/.env
loadDotEnv(path.resolve(process.cwd(), ".env"));
loadDotEnv(path.resolve(import.meta.dirname, "..", ".env"));

// Read and validate the server port (e.g., 8080)
const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

/** Connect to MongoDB first, then start listening for incoming HTTP requests. */
async function startServer() {
  try {
    await connectMongoDB();
  } catch (err) {
    // Keep the HTTP server running so /api/healthz can report DB connection status
    logger.error({ err }, "Failed to connect to MongoDB; starting server anyway");
  }

  const server = app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");
  });

  // Gracefully close HTTP connections and MongoDB when the process stops
  const shutdown = async () => {
    server.close(async () => {
      await disconnectMongoDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void startServer();
