import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3410',
    channel: process.env.SAPA_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3410',
    url: 'http://127.0.0.1:3410',
    reuseExistingServer: false,
  },
});
