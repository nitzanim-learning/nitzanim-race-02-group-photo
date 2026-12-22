import { defineConfig } from '@playwright/test';
const live = process.env.STATION02_URL;
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 30000,
  reporter: [['list'], ['html', {open: 'never'}]],
  use: {
    baseURL: live || 'http://127.0.0.1:8012/',
    browserName: 'chromium',
    trace: 'retain-on-failure',
    launchOptions: {...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {})}
  },
  projects: [
    {name: '375', use: {viewport: {width: 375, height: 812}, isMobile: true, hasTouch: true}},
    {name: '1440', use: {viewport: {width: 1440, height: 1000}}}
  ],
  webServer: live ? undefined : {
    command: 'python3 -m http.server 8012 --bind 127.0.0.1 --directory _site',
    url: 'http://127.0.0.1:8012/',
    reuseExistingServer: !process.env.CI
  }
});
