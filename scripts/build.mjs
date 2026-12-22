import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { optimize } from 'svgo';

await mkdir('_site', {recursive: true});
for (const path of ['index.html', 'sw.js', 'assets', 'css', 'js', 'data']) {
  await cp(path, `_site/${path}`, {recursive: true});
}
for (const file of await readdir('assets', {recursive: true})) {
  if (!file.endsWith('.svg')) continue;
  const path = `assets/${file}`;
  const input = await readFile(path, 'utf8');
  const result = optimize(input, {path, multipass: true, plugins: [{name: 'preset-default', params: {overrides: {cleanupIds: false}}}]});
  await writeFile(`_site/${path}`, `${result.data}\n`);
}
await writeFile('_site/.nojekyll', '');
