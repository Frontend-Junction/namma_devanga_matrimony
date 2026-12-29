import app from "./app.js";
import { env } from "./config/environment.js";
import { closeDatabase } from "./config/database.js";

// Local development and a future same-server reverse proxy.
const host = "127.0.0.1";

const server = app.listen(env.PORT, host, () => {
  console.log("Namma Devanga Matrimony backend started.");
  console.log(`API: http://localhost:${env.PORT}/api/v1`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

let shuttingDown = false;

async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`Stopping server: ${reason}`);

  const timeout = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10000);

  timeout.unref();

  try {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
  } catch {
    console.error("HTTP server shutdown failed.");
    exitCode = 1;
  }

  try {
    await closeDatabase();
  } catch {
    console.error("Database pool shutdown failed.");
    exitCode = 1;
  } finally {
    clearTimeout(timeout);
    process.exitCode = exitCode;
  }
}

server.on("error", (error) => {
  console.error("HTTP server error:", error.code ?? "UNKNOWN");
  void shutdown("HTTP server error", 1);
});

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
