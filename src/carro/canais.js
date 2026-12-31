/* Tudo que o carro informa: nome, unidade, escala, faixa normal do M52TU e limites de aviso. */
import { aj, EH_E46 } from '../nucleo/armazem.js';

export const CANAIS = {
  r: { n: 'Rotação', c: 'Rotação', u: 'rpm', min: 0, max: 7000, d: 0, i: 'giro' },
  v: { n: 'Velocidade', c: 'Velocidade', u: 'km/h', min: 0, max: 260, d: 0, i: 'velocimetro' },
  agua: {
    n: 'Água do motor',
    c: 'Água',
    u: '°C',
    min: 40,
    max: 130,
    d: 0,
    i: 'termometro',
    av: () => aj.agua - 5,
    al: () => aj.agua,
  },
  bat: { n: 'Bateria', c: 'Bateria', u: 'V', min: 10, max: 16, d: 1, i: 'bateria' },
  adm: { n: 'Ar de admissão', c: 'Admissão', u: '°C', min: 0, max: 80, d: 0, i: 'ar', av: () => 55, al: () => 65 },
  carga: { n: 'Carga do motor', c: 'Carga', u: '%', min: 0, max: 100, d: 0, i: 'carga' },
  acel: { n: 'Acelerador', c: 'Pedal', u: '%', min: 0, max: 100, d: 0, i: 'pedal' },
  avanco: { n: 'Avanço da ignição', c: 'Avanço', u: '°', min: -10, max: 50, d: 1, i: 'faisca' },
  maf: { n: 'Fluxo de ar', c: 'Fluxo de ar', u: 'g/s', min: 0, max: 200, d: 1, i: 'ar' },
  med: { n: 'Consumo médio', c: 'Média', u: 'km/l', min: 0, max: 20, d: 1, i: 'bomba' },
  cons: { n: 'Consumo imediato', c: 'Imediato', u: 'km/l', min: 0, max: 30, d: 1, i: 'bomba' },
  lh: { n: 'Consumo por hora', c: 'Por hora', u: 'l/h', min: 0, max: 40, d: 1, i: 'bomba' },
  map: { n: 'Pressão do coletor', c: 'Coletor', u: 'kPa', min: 0, max: 110, d: 0, i: 'ar' },
  /* só aparece em carro que informa a pressão do coletor e passa da pressão do ambiente */
  turbo: { n: 'Pressão do turbo', c: 'Turbo', u: 'bar', min: -1, max: 2, d: 2, i: 'ar', raro: 1 },
  pot: { n: 'Potência estimada', c: 'Potência', u: 'cv', min: 0, max: 220, d: 0, i: 'carga' },
  stft1: {
    n: 'Correção curta, banco 1',
    c: 'Curta B1',
    u: '%',
    min: -25,
    max: 25,
    d: 1,
    abs: 1,
    i: 'mistura',
    av: () => 10,
    al: () => 20,
  },
  ltft1: {
    n: 'Correção longa, banco 1',
    c: 'Longa B1',
    u: '%',
    min: -25,
    max: 25,
    d: 1,
    abs: 1,
    i: 'mistura',
    av: () => 10,
    al: () => 20,
  },
  stft2: {
    n: 'Correção curta, banco 2',
    c: 'Curta B2',
    u: '%',
    min: -25,
    max: 25,
    d: 1,
    abs: 1,
    i: 'mistura',
    av: () => 10,
    al: () => 20,
  },
  ltft2: {
    n: 'Correção longa, banco 2',
    c: 'Longa B2',
    u: '%',
    min: -25,
    max: 25,
    d: 1,
    abs: 1,
    i: 'mistura',
    av: () => 10,
    al: () => 20,
  },
  inj: { n: 'Tempo de injeção', c: 'Injeção', u: 'ms', min: 0, max: 20, d: 2, i: 'bico', cabo: 1 },
  dc: {
    n: 'Uso dos bicos',
    c: 'Bicos',
    u: '%',
    min: 0,
    max: 100,
    d: 0,
    i: 'bico',
    cabo: 1,
    av: () => 80,
    al: () => 90,
  },
  oleo: {
    n: 'Óleo do motor',
    c: 'Óleo',
    u: '°C',
    min: 30,
    max: 150,
    d: 0,
    i: 'oleo',
    cabo: 1,
    av: () => 125,
    al: () => 135,
  },
  agR: { n: 'Água na saída do radiador', c: 'Radiador', u: '°C', min: 0, max: 120, d: 0, i: 'termometro', cabo: 1 },
  isa: { n: 'Atuador de lenta', c: 'Atuador', u: '%', min: 0, max: 100, d: 0, i: 'giro', cabo: 1 },
  lli: {
    n: 'Ajuste da lenta',
    c: 'Ajuste lenta',
    u: '%',
    min: -30,
    max: 30,
    d: 1,
    abs: 1,
    i: 'giro',
    cabo: 1,
    av: () => 15,
    al: () => 25,
  },
};
export const ORDEM = Object.keys(CANAIS);

/* ---------- faixas normais do M52TU, por situação do motor ---------- */
const REF = {
  r: {
    lenta: [650, 800],
    fria: [650, 1150],
    tx: 'Lenta quente: 700 a 780 rpm. Fria pode passar de 1.000 rpm nos primeiros minutos.',
  },
  agua: {
    lenta: [85, 110],
    roda: [85, 110],
    tx: 'Motor quente: 88 a 108 °C. A central deixa a água mais quente com pouca carga e esfria com o pé no fundo.',
  },
  bat: {
    lenta: [13.4, 14.8],
    roda: [13.4, 14.8],
    fria: [13.4, 14.9],
    off: [12.1, 12.9],
    tx: 'Motor ligado: 13,5 a 14,7 V. Desligado e com a ignição ligada: 12,1 V ou mais.',
  },
  adm: {
    lenta: [0, 60],
    roda: [0, 55],
    fria: [-5, 45],
    tx: 'Até uns 20 °C acima do ambiente. Acima de 55 °C rodando, o motor perde potência.',
  },
  maf: { lenta: [3.2, 5], fria: [3.5, 6.5], tx: 'Lenta quente: 3,5 a 4,5 g/s. A 3.000 rpm sem carga: 10 a 13 g/s.' },
  carga: { lenta: [14, 32], tx: 'Na lenta: 15 a 30 %.' },
  avanco: { lenta: [3, 17], tx: 'Na lenta: 5 a 15°.' },
  inj: { lenta: [1.8, 3.3], fria: [2, 4.5], tx: 'Lenta quente: 2,0 a 3,0 ms.' },
  dc: {
    lenta: [0, 80],
    roda: [0, 80],
    fria: [0, 80],
    tx: 'Sempre abaixo de 80 %. Acima de 85 % os bicos estão no limite.',
  },
  oleo: {
    lenta: [75, 120],
    roda: [80, 125],
    tx: 'Óleo quente: 90 a 115 °C. Abaixo de 80 °C evite giro alto; acima de 130 °C alivie o motor.',
  },
  agR: {
    tx: 'Com o motor frio fica bem abaixo da água do motor (termostato fechado). Quente e rodando, sobe para 80 a 95 °C.',
  },
  isa: { lenta: [20, 55], tx: 'Lenta quente: 25 a 50 %. Muito alto sugere ar falso ou corpo de borboleta sujo.' },
  lli: { lenta: [-12, 12], tx: 'Perto de zero. Longe disso, a central está brigando para segurar a rotação.' },
};
for (const k of ['stft1', 'ltft1', 'stft2', 'ltft2'])
  REF[k] = {
    lenta: [-10, 10],
    roda: [-10, 10],
    tx: 'De −10 a +10 %. Fora disso, procure entrada de ar falso, sensor de ar, bicos ou sonda.',
  };
export const textoRef = k => (EH_E46 && REF[k] ? REF[k].tx : '');
export const faixaNormal = (k, situacao) => {
  const f = EH_E46 && REF[k] && REF[k][situacao];
  return f ? { lo: f[0], hi: f[1] } : null;
};
/** Faixa fixa desenhada nos relógios pequenos (motor quente e ligado). */
export const FAIXA_RELOGIO = {
  agua: [85, 108],
  bat: [13.4, 14.8],
  adm: [0, 55],
  oleo: [80, 125],
  stft1: [-10, 10],
  ltft1: [-10, 10],
  stft2: [-10, 10],
  ltft2: [-10, 10],
};
export const SITUACAO = { off: 'motor desligado', lenta: 'lenta quente', fria: 'lenta fria', roda: 'rodando' };
export const CANAIS_REF = Object.keys(REF);
