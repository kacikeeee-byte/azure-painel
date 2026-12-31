/* Caixa-preta: quando um aviso dispara, guarda sozinha os 3 minutos antes e o minuto depois.
   Vira uma gravação comum, então dá para ver em gráfico, rever no painel ou mandar em planilha. */
import { ouve, emite } from '../nucleo/eventos.js';
import { gravacoes } from '../nucleo/armazem.js';
import { hist, ligado, ehDemo, con } from '../nucleo/estado.js';
import { KS } from './gravador.js';
import { marcha } from './motor.js';

const ANTES = 180,
  DEPOIS = 60,
  GUARDA = 12 /* as mais antigas saem; as que você gravou nunca são apagadas */,
  VALE = 12; /* segundos em que uma leitura ainda descreve o momento: a mais lenta vem a cada 7 */
/* avisos sem um "momento": motor desligado ou conclusão de várias viagens */
const SEM_MOMENTO = /^(batrep|termo|sonda\d|cat\d|tend_.+)$/;

/** Linhas de meio em meio segundo a partir da memória das leituras. `h`: { canal: [[ms, valor], …] }. */
export function linhasDe(h, ini, fim, ks = KS) {
  const pos = {},
    R = [];
  for (let t = ini; t <= fim; t += 500) {
    const val = {};
    for (const k of ks) {
      const L = h[k];
      if (!L) continue;
      let i = pos[k] ?? -1;
      while (i + 1 < L.length && L[i + 1][0] <= t) i++;
      pos[k] = i;
      if (i >= 0 && t - L[i][0] <= VALE * 1000) val[k] = L[i][1];
    }
    const m = val.r != null && val.v != null ? marcha(val.r, val.v) : null;
    R.push([
      (t - ini) / 1000,
      ...ks.map(k =>
        k === 'g' ? (typeof m === 'number' ? m : 0) : val[k] == null ? null : +val[k].toFixed(k === 'r' ? 0 : 1),
      ),
    ]);
  }
  return R;
}
let p = null; /* a que está sendo guardada agora */
async function guarda() {
  const q = p,
    agora = performance.now(),
    pri = Math.min(...Object.values(hist).map(L => (L.length ? L[0][0] : Infinity))),
    ini = Math.max(q.t - ANTES * 1000, pri),
    /* com o celular bloqueado o relógio para: sem este teto viriam minutos de linhas vazias */
    fim = Math.min(agora, q.t + DEPOIS * 1000 + 2000),
    rows = linhasDe(hist, ini, fim);
  if (rows.length < 6) return;
  const usa = KS.filter((k, j) => k !== 'g' && rows.some(r => r[j + 1] != null)),
    ks = [...usa, 'g'],
    idx = ks.map(k => KS.indexOf(k) + 1),
    iv = KS.indexOf('v') + 1;
  await gravacoes.poe({
    id: q.id,
    d: new Date(q.d - (q.t - ini)).toISOString(),
    fonte: con.fonte,
    km: +(rows.reduce((s, r) => s + (r[iv] || 0), 0) / 7200).toFixed(2),
    k: ks,
    rows: rows.map(r => [r[0], ...idx.map(i => r[i])]),
    auto: { t: (q.t - ini) / 1000, titulo: q.titulo, nv: q.nv, outros: q.outros },
  });
  emite('gravou', { id: q.id });
}
async function fecha() {
  if (!p) return;
  clearTimeout(p.tm);
  const f = guarda();
  p = null;
  await f;
  const L = (await gravacoes.lista()).filter(g => g.auto);
  for (const g of L.slice(GUARDA)) await gravacoes.apaga(g.id);
}
ouve('aviso', a => {
  if (!a || !ligado() || ehDemo() || con.fonte === 'replay' || SEM_MOMENTO.test(a.id)) return;
  /* outro aviso no mesmo minuto entra na mesma gravação */
  if (p) {
    a.g = p.id;
    if (!p.outros.includes(a.titulo) && a.titulo !== p.titulo) p.outros.push(a.titulo);
    return;
  }
  p = {
    id: 'c' + a.d,
    d: a.d,
    t: performance.now(),
    titulo: a.titulo,
    nv: a.nv,
    outros: [],
  };
  a.g = p.id;
  p.tm = setTimeout(fecha, DEPOIS * 1000);
  /* o que veio antes já fica guardado, caso o app feche ou o motor apague agora */
  guarda();
});
ouve('origem', fecha);
ouve('conexao', () => {
  if (p && con.estado === 'off') fecha();
});
