/* Tudo que o carro informa: nome, unidade, escala, faixa normal do M52TU e limites de aviso. */
import { aj, DE_FABRICA, F30, MODELO } from '../nucleo/armazem.js';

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
  maf: { n: 'Fluxo de ar', c: 'Fluxo de ar', u: 'g/s', min: 0, max: MODELO.tetoMaf, d: 1, i: 'ar' },
  med: { n: 'Consumo médio', c: 'Média', u: 'km/l', min: 0, max: 20, d: 1, i: 'bomba' },
  cons: { n: 'Consumo imediato', c: 'Imediato', u: 'km/l', min: 0, max: 30, d: 1, i: 'bomba' },
  lh: { n: 'Consumo por hora', c: 'Por hora', u: 'l/h', min: 0, max: 40, d: 1, i: 'bomba' },
  map: { n: 'Pressão do coletor', c: 'Coletor', u: 'kPa', min: 0, max: 110, d: 0, i: 'ar' },
  /* só aparece em carro que informa a pressão do coletor e passa da pressão do ambiente */
  turbo: { n: 'Pressão do turbo', c: 'Turbo', u: 'bar', min: -1, max: 2, d: 2, i: 'ar', raro: 1 },
  pot: { n: 'Potência estimada', c: 'Potência', u: 'cv', min: 0, max: MODELO.tetoPot, d: 0, i: 'carga' },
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
    av: () => MODELO.oleo.av,
    al: () => MODELO.oleo.al,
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
/* O N20 tem um banco só, tem turbo e a F30 informa em CAN o que a E46 só conta pelo cabo. `raro`: só aparece depois de chegar. */
if (F30) {
  for (const k of ['stft2', 'ltft2', 'inj', 'dc', 'agR', 'isa', 'lli']) delete CANAIS[k];
  Object.assign(CANAIS.stft1, { n: 'Correção curta', c: 'Curta' });
  Object.assign(CANAIS.ltft1, { n: 'Correção longa', c: 'Longa' });
  Object.assign(CANAIS.turbo, { min: -0.5, max: 1.5, d: 1, raro: 0, i: 'carga' });
  Object.assign(CANAIS.adm, { max: 100, av: () => 65, al: () => 80 });
  Object.assign(CANAIS.map, { max: 255 });
  Object.assign(CANAIS.bat, { d: 1 });
  delete CANAIS.oleo.cabo;
  Object.assign(CANAIS, {
    torq: { n: 'Torque informado', c: 'Torque', u: '%', min: 0, max: 110, d: 0, i: 'carga', raro: 1 },
    lam: { n: 'Mistura medida (lambda)', c: 'Lambda', u: 'λ', min: 0.6, max: 1.4, d: 2, i: 'mistura', raro: 1 },
    ral: { n: 'Pressão da bomba de alta', c: 'Bomba alta', u: 'bar', min: 0, max: 220, d: 0, i: 'bico', raro: 1 },
    nivel: { n: 'Nível do tanque', c: 'Tanque', u: '%', min: 0, max: 100, d: 0, i: 'bomba', raro: 1 },
    etanol: { n: 'Etanol no combustível', c: 'Etanol', u: '%', min: 0, max: 100, d: 0, i: 'bomba', raro: 1 },
    ext: { n: 'Temperatura de fora', c: 'Fora', u: '°C', min: -10, max: 50, d: 0, i: 'termometro', raro: 1 },
  });
}
export const ORDEM = Object.keys(CANAIS);

/* ---------- faixas normais do M52TU, por situação do motor ---------- */
const REF_E46 = {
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
  REF_E46[k] = {
    lenta: [-10, 10],
    roda: [-10, 10],
    tx: 'De −10 a +10 %. Fora disso, procure entrada de ar falso, sensor de ar, bicos ou sonda.',
  };
/* N20: água e óleo do manual da BMW; o resto são faixas comuns em motor turbo, sem medida neste carro */
const REF_F30 = {
  r: { lenta: [600, 850], fria: [650, 1300], tx: 'Lenta quente: perto de 700 rpm. Fria fica mais alta para aquecer o catalisador.' },
  agua: {
    lenta: [80, 112],
    roda: [80, 112],
    tx: 'A central escolhe: 109 °C com pouca carga, 106 no uso normal, 95 com carga alta e 80 no máximo desempenho. Ver a água cair quando você acelera é normal. Acima de 117 °C ela começa a proteger o motor.',
  },
  bat: {
    lenta: [12.2, 15.6],
    roda: [12.2, 15.6],
    fria: [12.2, 15.6],
    off: [12.1, 13],
    tx: 'O alternador é controlado: carrega forte ao frear e descansa ao acelerar. Variar de 12,2 a 15,5 V com o motor ligado é normal.',
  },
  adm: {
    lenta: [0, 65],
    roda: [0, 55],
    fria: [-5, 50],
    tx: 'Ar perto do motor. Num turbo, quanto mais quente, menos força: a central tira avanço para proteger.',
  },
  turbo: {
    tx: 'Acima de zero é pressão do turbo; abaixo, vácuo. Com pouca carga fica perto de zero, porque no N20 quem dosa o ar é o Valvetronic, não a borboleta.',
  },
  oleo: {
    lenta: [75, 125],
    roda: [80, 130],
    tx: 'Óleo quente: 90 a 120 °C. Abaixo de 80 °C evite pé no fundo. A central começa a proteger o motor em 143 °C.',
  },
  stft1: REF_E46.stft1,
  ltft1: REF_E46.ltft1,
};
const REF = F30 ? REF_F30 : REF_E46;
export const textoRef = k => (DE_FABRICA && REF[k] ? REF[k].tx : '');
export const faixaNormal = (k, situacao) => {
  const f = DE_FABRICA && REF[k] && REF[k][situacao];
  return f ? { lo: f[0], hi: f[1] } : null;
};
/** Faixa fixa desenhada nos relógios pequenos (motor quente e ligado). */
export const FAIXA_RELOGIO = {
  agua: F30 ? [80, 112] : [85, 108],
  bat: F30 ? [12.2, 15.6] : [13.4, 14.8],
  adm: [0, 55],
  oleo: F30 ? [80, 130] : [80, 125],
  stft1: [-10, 10],
  ltft1: [-10, 10],
  stft2: [-10, 10],
  ltft2: [-10, 10],
};
export const SITUACAO = { off: 'motor desligado', lenta: 'lenta quente', fria: 'lenta fria', roda: 'rodando' };
export const CANAIS_REF = Object.keys(REF);
