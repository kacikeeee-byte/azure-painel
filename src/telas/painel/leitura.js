/* O que cada lugar do painel mostra: leituras do carro e contas do app, com o mesmo formato. */
import { fx, hora, milhar, real } from '../../nucleo/util.js';
import { aj } from '../../nucleo/armazem.js';
import { le, nivel } from '../../nucleo/estado.js';
import { CANAIS } from '../../carro/canais.js';
import { consumoAgora, mediaViagem, tanque } from '../../carro/consumo.js';
import { resumoAtual, custo } from '../../carro/viagem.js';

const viagem = () => {
  const a = resumoAtual();
  return a ? fx(a.dist, 1) : '—';
};
/** Contas do app que não têm escala, só número. Servem para os cantos. */
export const EXTRAS = {
  media: { n: 'Consumo médio da viagem', c: 'Média', u: 'km/l', x: () => fx(mediaViagem(), 1) },
  aut: {
    n: 'Autonomia',
    c: 'Autonomia',
    u: 'km',
    x: () => {
      const t = tanque();
      return t && t.aut != null ? milhar(t.aut) : '—';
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
/** { c: nome curto, t: texto, u: unidade, nv: '', 'av' ou 'al' } */
export function leitura(k) {
  if (k === 'cons') {
    const c = consumoAgora();
    return { c: 'Consumo', t: c ? c.t : '—', u: c ? c.u : 'km/l', nv: '' };
  }
  const e = EXTRAS[k];
  if (e) return { c: e.c, t: e.x(), u: e.u, nv: '' };
  const c = CANAIS[k],
    x = le(k);
  return { c: c.c, t: fx(x, c.d), u: c.u, nv: nivel(k, x) };
}
/** Leituras do carro de que cada conta depende, para pedir essas com mais frequência. */
const BASE = { cons: ['maf'], lh: ['maf'], pot: ['maf'], media: ['maf'], aut: ['maf'], gasto: ['maf'] };
export const comBase = L => new Set(L.flatMap(k => [k, ...(BASE[k] || [])]));
