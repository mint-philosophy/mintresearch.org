// Rebuild the Data Dash module used by the static page (not the website's Astro routes).
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const original = new URL('src/pages-archive/data-dash-original.astro', root);
const staticPage = new URL('public/data-dash/index.html', root);
const code = (await readFile(original, 'utf8')).match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!code) throw new Error('Data Dash entry script not found in the Astro archive');

const frontier = await build({
  entryPoints: [fileURLToPath(new URL('src/game/frontier/expedition.ts', root))],
  bundle: true, minify: true, platform: 'browser', format: 'esm', target: 'es2022',
  // Keep Three's multiline shader sources as escaped strings in the distributed module.
  supported: { 'template-literal': false },
  loader: { '.css': 'text' }, write: false, legalComments: 'eof',
});
const frontierAsset = 'assets/data-dash-frontier.js';
const frontierBytes = frontier.outputFiles[0].contents;
const frontierVersion = createHash('sha256').update(frontierBytes).digest('hex').slice(0, 12);
const { outputFiles } = await build({
  stdin: {
    contents: code,
    loader: 'ts',
    sourcefile: 'data-dash-entry.ts',
    resolveDir: fileURLToPath(new URL('.', original)),
  },
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'esm',
  target: ['es2022'],
  define: { __DATA_DASH_FRONTIER_URL__: JSON.stringify(`/${frontierAsset}?v=${frontierVersion}`) },
  write: false,
  legalComments: 'eof',
});

const assets = 'assets/data-dash-game.js';
const hash = createHash('sha256').update(outputFiles[0].contents).digest('hex').slice(0, 12);
const html = await readFile(staticPage, 'utf8');
const old = /src="\/(?:_astro\/data-dash\.astro_astro_type_script_index_0_lang\.[\w-]+\.js|assets\/data-dash-game\.js\?v=[a-f0-9]+)"/g;
if ([...html.matchAll(old)].length !== 1) throw new Error('Expected one Data Dash script reference');
await writeFile(new URL(`public/${assets}`, root), outputFiles[0].contents);
await writeFile(new URL(`public/${frontierAsset}`, root), frontierBytes);
await writeFile(staticPage, html.replace(old, `src="/${assets}?v=${hash}"`));
console.log(`Data Dash: /${assets}?v=${hash}`);
