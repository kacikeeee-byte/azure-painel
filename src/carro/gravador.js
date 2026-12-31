/* Grava as leituras quatro vezes por segundo, para ver o gráfico depois ou rever no painel. */
import { ouve, emite } from '../nucleo/eventos.js';
import { gravacoes } from '../nucleo/armazem.js';
import { le, ligado, con, ehDemo } from '../nucleo/estado.js';
import { marcha } from './motor.js';
import { F30 } from '../nucleo/modelo.js';
export const KS = [
  'r',
  'v',
  'agua',
  'adm',
  'bat',
  'carga',
  'acel',
  'avanco',
  'maf',
  'cons',
  'med',
  'lh',
  'stft1',
  'ltft1',
  'stft2',
  'ltft2',
  'oleo',
  'g',
];
if (F30) KS.splice(KS.indexOf('stft2'), 2, 'turbo', 'pot');
const MAX = 3 * 3600;
export let gravando = null;
export function comeca() {
  if (gravando || !ligado() || con.fonte === 'replay') return false;
  gravando = {
    id: 'g' + Date.now(),
    d: new Date().toISOString(),
    t0: performance.now(),
    fonte: con.fonte,
    km: 0,
    rows: [],
  };
  emite('gravador', gravando);
  return true;
}
/** Fecha e guarda. Devolve { id, guardado } ou null se foi curta demais. */
export async function para() {
  const g = gravando;
  gravando = null;
  emite('gravador', null);
  if (!g || g.rows.length < 12) return null;
  const usa = KS.filter((k, j) => g.rows.some(r => r[j + 1] != null)),
    idx = usa.map(k => KS.indexOf(k) + 1);
  const s = {
    id: g.id,
    d: g.d,
    fonte: g.fonte,
    km: +g.km.toFixed(2),
    k: usa,
    rows: g.rows.map(r => [r[0], ...idx.map(i => r[i])]),
  };
  return { id: s.id, guardado: await gravacoes.poe(s) };
}
export const tempoGravado = () => (gravando ? (performance.now() - gravando.t0) / 1000 : 0);
ouve('quarto', () => {
  const g = gravando;
  if (!g || !ligado()) return;
  const t = tempoGravado(),
    ult = g.rows.length ? g.rows[g.rows.length - 1][0] : t;
  g.km += ((le('v') || 0) * Math.min(1, t - ult)) / 3600;
  g.rows.push([
    +t.toFixed(2),
    ...KS.map(k => {
      if (k === 'g') {
        const m = marcha();
        return typeof m === 'number' ? m : 0;
      }
      const x = le(k);
      return x == null ? null : +x.toFixed(k === 'r' ? 0 : 1);
    }),
  ]);
  if (t > MAX) para();
});
export { ehDemo };
