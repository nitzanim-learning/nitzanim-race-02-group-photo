import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile, mkdir } from 'node:fs/promises';

const errors = new WeakMap();
const own = 'nitzanim_v1_station02_complete';
const other = 'nitzanim_v1_station01_complete';
const photoName = 'nitzanim-team-photo.png';
const nextStation = '/nitzanim-race-03-local-ai-manifesto/';

test.beforeEach(async ({page}) => {
  const seen = [];
  errors.set(page, seen);
  page.on('console', msg => { if (msg.type() === 'error') seen.push(msg.text()); });
  page.on('pageerror', error => seen.push(error.message));
});
test.afterEach(async ({page}) => { expect(errors.get(page), 'No console or script errors').toEqual([]); });

async function healthyAxe(page) {
  const {violations} = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map(({id, nodes}) => ({id, targets: nodes.map(node => node.target)}))).toEqual([]);
}
async function warm(page) {
  await page.goto('./');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // Complete the initial static-data request, if any, before inspecting photo traffic.
  await page.waitForLoadState('networkidle');
}
async function enterStudio(page) {
  await page.locator('#shuffle').click();
  for (const id of ['#safety-ok', '#safety-space', '#safety-consent']) await page.locator(id).check();
  await page.locator('#start').click();
  await expect(page.locator('#studio-title')).toBeFocused();
}
async function pngDownload(page) {
  const waiting = page.waitForEvent('download');
  await page.locator('#save').click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe(photoName);
  const file = await readFile(await download.path());
  expect([...file.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = [];
  for (let pos = 8; pos < file.length;) {
    chunks.push(file.toString('ascii', pos + 4, pos + 8));
    pos += file.readUInt32BE(pos) + 12;
  }
  expect(chunks).toContain('IDAT');
  expect(chunks).not.toContain('eXIf');
  expect(file.includes('original-photo-private-marker')).toBe(false);
}
async function openStaff(page) {
  await page.locator('#brand').focus();
  await page.keyboard.down('Space');
  await expect(page.locator('#staff-dialog')).toBeVisible({timeout: 3500});
  await page.keyboard.up('Space');
  await expect(page.locator('#staff-pin')).toBeFocused();
}
async function installMockCamera(page, allow = true) {
  await page.addInitScript(permit => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {value: async constraints => {
      window.cameraConstraint = constraints;
      if (!permit) throw new DOMException('Synthetic denial', 'NotAllowedError');
      const draw = document.createElement('canvas');
      draw.width = 360; draw.height = 240;
      const ctx = draw.getContext('2d');
      const paint = () => {
        ctx.fillStyle = '#89bad9'; ctx.fillRect(0, 0, 360, 240);
        ctx.fillStyle = '#f5bd68'; ctx.fillRect(30, 40, 95, 160);
        ctx.fillStyle = '#eaacc8'; ctx.fillRect(147, 75, 95, 125);
        ctx.fillStyle = '#90deb6'; ctx.fillRect(255, 55, 75, 145);
      };
      paint();
      const stream = draw.captureStream(15);
      window.mockTrack = stream.getVideoTracks()[0];
      const timer = setInterval(() => {
        if (window.mockTrack.readyState === 'ended') clearInterval(timer);
        else paint();
      }, 65);
      return stream;
    }});
  }, allow);
}
async function syntheticGallery(page) {
  const jpeg = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120; canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c6aaff'; ctx.fillRect(0, 0, 120, 80);
    ctx.fillStyle = '#215e72'; ctx.fillRect(20, 14, 60, 50);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }), 'base64');
  const metadata = Buffer.concat([Buffer.from('Exif\0\0MM\0*\0\0\0\b\0\0\0\0\0\0', 'latin1'), Buffer.from('original-photo-private-marker')]);
  const segment = Buffer.from([255, 225, 0, metadata.length + 2]);
  await page.locator('#gallery').setInputFiles({name: 'synthetic-original.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpeg.subarray(0, 2), segment, metadata, jpeg.subarray(2)])});
  await expect(page.locator('#preview')).toBeVisible();
}

test('RTL, visible progress map, optional sound and accessible entry', async ({page}, info) => {
  await warm(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toHaveText('0/6');
  await expect(page.locator('#map-message')).toContainText('עוד לא סומנו');
  const stop = page.locator('[data-stop="02"]');
  await stop.click();
  await expect(stop).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#map-message')).toContainText('אתן כאן');
  const tapTargets = await page.locator('.map-stop, #sound-toggle').evaluateAll(list => list.map(el => [el.offsetWidth, el.offsetHeight]));
  expect(tapTargets.every(([w, h]) => w >= 48 && h >= 48)).toBe(true);
  await healthyAxe(page);
  if (process.env.STATION02_SCREENSHOTS) {
    await mkdir(process.env.STATION02_SCREENSHOTS, {recursive: true});
    await page.screenshot({path: `${process.env.STATION02_SCREENSHOTS}/station02-${info.project.name}.png`, animations: 'disabled'});
  }
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#race-toast')).toContainText('הפחתת תנועה');
});

test('camera capture, local PNG, facilitator approval and offline recovery', async ({page, context}, info) => {
  await installMockCamera(page);
  await page.addInitScript(({other}) => {
    if (!localStorage.getItem(other)) localStorage.setItem(other, 'true');
    if (!localStorage.getItem('nitzanim_v1_team_name')) localStorage.setItem('nitzanim_v1_team_name', 'צוות בדיקה');
  }, {other});
  await warm(page);
  await enterStudio(page);
  const requests = [];
  const record = request => { if (/^https?:/.test(request.url())) requests.push(request.url()); };
  context.on('request', record);
  await expect(page.locator('#team-name')).toHaveText('צוות בדיקה');
  await page.locator('#camera').click();
  await expect(page.locator('#capture')).toBeEnabled();
  await page.locator('#capture').click();
  await expect(page.locator('#preview')).toBeVisible();
  expect(await page.evaluate(() => ({audio: window.cameraConstraint.audio, track: window.mockTrack.readyState}))).toEqual({audio: false, track: 'ended'});
  await expect(page.locator('#frames button')).toHaveCount(3);
  await page.locator('#frames button').nth(2).click();
  await page.locator('#filters button').nth(1).click();
  await page.locator('#stickers button').first().click();
  await page.locator('#caption').fill('כותרת הבדיקה');
  await expect(page.locator('#move')).toBeEnabled();
  await page.locator('#move').click();
  await pngDownload(page);
  expect(requests).toEqual([]);
  context.off('request', record);
  await expect(page.locator('#station-reflection')).toContainText('איזו בחירה');
  await page.locator('#reflection-open').click();
  await expect(page.locator('#reflection-dialog')).toBeVisible();
  await expect(page.locator('#reflection-prompt')).toHaveText(await page.locator('#station-reflection').textContent());
  await healthyAxe(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#reflection-open')).toBeFocused();
  if (process.env.STATION02_SCREENSHOTS) {
    await page.locator('#studio-title').scrollIntoViewIfNeeded();
    await page.locator('#studio-panel').screenshot({path: `${process.env.STATION02_SCREENSHOTS}/station02-editor-${info.project.name}.png`, animations: 'disabled'});
  }
  await expect(page.locator('#unlock')).toBeDisabled();
  await page.locator('#approved').check();
  await page.locator('#unlock').click();
  await expect(page.locator('#pass-code')).toHaveText('NIZ-2M4');
  expect(await page.locator('#next').evaluate(link => new URL(link.href).pathname)).toBe(nextStation);
  expect(await page.evaluate(([own, other]) => [localStorage.getItem(own), localStorage.getItem(other)], [own, other])).toEqual(['true', 'true']);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#pass-code')).toHaveText('NIZ-2M4');
  await expect(page.locator('#caption')).toHaveValue('כותרת הבדיקה');
  await expect(page.locator('#frames button').nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#preview')).toBeHidden();
  await expect(page.locator('#save')).toBeDisabled();
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toHaveText('2/6');
  await expect(page.locator('[data-stop="02"]')).toHaveAttribute('data-done', 'true');
  await page.locator('#camera').click();
  await expect(page.locator('#capture')).toBeEnabled();
  await page.locator('#capture').click();
  await pngDownload(page);
  await context.setOffline(false);
});

test('wrong and correct PIN, no false completion, denied-camera gallery fallback', async ({page}) => {
  await installMockCamera(page, false);
  await warm(page);
  await openStaff(page);
  await page.locator('#staff-pin').fill('0000');
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-error')).toContainText('הקוד לא נכון');
  await expect(page.locator('#pass-code')).toBeHidden();
  await healthyAxe(page);
  await page.locator('#staff-pin').fill('2912');
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#pass-code')).toHaveText('NIZ-2M4');
  expect(await page.evaluate(key => localStorage.getItem(key), own)).toBeNull();
  await expect(page.locator('#approved')).toBeHidden();
  await enterStudio(page);
  await page.locator('#camera').click();
  await expect(page.locator('#photo-status')).toContainText('לא הצלחנו לפתוח');
  await syntheticGallery(page);
  await pngDownload(page);
  await expect(page.locator('#approved')).toBeVisible();
  await page.locator('#approved').check();
  await page.locator('#unlock').click();
  expect(await page.evaluate(key => localStorage.getItem(key), own)).toBe('true');
});
