/* O que cada lugar do painel mostra: leituras do carro e contas do app, com o mesmo formato. */
import { fx, hora, milhar, real } from '../../nucleo/util.js';
import { aj } from '../../nucleo/armazem.js';
import { le, nivel } from '../../nucleo/estado.js';
import { CANAIS } from '../../carro/canais.js';
import { consumoAgora, media, mediaViagem, tanque } from '../../carro/consumo.js';
import { resumoAtual, custo } from '../../carro/viagem.js';

const viagem = () => {
  const a = resumoAtual();
  return a ? fx(a.dist, 1) : '—';
};
/** Contas do app que não têm escala, só número. Servem para os cantos. */
export const EXTRAS = {
  media: { n: 'Consumo médio só desta viagem', c: 'Na viagem', u: 'km/l', x: () => fx(mediaViagem(), 1) },
  aut: {
    n: 'Autonomia',
    c: 'Autonomia',
    u: 'km',
    x: () => {
      const t = tanque();
      return t && t.aut != null ? milhar(t.aut) : '—';
    },
    /* reserva: abaixo de 12% do tanque */
    nv: () => {
      const t = tanque();
      return !t || t.f == null || t.f >= 0.12 ? '' : t.f < 0.06 ? 'al' : 'av';
    },
  },
  viagem: { n: 'Distância da viagem', c: 'Viagem', u: 'km', x: viagem },
  gasto: {
    n: 'Gasto da viagem',
    c: 'Gasto',
    u: '',
    x: () => {
      const a = resumoAtual();
      return a && aj.preco ? real(custo(a) || 0) : '—';
    },
  },
  hora: { n: 'Hora', c: 'Hora', u: '', x: () => hora(Date.now()) },
};
/* a média é uma leitura com escala, mas não vem do carro na hora: vale também desconectado, e um gráfico dela seria uma reta */
const MED = { n: CANAIS.med.n, c: CANAIS.med.c, u: 'km/l', x: () => fx(media(), 1) };
/** Conta do app sem gráfico de 3 minutos, ou undefined. */
export const semGrafico = k => (k === 'med' ? MED : EXTRAS[k]);
/** { c: nome curto, t: texto, u: unidade, x: número, nv: '', 'av' ou 'al' } */
export function leitura(k) {
  if (k === 'cons') {
    const c = consumoAgora();
    return { c: CANAIS.cons.c, t: c ? c.t : '—', u: c ? c.u : 'km/l', x: le('cons'), nv: '' };
  }
  if (k === 'med') return { c: MED.c, t: MED.x(), u: MED.u, x: media(), nv: '' };
  const e = EXTRAS[k];
  if (e) return { c: e.c, t: e.x(), u: e.u, nv: e.nv ? e.nv() : '' };
  const c = CANAIS[k],
    x = le(k);
  return { c: c.c, t: fx(x, c.d), u: c.u, x, nv: nivel(k, x) };
}
/** Leituras do carro de que cada conta depende, para pedir essas com mais frequência. */
const BASE = Object.fromEntries(['med', 'cons', 'lh', 'pot', 'media', 'aut', 'gasto'].map(k => [k, ['maf', 'vaz', 'abs', ...(k === 'pot' ? ['torq'] : [])]]));
export const comBase = L => new Set(L.flatMap(k => [k, ...(BASE[k] || [])]));
