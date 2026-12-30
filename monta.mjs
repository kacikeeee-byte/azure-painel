/* Junta o código de src/ no site pronto, na pasta site/. Uso: npm run monta */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VERSAO = JSON.parse(readFileSync('package.json', 'utf8')).version.replace(/\.0$/, ''),
  S = 'site',
  rapido = process.argv.includes('--teste');
rmSync(S, { recursive: true, force: true });
mkdirSync(S);

const monta = def =>
  build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    target: ['safari15', 'chrome100'],
    minify: !rapido,
    define: def,
    write: false,
    legalComments: 'none',
  }).then(r => r.outputFiles[0].text);
const css = (
  await build({
    entryPoints: ['src/app.css'],
    bundle: true,
    minify: !rapido,
    target: ['safari15', 'chrome100'],
    external: ['*.woff2'],
    write: false,
  })
).outputFiles[0].text;
/* o número da montagem muda sozinho quando qualquer código muda */
const base = await monta({ __VERSAO__: JSON.stringify(VERSAO), __MONTAGEM__: '"x"', __TESTE__: String(rapido) });
const id = createHash('sha256')
  .update(base + css + readFileSync('src/index.html') + readFileSync('src/sw.js'))
  .digest('hex')
  .slice(0, 8);
writeFileSync(
  join(S, 'app.js'),
  await monta({ __VERSAO__: JSON.stringify(VERSAO), __MONTAGEM__: JSON.stringify(id), __TESTE__: String(rapido) }),
);
writeFileSync(join(S, 'app.css'), css);
writeFileSync(join(S, 'index.html'), readFileSync('src/index.html', 'utf8').replaceAll('__MONTAGEM__', id));

const FONTES = ['b612-latin-400-normal.woff2', 'b612-latin-700-normal.woff2'],
  ICONES = ['icone-180.png', 'icone-192.png', 'icone-512.png'];
const lista = [
  './index.html',
  `./app.js?v=${id}`,
  `./app.css?v=${id}`,
  './manifest.webmanifest',
  ...ICONES.map(i => './' + i),
  ...FONTES.map(f => './fontes/' + f),
];
writeFileSync(
  join(S, 'sw.js'),
  readFileSync('src/sw.js', 'utf8').replace('__MONTAGEM__', id).replace('__ARQUIVOS__', JSON.stringify(lista)),
);
writeFileSync(
  join(S, 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: 'Azure',
      short_name: 'Azure',
      description: 'Painel OBD2 da BMW E46',
      lang: 'pt-BR',
      id: './',
      start_url: './',
      scope: './',
      display: 'fullscreen',
      display_override: ['fullscreen', 'standalone'],
      orientation: 'any',
      background_color: '#000000',
      theme_color: '#000000',
      icons: [
        { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    1,
  ),
);
for (const i of ICONES) cpSync(i, join(S, i));
/* fontes/ e skins/ inteiras: a versão anterior, em classico/, também usa */
for (const d of ['fontes', 'skins', 'classico']) if (existsSync(d)) cpSync(d, join(S, d), { recursive: true });
writeFileSync(join(S, '.nojekyll'), '');
const kb = n => Math.round(n / 1024) + ' KB';
console.log(
  `Azure ${VERSAO}, montagem ${id}: app.js ${kb(readFileSync(join(S, 'app.js')).length)}, app.css ${kb(css.length)}, ${readdirSync(join(S, 'skins')).length} imagens`,
);
