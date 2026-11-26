import { buildApp } from './app.js';
import { readConfig } from './shared/config.js';
import { createDatabase } from './shared/database/connection.js';
import { createLoggerOptions } from './shared/http/logger.js';

const config = readConfig();
const db = createDatabase(config.databaseUrl, {
  onPoolError: (error) => app.log.warn({ err: error }, 'Idle database connection error'),
});
const app = buildApp({
  db,
  auth: config.auth,
  rateLimit: config.rateLimit,
  bookingRules: config.bookingRules,
  logger: createLoggerOptions(config.logLevel),
});

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info({ signal }, 'Shutting down');
  await app.close();
  await db.destroy();
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (received) => {
    shutdown(received).then(
      () => process.exit(0),
      (error: unknown) => {
        app.log.error({ err: error }, 'Shutdown failed');
        process.exit(1);
      },
    );
  });
}

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error({ err: error }, 'Server failed to start');
  await db.destroy();
  process.exit(1);
}
