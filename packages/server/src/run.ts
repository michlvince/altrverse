import { boot } from './index.js';

/** Standalone entrypoint: boot the world and wait. */
async function main() {
  const server = await boot();
  const shutdown = () => {
    server.close()
      .then(() => process.exit(0))
      .catch((err: unknown) => {
        console.error(err);
        process.exit(1);
      });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});