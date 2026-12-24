import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { readFile, mkdir } from 'node:fs/promises';

const syntheticPin = '6042';
const fixtureDigest = createHash('sha256').update(syntheticPin).digest('hex');
const errors = new WeakMap();
const progressWrites = new WeakMap();
const progressURL = 'https://dqskpereaqhyyqgpgmkz.supabase.co/rest/v1/race_progress';
const own = 'nitzanim_v1_station02_complete';
const other = 'nitzanim_v1_station01_complete';
const photoName = 'nitzanim-team-photo.png';
const nextStation = '/nitzanim-race-hub/';

test.beforeEach(async ({page}) => {
  await page.route('**/js/race-assist.js', async route => {
    const response = await route.fetch({ maxRedirects: 0 });
    const source = await response.text();
    const body = source.replace(/(const digest = ')[a-f0-9]{64}/, `$1${fixtureDigest}`);
    expect(response.ok() && body !== source).toBeTruthy();
    await route.fulfill({ response, body });
  });
  const seen = [];
  const writes = [];
  progressWrites.set(page, writes);
  // Never send synthetic teams to the shared production scoreboard, even in live E2E runs.
  await page.route(`${progressURL}*`, route => {
    if (route.request().method() === 'POST') {
      writes.push(route.request().postDataJSON());
      return route.fulfill({status: 201});
    }
    const rows = [1, 2, 3, 4, 5, 6, 6].map((station, index) => ({id: index + 1, station, team_name: 'קבוצת דמה'}));
    rows.push({id: 8, station: 1, team_name: 'קבוצה לא מלאה'});
    return route.fulfill({json: rows});
  });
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
  if (await page.locator('#photo-subject').count()) await page.locator('[data-subject=hands]').click();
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
  return file;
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
      let frameNo = 0;
      const paint = () => {
        frameNo++;
        ctx.fillStyle = '#89bad9'; ctx.fillRect(0, 0, 360, 240);
        ctx.fillStyle = '#f5bd68'; ctx.fillRect(30, 40, 95, 160);
        ctx.fillStyle = '#eaacc8'; ctx.fillRect(138 + frameNo % 55, 75, 95, 125);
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

test('optional framing lab compares two crops with no camera or progress', async ({ page, context }) => {
  await warm(page);
  await context.setOffline(true);
  await page.reload();
  const lab = page.locator('#frame-lab');
  await expect(lab).not.toHaveAttribute('open', '');
  await expect(page.locator('#start')).toBeDisabled();
  await lab.locator('summary').click();
  const crop = lab.locator('#frame-lab-scene');
  await expect(crop).toHaveAttribute('viewBox', '0 0 320 180');
  await lab.getByRole('button',{name:'תקריב'}).press('Enter');
  await expect(crop).toHaveAttribute('viewBox', '106 42 128 72');
  await lab.getByRole('button',{name:'בדקו את הבחירה'}).click();
  await expect(lab.getByRole('status')).toContainText('כמעט לא רואים מי');
  await lab.getByRole('button',{name:'החלון הירוק בדגם'}).click();
  await expect(lab.getByRole('status')).toBeEmpty();
  await lab.getByRole('button',{name:'בדקו את הבחירה'}).click();
  await expect(lab.getByRole('status')).toContainText('תופס מקום במרכז');
  await expect(page.locator('#live-camera')).toBeHidden();
  await expect(page.locator('#start')).toBeDisabled();
  expect(progressWrites.get(page)).toEqual([]);
  await healthyAxe(page);
});

test('after six local completions show the standings link instead of a ticking clock', async ({ page, context }) => {
  const observedPosts = [];
  context.on('request', request => { if (request.method() === 'POST') observedPosts.push(request.url()); });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('finish-fixture')) return;
    sessionStorage.setItem('finish-fixture', '1');
    const key = 'nitzanim_v1_';
    localStorage.setItem(key + 'team_name', 'צוות בדיקת תצוגה');
    localStorage.setItem(key + 'hub_registered_team', 'צוות בדיקת תצוגה');
    localStorage.setItem(key + 'start_time', String(Date.now() - 10000));
    for (let i = 1; i <= 5; i++) localStorage.setItem(key + `station0${i}_complete`, i % 2 ? '1' : 'true');
  });
  await warm(page);
  const clock = page.locator('#race-timer'), saved = page.locator('#race-local-finish');
  await expect(clock).toBeVisible();
  await expect(saved).toBeHidden();
  await expect(page.locator('#map-count')).toHaveText('5/6');
  const prior = await clock.textContent();
  await expect.poll(() => clock.textContent(), { timeout: 4000 }).not.toBe(prior);
  await page.evaluate(() => {
    localStorage.setItem('nitzanim_v1_station06_complete', '1');
    window.dispatchEvent(new Event('race:station-complete'));
  });
  await expect(clock).toBeHidden();
  await expect(page.locator('#map-count')).toHaveText('6/6');
  await expect(saved.getByRole('status')).toHaveText('6 מתוך 6 שמורות במכשיר. את הזמן לדירוג בדקו בחיבור לרשת:');
  await expect(saved.getByRole('link', { name: 'לוח התוצאות' })).toHaveAttribute('href', 'https://nitzanim-learning.github.io/nitzanim-race-hub/scoreboard.html');
  await expect(page.locator('[data-race-entry-summary]')).not.toContainText('הזמן רץ');
  expect(await page.evaluate(() => localStorage.getItem('nitzanim_v1_hub_finished_at'))).toBeNull();
  await page.reload();
  await expect(saved).toBeVisible();
  await expect(clock).toBeHidden();
  const helper = await context.newPage();
  const helperURL = new URL('finish-test-helper.html', page.url()).href;
  await helper.route(helperURL, route => route.fulfill({contentType:'text/html', body:'<title>Same-origin test helper</title>'}));
  await helper.goto(helperURL);
  await helper.evaluate(() => localStorage.removeItem('nitzanim_v1_station06_complete'));
  await expect(clock).toBeVisible();
  await expect(saved).toBeHidden();
  await helper.evaluate(() => localStorage.setItem('nitzanim_v1_station06_complete', 'true'));
  await expect(clock).toBeHidden();
  await expect(saved).toBeVisible();
  await helper.close();
  expect(observedPosts.filter(url => url.includes('/rest/v1/race_progress'))).toEqual([]);
});

test('RTL, visible progress map, optional sound and accessible entry', async ({page}, info) => {
  await warm(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toHaveText('0/6');
  if (await page.locator('#global-count').count()) await expect(page.locator('#global-count')).toContainText('קבוצה אחת');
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
  const frameTip = page.locator('#objects-frame-tip');
  await expect(frameTip).toBeVisible();
  await frameTip.locator('summary').click();
  await expect(frameTip).toContainText('השאירו פינה פנויה');
  if (process.env.STATION02_SCREENSHOTS) await frameTip.screenshot({path:`/downloads/station02-framing-${info.project.name}.png`});
  await frameTip.locator('summary').click();
  await expect(page.locator('#photo-privacy-review')).toBeHidden();
  await page.locator('#camera').click();
  await expect(page.locator('#capture')).toBeEnabled();
  await page.locator('#capture').click();
  await expect(page.locator('#preview')).toBeVisible();
  await expect(page.locator('#photo-privacy-review')).toContainText('השתקפויות');
  if (process.env.STATION02_SCREENSHOTS) await page.locator('.artboard').screenshot({path:`/downloads/station02-privacy-${info.project.name}.png`});
  expect(await page.evaluate(() => ({audio: window.cameraConstraint.audio, track: window.mockTrack.readyState}))).toEqual({audio: false, track: 'ended'});
  await expect(page.locator('#frames button')).toHaveCount(3);
  await expect(page.locator('#photo-optional-editor')).not.toHaveAttribute('open');
  await page.locator('#photo-optional-editor summary').click();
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
  if (await page.locator('#finish-more').count()) await page.locator('#finish-more summary').click();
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
  await page.locator('#staff-pin').fill(syntheticPin);
  await page.locator('#staff-form button[type="submit"]').click();
  if (await page.locator('#staff-menu').count()) {
    await expect(page.locator('#staff-menu')).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key), own)).toBeNull();
    await page.locator('#staff-code').click();
    await expect(page.locator('[data-station-practice]')).toBeHidden();
  }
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

async function selectSolid(page, name, color, width, height) {
  const png = Buffer.from(await page.evaluate(({color,width,height}) => {
    const source = document.createElement('canvas'); source.width = width; source.height = height;
    const ctx = source.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0,0,width,height);
    return source.toDataURL().split(',')[1];
  }, {color,width,height}), 'base64');
  await page.locator('#gallery').setInputFiles({name:`${name}.png`,mimeType:'image/png',buffer:png});
}

test('triptych fits three portraits/landscapes in RTL, exports privately offline, saves only on local opt-in', async ({page,context}, info) => {
  await installMockCamera(page,false);
  await page.addInitScript(() => {
    localStorage.setItem('nitzanim_v1_team_name','צוות צילום');
    localStorage.setItem('nitzanim_v1_hub_registered_team','צוות צילום');
    localStorage.setItem('nitzanim_v1_start_time',String(Date.now()-90000));
  });
  await warm(page);
  test.skip(!(await page.locator('#capture-modes').count()), 'Staged before V5 activation');
  await expect(page.locator('#v5-greeting')).toContainText('צוות צילום');
  await expect(page.locator('#race-elapsed')).toHaveText(/^00:01:[345][0-9]$/);
  await context.setOffline(true);
  await page.reload();
  await enterStudio(page);
  const requests = [];
  context.on('request', req => { if (/^https?:/.test(req.url())) requests.push(req.url()); });
  if (await page.locator('#capture-more:not([open])').count()) await page.locator('#capture-more summary').click();
  await page.locator('[data-photo-mode="story"]').click();
  await page.locator('#camera').click();
  await expect(page.locator('#photo-status')).toContainText('לא הצלחנו לפתוח');
  await selectSolid(page,'one','#e04040',175,120);
  await expect(page.locator('#story-count')).toContainText('1 מתוך 3');
  await expect(page.locator('#save')).toBeDisabled();
  await selectSolid(page,'two','#54a565',110,175);
  await expect(page.locator('#story-count')).toContainText('2 מתוך 3');
  await page.locator('#story-undo').click();
  await expect(page.locator('#story-count')).toContainText('1 מתוך 3');
  await selectSolid(page,'two','#54a565',110,175);
  await expect(page.locator('#story-count')).toContainText('2 מתוך 3');
  await selectSolid(page,'three','#4561bf',190,115);
  await expect(page.locator('#story-count')).toContainText('3 מתוך 3');
  const rgb = await page.locator('#preview').evaluate(card => [864,540,200].map(x => [...card.getContext('2d').getImageData(x,225,1,1).data].slice(0,3)));
  expect(rgb).toEqual([[224,64,64],[84,165,101],[69,97,191]]);
  const order = page.locator('#story-order');
  await order.locator('summary').click();
  await page.evaluate(() => {
    window.framesRendered = [];
    const original = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
      if (this.canvas.id === 'preview' && /^[1-3]\. /.test(text)) window.framesRendered.push(text);
      return original.call(this,text,...args);
    };
  });
  await page.locator('#story-caption-a').fill('רעיון');
  await page.locator('#story-caption-b').fill('ניסיון');
  await page.locator('#story-caption-c').fill('שותפות');
  await page.locator('[data-story-swap="0"]').click();
  await expect(page.locator('#photo-status')).toContainText('החליפו מקום');
  await page.locator('[data-story-swap="1"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#story-count')).toContainText('3 מתוך 3');
  const edited = await page.locator('#preview').evaluate(card => [864,540,200].map(x => [...card.getContext('2d').getImageData(x,225,1,1).data].slice(0,3)));
  expect(edited).toEqual([[84,165,101],[69,97,191],[224,64,64]]);
  await expect(page.locator('#story-caption-a')).toHaveValue('ניסיון');
  await expect(page.locator('#story-caption-b')).toHaveValue('שותפות');
  await expect(page.locator('#story-caption-c')).toHaveValue('רעיון');
  expect(await page.evaluate(()=>window.framesRendered.slice(-3))).toEqual(['1. ניסיון','2. שותפות','3. רעיון']);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('שותפות');
  if (process.env.CAPTURE_ORDER) {
    await order.evaluate(n=>n.scrollIntoView({block:'center'}));
    await page.screenshot({path:`/downloads/photo-story-order-${info.project.name}.png`,animations:'disabled'});
  }
  await page.locator('#photo-optional-editor summary').click();
  await page.locator('#frames button').nth(1).click();
  await page.locator('#stickers button').first().click();
  await page.locator('#caption').fill('מסע בשלוש תמונות');
  const preview = page.locator('#preview');
  const audience = page.locator('#story-audience');
  const png64 = () => preview.evaluate(card=>card.toDataURL('image/png').split(',')[1]);
  const captioned = await png64();
  const paintedCount = await page.evaluate(()=>window.framesRendered.length);
  await audience.getByRole('button',{name:'הסתירו כיתובים בתצוגה'}).press('Enter');
  await expect(audience.getByRole('status')).toContainText('מוצגות התמונות בלבד');
  await expect(preview).toHaveAccessibleName('תצוגה של שלוש התמונות בלי הכיתובים');
  expect(await page.evaluate(()=>window.framesRendered.length)).toBe(paintedCount);
  expect(await png64()).not.toBe(captioned);
  await page.locator('#story-caption-c').fill('רעיון משותף');
  await expect(preview).toHaveAccessibleName('תצוגה של שלוש התמונות בלי הכיתובים');
  expect(await page.evaluate(()=>window.framesRendered.length)).toBe(paintedCount);
  if(process.env.CAPTURE_VIEWER){
    await audience.getByRole('button',{name:'גלו כיתובים בתצוגה'}).evaluate(n=>n.focus({preventScroll:true}));
    await page.emulateMedia({reducedMotion:'reduce'});
    await preview.evaluate(n=>window.scrollTo({top:window.scrollY+n.getBoundingClientRect().top-26,behavior:'instant'}));
    await page.screenshot({path:`/downloads/photo-viewer-${info.project.name}.png`,animations:'disabled'});
  }
  await healthyAxe(page);
  const readSaved = () => page.evaluate(() => new Promise((resolve,reject) => {
    const open = indexedDB.open('nitzanim_v5_journey',1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('artifacts').objectStore('artifacts').get('station02-photo');
      request.onerror = () => { db.close(); reject(request.error); };
      request.onsuccess = () => { db.close(); resolve(request.result ? {team: request.result.team, type: request.result.blob.type} : null); };
    };
  }));
  const downloaded = await pngDownload(page);
  await audience.getByRole('button',{name:'גלו כיתובים בתצוגה'}).click();
  await expect(audience.getByRole('status')).toContainText('הכיתובים מוצגים שוב');
  expect(await page.evaluate(()=>window.framesRendered.slice(-3))).toEqual(['1. ניסיון','2. שותפות','3. רעיון משותף']);
  const decoded = await preview.evaluate(async (card, png) => {
    const bytes = Uint8Array.from(atob(png), ch => ch.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], {type:'image/png'}));
    const output = document.createElement('canvas');
    output.width = bitmap.width;
    output.height = bitmap.height;
    const ctx = output.getContext('2d');
    ctx.drawImage(bitmap,0,0);
    bitmap.close();
    const expected = card.getContext('2d').getImageData(0,0,card.width,card.height).data;
    const got = ctx.getImageData(0,0,output.width,output.height).data;
    return {sameSize:card.width === output.width && card.height === output.height, differences:got.reduce((n,v,i)=>n+(v!==expected[i]),0)};
  }, downloaded.toString('base64'));
  expect(decoded).toEqual({sameSize:true,differences:0});
  expect(await readSaved()).toBeNull();
  await page.locator('#journey-save').click();
  await expect(page.locator('#journey-status')).toContainText('נשמר');
  expect(await readSaved()).toEqual({team:'צוות צילום',type:'image/png'});
  if (process.env.STATION02_SCREENSHOTS) await page.locator('#studio-panel').screenshot({path: `${process.env.STATION02_SCREENSHOTS}/station02-story-${info.project.name}.png`, animations: 'disabled'});
  await page.locator('#journey-delete').click();
  await expect(page.locator('#journey-status')).toContainText('נמחק');
  expect(await readSaved()).toBeNull();
  expect(requests).toEqual([]);
});

test('boomerang captures three live frames, GIF plays forward and back, reduced flash and cancellation', async ({page,context}, info) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await installMockCamera(page);
  await warm(page);
  test.skip(!(await page.locator('#capture-modes').count()), 'Staged before V5 activation');
  await enterStudio(page);
  const requests = [];
  context.on('request', req => { if (/^https?:/.test(req.url())) requests.push(req.url()); });
  if (await page.locator('#capture-more:not([open])').count()) await page.locator('#capture-more summary').click();
  await page.locator('[data-photo-mode="burst"]').click();
  await page.locator('#camera').click();
  await page.locator('#capture').click();
  await expect(page.locator('#camera-count')).toHaveText('3');
  await page.locator('#stop-camera').click();
  await expect(page.locator('#save-gif')).toBeDisabled();
  await page.locator('#camera').click();
  await page.evaluate(() => {
    window.flashSeen = false;
    new MutationObserver(() => { if (!document.getElementById('camera-flash').hidden) window.flashSeen = true; }).observe(document.getElementById('camera-flash'),{attributes:true});
  });
  await page.locator('#capture').click();
  await expect(page.locator('#camera-count')).toHaveText('3');
  await expect(page.locator('#camera-count')).toHaveText('2');
  await expect(page.locator('#camera-count')).toHaveText('1');
  await expect(page.locator('#save-gif')).toBeEnabled();
  expect(await page.evaluate(() => window.flashSeen)).toBe(false);
  const waiting = page.waitForEvent('download');
  await page.locator('#save-gif').click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe('nitzanim-boomerang.gif');
  const data = await readFile(await download.path());
  expect(data.toString('ascii',0,6)).toBe('GIF89a');
  const frames = await page.evaluate(async base64 => {
    const bytes = Uint8Array.from(atob(base64), x => x.charCodeAt(0));
    const decoder = new ImageDecoder({data:bytes,type:'image/gif'});
    await decoder.tracks.ready;
    const total = decoder.tracks.selectedTrack.frameCount, result = [];
    const c = document.createElement('canvas');
    for (let frameIndex=0; frameIndex<total; frameIndex++) {
      const {image} = await decoder.decode({frameIndex});
      c.width = image.displayWidth; c.height = image.displayHeight;
      c.getContext('2d').drawImage(image,0,0); result.push(c.toDataURL()); image.close();
    }
    decoder.close(); return result;
  }, data.toString('base64'));
  expect(frames).toHaveLength(4);
  expect(new Set(frames).size).toBe(3);
  expect(frames[1]).toBe(frames[3]);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => window.mockTrack.readyState)).toBe('ended');
  if (process.env.STATION02_SCREENSHOTS) await download.saveAs(`${process.env.STATION02_SCREENSHOTS}/station02-boomerang-${info.project.name}.gif`);
});

test('demo is isolated, explicit facilitator release reports once, optional quiz returns to free-scan map', async ({page}) => {
  await warm(page);
  test.skip(!(await page.locator('#capture-modes').count()), 'Staged before V5 activation');
  await openStaff(page);
  await page.locator('#staff-pin').fill(syntheticPin);
  await page.locator('#staff-form button[type="submit"]').click();
  await expect(page.locator('#staff-menu')).toBeVisible();
  await healthyAxe(page);
  await page.locator('#staff-demo').click();
  await expect(page.locator('#demo-banner,.demo-banner')).toHaveText('מצב הדגמה');
  await page.locator('#demo-next').click();
  await expect(page.locator('#demo-art')).toBeVisible();
  await page.locator('#demo-next').click();
  await expect(page.locator('#demo-stage')).toContainText('NIZ-2M4');
  await healthyAxe(page);
  await page.locator('#demo-close').click();
  expect(await page.evaluate(key => localStorage.getItem(key), own)).toBeNull();
  expect(progressWrites.get(page)).toEqual([]);
  await openStaff(page);
  await page.locator('#staff-pin').fill(syntheticPin);
  await page.locator('#staff-form button[type="submit"]').click();
  await page.locator('#staff-release').click();
  await expect(page.locator('#v5-complete')).toBeVisible();
  await expect(page.locator('.secret-letter span[aria-hidden]')).toHaveText('י');
  await expect(page.locator('#album-bonus')).toBeVisible();
  await expect.poll(() => progressWrites.get(page)).toEqual([{team_name:'קבוצה',station:2}]);
  const practice = page.locator('[data-station-practice]');
  const timeBefore = await page.evaluate(() => localStorage.getItem('nitzanim_v1_start_time'));
  await expect(practice).toBeVisible();
  await practice.locator('summary').click();
  await expect(practice).toContainText('אין צורך במצלמה');
  await practice.locator('[data-practice-skip]').click();
  await expect(practice).not.toHaveAttribute('open', '');
  expect(progressWrites.get(page)).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('nitzanim_v1_start_time'))).toBe(timeBefore);

  await page.route('**/nitzanim-race-hub/', route => route.fulfill({body:'test destination',contentType:'text/plain'}));
  await page.locator('#next').click();
  await expect(page.locator('#trivia-dialog')).toBeVisible();
  await expect(page.locator('#trivia-answers button')).toHaveCount(3);
  await healthyAxe(page);
  await page.locator('#trivia-skip').click();
  await expect(page).toHaveURL(new RegExp(`${nextStation}$`));
});

test('shared facilitator PIN advances one phase without completing the station', async ({page}) => {
  await warm(page);
  const help = page.locator('#challenge-panel .race-assist-button');
  await help.click();
  const dialog = page.locator('.race-assist-dialog');
  await dialog.locator('input').fill('1111');
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.getByRole('status')).toContainText('הקוד לא מתאים');
  await expect(page.locator('#studio-panel')).toBeHidden();
  await dialog.locator('input').fill(syntheticPin);
  await dialog.locator('button[type=submit]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#studio-panel')).toBeVisible();
  await expect(page.locator('#finish-panel')).toBeHidden();
  await expect(page.locator('[data-station-practice]')).toBeHidden();
  expect(await page.evaluate(key => localStorage.getItem(key), own)).toBeNull();
  expect(progressWrites.get(page)).toEqual([]);
});

test('equal photo choices, visible safety, clear lock and completion copy, and one-page print', async ({page}, info) => {
  await warm(page);
  test.skip(!(await page.locator('#photo-subject').count()), 'Staged before station UX activation');
  const route = page.locator('#photo-subject button');
  await expect(route).toHaveCount(2);
  const sizes = await route.evaluateAll(els => els.map(e => [e.offsetWidth,e.offsetHeight]));
  expect(Math.abs(sizes[0][0] - sizes[1][0])).toBeLessThanOrEqual(1);
  expect(sizes.every(([w,h]) => w >= 44 && h >= 44)).toBe(true);
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('#start-lock')).toContainText('בחרו מה מצלמות.');
  await page.locator('#shuffle').click();
  await route.first().click();
  await expect(route.first()).toHaveAttribute('aria-pressed','true');
  await expect(route.first().locator('.ux-selected')).toBeVisible();
  await route.last().click();
  await expect(route.first()).toHaveAttribute('aria-pressed','false');
  await expect(route.last()).toHaveAttribute('aria-pressed','true');
  for (const id of ['#safety-ok', '#safety-space']) await page.locator(id).check();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('#start-lock')).toHaveText('אשרו שכל מי שמופיעה בצילום הסכימה.');
  if (process.env.STATION02_SCREENSHOTS) await page.locator('#challenge-panel').screenshot({path:`${process.env.STATION02_SCREENSHOTS}/station02-choices-${info.project.name}.png`,animations:'disabled'});
  await healthyAxe(page);
  await page.locator('#safety-consent').check();
  await page.locator('#start').click();
  await expect(page.locator('#subject-reminder')).toContainText('לא רואים פנים');
  await expect(page.locator('#save-lock')).toContainText('צלמו תמונה');
  await syntheticGallery(page);
  await pngDownload(page);
  await expect(page.locator('#show-facilitator')).toHaveText('הציגו למדריכה');
  await expect(page.locator('#completion-card')).toBeHidden();
  await expect(page.locator('#unlock-lock')).toContainText('חסר אישור מהמדריכה');
  await page.locator('#approved').check();
  await page.locator('#unlock').click();
  await expect(page.locator('#completed-title')).toContainText('סיימתן');
  await expect(page.locator('#v5-complete')).toContainText('שמרו את האות לסוף');
  await expect(page.locator('#next')).toHaveText('למפת המרוץ ←');
  await healthyAxe(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.STATION02_SCREENSHOTS) await page.locator('#finish-panel').screenshot({path:`${process.env.STATION02_SCREENSHOTS}/station02-finish-${info.project.name}.png`,animations:'disabled'});
  const print = await page.pdf({...(process.env.STATION02_SCREENSHOTS ? {path:`${process.env.STATION02_SCREENSHOTS}/station02-print-${info.project.name}.pdf`} : {}), preferCSSPageSize:true});
  expect([...print.toString('latin1').matchAll(/\/Type\s*\/Page\b/g)]).toHaveLength(1);
});

test('facilitator keyboard and pointer hold; hints reset on activity and phase', async ({page}) => {
  await warm(page);
  const logo = page.locator('#brand');
  const dialog = page.locator('#staff-dialog');
  for (const key of ['Enter', 'Space']) {
    await logo.press(key);
    await expect(dialog).toBeVisible({timeout: 600});
    await expect(page.locator('#staff-pin')).toBeFocused();
    await page.locator('#staff-close').click();
  }
  await logo.click({delay: 120});
  await expect(dialog).toBeHidden();
  await logo.click({delay: 1650});
  await expect(dialog).toBeVisible();
  await page.locator('#staff-close').click();

  await page.clock.install();
  const hint = page.locator('#station-hint');
  await page.locator('#shuffle').click();
  await expect(hint).toBeHidden();
  await page.clock.fastForward(90000);
  await page.locator('#shuffle').click();
  await page.clock.fastForward(90000);
  await expect(hint).toBeHidden();
  await page.clock.fastForward(91000);
  const hintButton = hint.locator('button');
  await hintButton.click();
  await expect(hint.locator('[role=status]')).toContainText('כרטיס אתגר');
  await hintButton.click();
  await expect(hint.locator('[role=status]')).toContainText('הבטיחות וההסכמה');
  await expect(hintButton).toHaveAttribute('aria-disabled','true');
  await enterStudio(page);
  await expect(hint).toBeHidden();
  await page.clock.fastForward(181000);
  await hintButton.click();
  await expect(hint.locator('[role=status]')).toContainText('לפני הצילום');
});

test('victory chime plays once, only with opted-in sound', async ({page}) => {
  await page.addInitScript(() => {
    window.played = [];
    const proto = AudioContext.prototype;
    const original = proto.createOscillator;
    proto.createOscillator = function() {
      const tone = original.call(this);
      const start = tone.start;
      tone.start = (...args) => { window.played.push(tone.frequency.value); start.apply(tone,args); };
      return tone;
    };
  });
  await warm(page);
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','true');
  await page.evaluate(() => { window.played.length = 0; window.RaceV4.markComplete(); window.RaceV4.markComplete(); });
  expect(await page.evaluate(() => window.played.map(Math.round))).toEqual([523,659,784,1047]);
  await page.reload();
  expect(await page.evaluate(() => window.played)).toEqual([]);
  await page.evaluate(key => localStorage.removeItem(key), own);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','false');
  await page.evaluate(() => window.RaceV4.markComplete());
  expect(await page.evaluate(() => window.played)).toEqual([]);
});

test('one-photo short route reaches save and approval without opening extras', async ({page}, info) => {
  await installMockCamera(page);
  await warm(page);
  await expect(page.locator('#photo-race-path')).toContainText('צלמו תמונה אחת');
  await expect(page.locator('#frame-lab')).not.toHaveAttribute('open');
  await enterStudio(page);
  await expect(page.locator('[data-photo-mode=still]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#capture-more')).not.toHaveAttribute('open');
  await expect(page.locator('#photo-optional-editor')).not.toHaveAttribute('open');
  await page.locator('#camera').click();
  await page.locator('#capture').click();
  await expect(page.locator('#photo-privacy-review')).toBeVisible();
  await expect(page.locator('#save')).toBeEnabled();
  expect(await page.locator('#photo-optional-editor').evaluate(editor=>Boolean(document.querySelector('#save').compareDocumentPosition(editor)&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.locator('#studio-now')).toContainText('לא צריך לערוך אותו');
  if(process.env.SHORT_ROUTE_SCREENSHOTS) {
    await page.locator('#save').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    await page.screenshot({path:`/downloads/station02-short-route-${info.project.name}.png`,animations:'disabled'});
  }
  await pngDownload(page);
  await expect(page.locator('#approved')).toBeVisible();
  await expect(page.locator('#unlock')).toBeDisabled();
  expect(progressWrites.get(page)).toEqual([]);
  await page.locator('#approved').check();
  await page.locator('#unlock').click();
  await expect(page.locator('#pass-code')).toHaveText('NIZ-2M4');
  await expect.poll(()=>progressWrites.get(page)).toHaveLength(1);
});

test('one person can choose any object challenge, download and finish without facilitator or race progress', async ({page}, info) => {
  await installMockCamera(page);
  await warm(page);
  await page.getByRole('link', {name:'בדיקה לבד במכשיר אחד'}).click();
  await expect(page).toHaveURL(/\?solo=1$/);
  await expect(page.locator('#solo-active')).toBeVisible();
  await expect(page.locator('[data-subject=faces]')).toBeHidden();
  const getOfficial = () => page.evaluate(() => [localStorage.getItem('nitzanim_v1_station02_complete'),localStorage.getItem('nitzanim_v1_start_time'),localStorage.getItem('nitzanim_v1_race02_passed'),localStorage.getItem('nitzanim_v1_race02_challenge')]);
  const before = await getOfficial();
  for (const [index, word] of ['שני חפצים בגבהים שונים','קשת','מעז לדבר','עפרונות'].entries()) {
    await page.locator('#cards button').nth(index).click();
    await expect(page.locator('#challenge-copy')).toContainText(word);
    await expect(page.locator('#start')).toBeDisabled();
  }
  for (const id of ['#safety-ok','#safety-space','#safety-consent']) await page.locator(id).check();
  await page.locator('#start').click();
  await page.locator('#camera').click();
  await page.locator('#capture').click();
  await expect(page.locator('#photo-privacy-review')).toBeVisible();
  await pngDownload(page);
  await expect(page.locator('#approved')).toBeHidden();
  await expect(page.locator('#unlock')).toBeHidden();
  await expect(page.locator('#journey-actions')).toBeHidden();
  await page.locator('#solo-review').click();
  await expect(page.locator('#solo-result')).toBeFocused();
  await expect(page.locator('#solo-result')).toContainText('לא נרשמה תוצאה');
  await expect(page.locator('#practice-02')).toBeVisible();
  await expect(page.locator('#album-bonus')).toBeVisible();
  await expect(page.locator('#pass')).toBeHidden();
  if(process.env.SOLO_CAPTURE) {
    await page.locator('#solo-result').evaluate(node=>node.scrollIntoView({block:'center'}));
    await page.screenshot({path:`/downloads/station02-solo-${info.project.name}.png`,animations:'disabled'});
  }
  expect(await getOfficial()).toEqual(before);
  expect(progressWrites.get(page)).toEqual([]);
  await page.getByRole('link',{name:'חזרה למסלול הקבוצתי'}).click();
  await expect(page.locator('#photo-race-path')).toBeVisible();
  await expect(page.locator('#challenge-copy')).toContainText('עוד לא נבחר אתגר');
});
