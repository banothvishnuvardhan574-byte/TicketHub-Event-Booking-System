import path from 'node:path';
import { createApp } from './app';
import { seedDemoData } from './seed';

const port = Number(process.env.PORT ?? 4000);
const dbPath = process.env.DATABASE_PATH ?? path.join(__dirname, '..', 'data', 'events.db');

const { app, db } = createApp({ dbPath });
if (process.env.SEED_DEMO !== 'false' && seedDemoData(db)) {
  console.log('[seed] Demo accounts + sample events created (admin@demo.com / Admin123!, user@demo.com / User123!)');
}

app.listen(port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${port}`);
  console.log(`Database: ${dbPath}`);
});
