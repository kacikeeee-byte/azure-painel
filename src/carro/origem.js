/* De onde vem cada número. O app não mostra uma conta como se fosse leitura do carro, e diz o que não existe e por quê. */
import { con, existe } from '../nucleo/estado.js';
import { CANAIS } from './canais.js';
import { caboAtual, elmAtual } from './conexao.js';
import { PID_DE } from './elm.js';

export const ORIGENS = {
  real: 'Real',
  calc: 'Calculado',
  est: 'Estimado',
  sim: 'Simulado',
  nao: 'Indisponível',
};
const CONTA = {
  med: ['calc', 'Quilômetros divididos pelos litros. Os litros saem do sensor de ar e da mistura da sua gasolina.'],
  cons: ['calc', 'Sai do sensor de ar, da mistura da gasolina e da velocidade.'],
  lh: ['calc', 'Sai do sensor de ar e da mistura da gasolina.'],
  media: ['calc', 'Quilômetros e litros desta viagem.'],
  gasto: ['calc', 'Litros da viagem vezes o preço que você informou.'],
  viagem: ['calc', 'Soma da velocidade lida, segundo a segundo.'],
  aut: ['est', 'Supõe que você continue gastando como até agora.'],
  pot: ['est', 'Supõe 1,34 cv para cada grama de ar por segundo. Serve para comparar, não vale como bancada.'],
  g: ['est', 'O carro não informa a marcha. Ela sai da rotação e da velocidade.'],
  turbo: ['calc', 'Pressão do coletor menos a pressão do ambiente.'],
  dc: ['calc', 'Tempo de injeção dividido pelo tempo de duas voltas do motor.'],
};
const COLETOR_E46 = [
  'est',
  'A MS42 não informa esta pressão. O app deduz do ar que entra, da rotação e do tamanho do motor, com uns 10 kPa de erro.',
];
/** { t: real, calc, est, sim ou nao; n: nome; d: explicação } */
export function origem(k) {
  const o = (t, d) => ({ t, n: ORIGENS[t], d }),
    c = CANAIS[k];
  if (con.fonte === 'demo') return o('sim', 'Demonstração: número inventado pelo app, não é o seu carro.');
  if (c && c.cabo && !caboAtual() && !existe(k))
    return o('nao', 'Pelo Vgate a central não informa. Só pelo cabo K+DCAN.');
  if (k === 'map' && con.coletor !== 'real') return o(...COLETOR_E46);
  if (CONTA[k]) return o(...CONTA[k]);
  const e = elmAtual();
  if (e && e.sup.size && PID_DE[k] && !e.sup.has(PID_DE[k]) && !existe(k))
    return o('nao', 'A central deste carro não informa.');
  if (k === 'bat')
    return o('real', caboAtual() ? 'Medida pela central do motor.' : 'Medida pelo Vgate na tomada de diagnóstico.');
  return o('real', 'Lido da central do motor.');
}
