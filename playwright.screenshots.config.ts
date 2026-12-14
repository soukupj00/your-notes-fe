import { defineConfig } from '@playwright/test';

// Its own port, so a dev server or e2e run in another checkout is never photographed instead.
const PORT = Number(process.env.SCREENSHOTS_PORT ?? 5197);
const BASE_URL = `http://localhost:${PORT}`;

/**
 * Regenerates the docs site's screenshots (`pnpm docs:screenshots`) against the production build,
 * which never reloads when another file in the tree changes mid-run, as `pnpm dev` does.
 */
export default defineConfig({
  testDir: './e2e/screenshots',
  testMatch: '*.screenshots.ts',
  outputDir: './test-results/screenshots',
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    browserName: 'chromium',
    locale: 'en-GB',
    timezoneId: 'Europe/Prague',
    contextOptions: { reducedMotion: 'reduce' },
    serviceWorkers: 'block',
    // Sharp on high-density screens, where the site shows them at about half their pixel width.
    deviceScaleFactor: 2,
  },
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    env: { NO_API_PROXY: '1' },
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
