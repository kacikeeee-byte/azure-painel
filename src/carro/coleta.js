/* Pelo cabo: pergunta à MS42 tudo que ela responde (só leitura) e grava 60 s. Serve para comparar o carro ao longo do tempo. */
import { ler, guardar, PERFIL } from '../nucleo/armazem.js';
import { le, poe } from '../nucleo/estado.js';
import { espera, media, desvio, fx } from '../nucleo/util.js';
import { fala } from '../nucleo/voz.js';
import { caboAtual, exclusivo } from './conexao.js';
import { hexa, MAPA, valorDe, valores } from './ds2.js';
import { Parou } from './testes.js';

const deHexa = t => t.split(' ').map(x => parseInt(x, 16));
function resumoColeta(R) {
  const F = R.amostras.filter(a => a['0B 03']).map(a => deHexa(a['0B 03'])),
    v = (k, L = F) => L.map(f => valorDe(f, MAPA[k])).filter(x => x != null && isFinite(x)),
    Fl = F.filter(f => valorDe(f, MAPA.r) < 1100),
    r = v('r'),
    ag = v('agua');
  return {
    d: Date.now(),
    n: F.length,
    lenta: media(v('r', Fl)),
    osc: desvio(v('r', Fl)),
    rmax: r.length ? Math.max(...r) : null,
    bat: media(v('bat')),
    agua: ag.length ? ag[ag.length - 1] : null,
    adm: media(v('adm')),
    maf: media(v('maf', Fl)),
    inj: media(v('inj', Fl)),
  };
}
/** Roteiro com a mesma cara dos testes guiados. op.acelera pede 2.000 e 3.000 rpm. */
export async function coleta(T, op) {
  const c = caboAtual();
  if (!c) throw new Parou('Conecte o cabo K+DCAN primeiro.');
  return exclusivo(async () => {
    const R = {
        app: 'Azure',
        data: new Date().toISOString(),
        perfil: PERFIL,
        ident: null,
        falhas: null,
        tel: {},
        amostras: [],
        guiada: !!op.acelera,
      },
      pede = async x => {
        const r = await c.pede(x, 1200);
        await T.dorme(30);
        return r ? hexa(r) : null;
      };
    T.passo('Perguntando à central', 'Motor ligado e quente, carro parado.', { prog: 0 });
    R.ident = await pede([0x00]);
    R.falhas = await pede([0x04]);
    for (let s = 0; s <= 0x20; s++) {
      const r = await pede([0x0b, s]);
      if (r && r.split(' ')[2] === 'A0') R.tel[hexa([0x0b, s])] = r;
      T.mostra({ leitura: `${s + 1} de 33`, prog: (0.3 * s) / 33 });
    }
    const ok = Object.keys(R.tel),
      F = op.acelera
        ? [
            [0, 'Marcha lenta', 'Não acelere.'],
            [15, '2.000 rpm', 'Suba e segure.'],
            [27, '3.000 rpm', 'Suba e segure.'],
            [39, 'Solte o acelerador', 'Deixe voltar para a lenta.'],
          ]
        : [[0, 'Marcha lenta', 'Não acelere.']];
    let fz = -1,
      n = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 60000) {
      const seg = (performance.now() - t0) / 1000,
        i = F.filter(f => seg >= f[0]).length - 1;
      if (i !== fz) {
        fz = i;
        T.passo(F[i][1], F[i][2]);
      }
      const l = { t: Math.round(seg * 1000) };
      if (op.acelera) l.f = i;
      n++;
      for (const k of ok) {
        if (k !== '0B 03' && n % 6 !== 1) continue;
        const r = await c.pede(deHexa(k), 1000);
        if (r) {
          l[k] = hexa(r);
          if (k === '0B 03' && r[2] === 0xa0) {
            c.ult = r;
            /* a coleta ocupa o cabo por mais de um minuto: painel e avisos continuam vivos com estes valores */
            const o = valores(r);
            for (const q in o) poe(q, o[q], 2500);
          }
        }
      }
      R.amostras.push(l);
      await T.dorme(1);
      const rr = c.ult ? valorDe(c.ult, MAPA.r) : le('r');
      T.mostra({
        leitura: fx(rr) + ' rpm',
        nota: R.amostras.length + ' leituras gravadas',
        prog: 0.3 + (0.7 * seg) / 60,
      });
    }
    const S = resumoColeta(R);
    guardar('coletas', [S, ...ler('coletas', [])].slice(0, 12));
    fala('Coleta concluída', true);
    const f1 = (x, d, u) => fx(x, d) + ' ' + u;
    return {
      tipo: 'co',
      d: Date.now(),
      nv: 'ok',
      arquivo: { nome: 'azure-ms42-coleta.json', txt: JSON.stringify(R) },
      itens: [
        { nv: '', t: `Lenta: ${f1(S.lenta, 0, 'rpm')}, varia ${fx(S.osc)}`, d: 'Normal quente: 650 a 800 rpm.' },
        { nv: '', t: 'Fluxo de ar na lenta: ' + f1(S.maf, 1, 'g/s'), d: 'Normal quente: 3,2 a 5 g/s.' },
        { nv: '', t: 'Injeção na lenta: ' + f1(S.inj, 2, 'ms'), d: 'Normal quente: 2 a 3 ms.' },
        { nv: '', t: 'Bateria: ' + f1(S.bat, 1, 'V'), d: `${S.n} leituras de ${ok.length} tipo(s).` },
      ],
    };
  });
}

/* ---------- descobrir que bit da central é cada interruptor ---------- */
export const INTERRUPTORES = [
  ['ac', 'Ar-condicionado', 'Ligue o ar-condicionado.'],
  ['emb', 'Embreagem', 'Pise na embreagem até o fundo.'],
  ['freio', 'Freio', 'Pise no freio.'],
];
const bits = () => {
  const o = {},
    E = caboAtual() ? caboAtual().est : {};
  for (const k in E) {
    const r = E[k];
    for (let i = 3; i < r.length - 1; i++) for (let b = 0; b < 8; b++) o[k + '|' + i + '|' + b] = (r[i] >> b) & 1;
  }
  return o;
};
export async function descobre(T) {
  if (!caboAtual()) throw new Parou('Conecte o cabo K+DCAN primeiro.');
  const res = ler('ds2bits', {}),
    itens = [];
  const olha = async ms => {
    const L = [],
      t0 = performance.now();
    while (performance.now() - t0 < ms) {
      await T.dorme(250);
      L.push(bits());
    }
    return L;
  };
  let i = 0;
  for (const [k, n, tx] of INTERRUPTORES) {
    T.passo(n, 'Deixe desligado.', { prog: i / 3 });
    await T.dorme(1500);
    const a = await olha(4000);
    T.passo(n, tx, { prog: (i + 0.5) / 3 });
    await T.dorme(2500);
    const b = await olha(4000);
    const ks = Object.keys(a[0] || {}).filter(
      c => a.every(x => x[c] === a[0][c]) && b.every(x => x[c] === b[0][c]) && a[0][c] !== b[0][c],
    );
    if (ks.length) {
      const [q, by, bt] = ks[0].split('|');
      res[k] = { k: q, i: +by, b: +bt, on: b[0][ks[0]] };
      itens.push({ nv: 'ok', t: n + ': encontrado', d: `Bloco ${q}, byte ${by}, bit ${bt}.` });
    } else itens.push({ nv: 'av', t: n + ': nada mudou', d: 'A central pode não receber esse interruptor.' });
    fala('Pode soltar', true);
    await T.dorme(2000);
    i++;
  }
  guardar('ds2bits', res);
  return { tipo: 'in', d: Date.now(), nv: 'ok', itens };
}
export function interruptor(k) {
  const m = ler('ds2bits', {})[k],
    c = caboAtual();
  if (!m || !c || !c.est[m.k]) return null;
  return ((c.est[m.k][m.i] >> m.b) & 1) === m.on;
}
export { espera };
