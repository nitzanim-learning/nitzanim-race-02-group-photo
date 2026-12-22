import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
const html = await readFile('index.html', 'utf8');
const json = JSON.parse(await readFile('data/photo-challenges.json', 'utf8'));
const backup = html.match(/<script type="application\/json" id="photo-content-backup">(.*?)<\/script>/s)?.[1];
assert.ok(backup, 'Missing offline challenge snapshot');
assert.deepEqual(JSON.parse(backup), json, 'The offline challenge snapshot and JSON differ');
for (const [, url] of html.matchAll(/(?:href|src)="((?:css|js|assets)\/[^"?#]+)"/g)) await access(url);
console.log('Offline snapshot and local asset links match.');
