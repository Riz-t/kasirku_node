import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.PORT, '127.0.0.1', () => {
  console.log(`[KasirKu API] Berjalan di http://127.0.0.1:${env.PORT} (${env.NODE_ENV})`);
});
