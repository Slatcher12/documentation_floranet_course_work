import { createApp } from './app';
import { config } from './config';
import { Database } from './infrastructure/db/Database';
import { seedIfEmpty, seedOrderHistory } from './infrastructure/db/seed';

Database.getInstance();
seedIfEmpty();

const { app, container } = createApp();
seedOrderHistory(container);

app.listen(config.port, () => {
  console.log(`🌸 FloraNet API: http://localhost:${config.port}/api`);
});
