/* Junta o código de src/ no site pronto, na pasta site/. Uso: npm run monta */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rapido = process.argv.includes('--teste'),
  PACOTE = JSON.parse(readFileSync('package.json', 'utf8')),
  /* dois aplicativos do mesmo código. O da F30 fica numa pasta dentro do site do outro */
  APPS = [
    { carro: 'e46', S: 'site', nome: 'Azure', desc: 'Painel OBD2 da BMW E46', pre: 'azure-', versao: PACOTE.version, icones: '.' },
    {
      carro: 'f30',
      S: 'site/f30',
      nome: 'Azure F30',
      desc: 'Painel OBD2 da BMW F30 2.0 turbo',
      pre: 'azuref30-',
      versao: PACOTE.versaoF30,
      icones: 'f30',
    },
  ];
rmSync('site', { recursive: true, force: true });
for (const A of APPS) await montaApp(A);

async function montaApp({ carro, S, nome, desc, pre, versao, icones }) {
const VERSAO = versao.replace(/\.0$/, '');
mkdirSync(S, { recursive: true });
const monta = def =>
  build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    target: ['safari15', 'chrome100'],
    minify: !rapido,
    define: { ...def, __CARRO__: JSON.stringify(carro) },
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
writeFileSync(join(S, 'index.html'), readFileSync('src/index.html', 'utf8').replaceAll('__MONTAGEM__', id).replaceAll('__NOME__', nome).replaceAll('__DESC__', desc));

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
  readFileSync('src/sw.js', 'utf8').replace('__MONTAGEM__', id).replace('__PRE__', pre).replace('__ARQUIVOS__', JSON.stringify(lista)),
);
writeFileSync(
  join(S, 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: nome,
      short_name: nome,
      description: desc,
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
for (const i of ICONES) cpSync(join(icones, i), join(S, i));
/* fontes/ e skins/ inteiras: a versão anterior, em classico/, também usa */
for (const d of carro === 'e46' ? ['fontes', 'skins', 'classico'] : ['fontes', 'skins']) if (existsSync(d)) cpSync(d, join(S, d), { recursive: true });
if (carro === 'e46') writeFileSync(join(S, '.nojekyll'), '');
const kb = n => Math.round(n / 1024) + ' KB';
console.log(
  `${nome} ${VERSAO}, montagem ${id}: app.js ${kb(readFileSync(join(S, 'app.js')).length)}, app.css ${kb(css.length)}, ${readdirSync(join(S, 'skins')).length} imagens`,
);
}
