import { loadConfig } from '../config.js';
import { openDb, closeDb } from './client.js';
import { seedWorldIfEmpty } from './seeds.js';

async function main() {
  const config = loadConfig();
  const db = openDb(config.DATABASE_PATH);
  try {
    const { seeded } = await seedWorldIfEmpty(db);
    console.log(seeded ? `World "${config.DATABASE_PATH}" seeded.` : 'World already present; nothing to seed.');
    console.log(`Database: ${config.DATABASE_PATH}`);
  } finally {
    closeDb(db);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});