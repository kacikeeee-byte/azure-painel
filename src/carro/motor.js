/* Contas sobre o motor: marcha, corte, ponto de troca, consumo e potência. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, salvaDepois, EH_E46, F30, DE_FABRICA, MODELO } from '../nucleo/armazem.js';
import { le, poe, ligado, ehDemo, con, existe } from '../nucleo/estado.js';
import { SIM_K } from './simulador.js';
import { elmAtual } from './conexao.js';

/* ---------- marcha ---------- */
/* Relações da E46 323i (dados de imprensa da BMW). A escala muda com diferencial e pneu, então o app procura a que encaixa. */
const CAIXAS = MODELO.caixas || {
  manual: [4.23, 2.52, 1.66, 1.22, 1.0],
  autoGM: [3.42, 2.22, 1.6, 1.0, 0.75],
  autoZF: [3.67, 2.0, 1.41, 1.0, 0.74],
};
/* km/h a cada 1000 rpm numa relação 1:1, com diferencial 3,07 e pneu 205/55 R16 */
const BASE = MODELO.base || 38.4,
  [E0, E1] = MODELO.escala || [30, 46];
export const NOME_CAIXA = MODELO.nomes || {
  auto: 'Descobrir sozinho',
  automatico: 'Automático de 5',
  manual: 'Manual de 5',
  autoGM: 'Automático de 5 (GM)',
  autoZF: 'Automático de 5 (ZF)',
};
/* A 323i automática saiu com o câmbio da GM até 03/2000 e com o da ZF depois. As relações são parecidas o bastante
   para mostrar a marcha certa com qualquer um; rodando, o app descobre qual é. */
const PROCURA = { auto: null, automatico: ['autoGM', 'autoZF'] };
const CAIXA_PADRAO = { automatico: 'autoZF' };
export const ehAutomatico = () => /^auto./.test(aj.cambio) || /^auto/.test(tabela().caixa || '');

let amostras = ler('kAmost', []) || [],
  buf = [],
  tabelaK = null,
  novas = 0;
/** Junta relações parecidas; cada grupo é uma marcha usada. */
export function grupos(L) {
  if (L.length < 20) return [];
  const s = [...L].sort((a, b) => a - b),
    g = [[s[0]]];
  for (let i = 1; i < s.length; i++) {
    if (s[i] / s[i - 1] < 1.05) g[g.length - 1].push(s[i]);
    else g.push([s[i]]);
  }
  return g.filter(x => x.length >= 10).map(x => x[x.length >> 1]);
}
/** Descobre qual câmbio e qual escala explicam os grupos vistos. Assim a 3ª é a 3ª mesmo sem ter usado a 1ª. */
export function encaixa(gs, so) {
  let m = null;
  for (const nome of so ? [].concat(so) : Object.keys(CAIXAS)) {
    const T = CAIXAS[nome].map(r => 1 / r);
    for (let e = E0; e <= E1; e += 0.2) {
      let er = 0;
      const vistas = new Set();
      let ok = true;
      for (const g of gs) {
        let b = 9,
          bi = 0;
        T.forEach((t, i) => {
          const d = Math.abs(Math.log(g / (t * e)));
          if (d < b) {
            b = d;
            bi = i;
          }
        });
        if (vistas.has(bi) || b > 0.06) {
          ok = false;
          break;
        }
        vistas.add(bi);
        er += b * b;
      }
      if (!ok) continue;
      const nota = Math.sqrt(er / gs.length) + Math.abs(Math.log(e / BASE)) * 0.08;
      if (!m || nota < m.nota) m = { nome, e, nota, t: T.map(t => t * e) };
    }
  }
  return m;
}
function monta() {
  if (con.fonte === 'demo') {
    tabelaK = { t: SIM_K, origem: 'demo' };
    return;
  }
  if (aj.marchas.some(x => x)) {
    tabelaK = { t: aj.marchas, origem: 'manual' };
    return;
  }
  const gs = grupos(amostras);
  if (gs.length >= 2) {
    const m = DE_FABRICA ? encaixa(gs, aj.cambio in PROCURA ? PROCURA[aj.cambio] : aj.cambio) : null;
    if (m) {
      tabelaK = { t: m.t, origem: 'aprendida', caixa: m.nome, vistas: gs.length };
      return;
    }
    if (gs.length >= 4 && gs.length <= 6) {
      tabelaK = { t: gs, origem: 'aprendida', vistas: gs.length };
      return;
    }
  }
  if (DE_FABRICA && aj.cambio !== 'auto') {
    const c = CAIXA_PADRAO[aj.cambio] || aj.cambio;
    tabelaK = { t: CAIXAS[c].map(r => BASE / r), origem: 'catalogo', caixa: c };
    return;
  }
  tabelaK = { t: [], origem: 'nada', vistas: gs.length };
}
export function tabela() {
  if (!tabelaK) monta();
  return tabelaK;
}
export function refazMarchas() {
  tabelaK = null;
}
export function esqueceMarchas() {
  amostras = [];
  guardar('kAmost', []);
  tabelaK = null;
}
const relacao = (r = le('r'), v = le('v')) => (v != null && r != null && v >= 5 && r >= 700 ? v / (r / 1000) : null);
/** Número da marcha, 'N' parado com motor ligado, ou null quando não dá para saber.
    No automático o conversor escorrega: a rotação fica até uns 20% acima da marcha engatada. Parado, não dá para
    saber se está em P, N ou D, e o app não inventa. */
export function marcha(r = le('r'), v = le('v')) {
  if (r == null || v == null) return null;
  if (r < 300) return null;
  const auto = ehAutomatico();
  if (v < 4) return auto ? null : 'N';
  const k = relacao(r, v),
    t = tabela().t;
  if (k == null || !t.length) return null;
  /* saindo do lugar com o conversor escorregando muito */
  if (auto && t[0] && k < t[0] * 0.8 && v < 35) return 1;
  let b = null,
    bd = auto ? 0.2 : 0.1;
  t.forEach((x, i) => {
    if (!x) return;
    const q = k / x - 1,
      d = auto && q > 0.07 ? 9 : Math.abs(q);
    if (d < bd) {
      bd = d;
      b = i + 1;
    }
  });
  return b;
}
ouve('quarto', t => {
  const k = relacao();
  if (k == null) {
    buf = [];
    return;
  }
  buf.push([t, k]);
  while (buf.length && t - buf[0][0] > 1700) buf.shift();
  if (ehDemo() || con.fonte === 'replay' || buf.length < 5) return;
  const ks = buf.map(x => x[1]),
    a = Math.min(...ks),
    b = Math.max(...ks);
  if (b / a < 1.02 && le('v') > 15 && (le('carga') ?? 30) > 12) {
    amostras.push(+(ks.reduce((x, y) => x + y) / ks.length).toFixed(2));
    if (amostras.length > 1500) amostras.shift();
    if (++novas >= 40) {
      novas = 0;
      guardar('kAmost', amostras);
      tabelaK = null;
    }
  }
});
ouve('conexao', () => {
  tabelaK = null;
});

/* ---------- giro ---------- */
const CORTE = MODELO.vermelho;
/** Início da faixa vermelha. Com o motor frio ela desce, como no painel do M3. */
export function vermelho() {
  if (F30) {
    /* turbo quente com óleo frio é o que mais gasta: quem manda é o óleo. Sem ele, a água, que esquenta antes */
    const o = le('oleo'),
      x = o ?? (le('agua') == null ? null : le('agua') - 15);
    return x == null || x >= 75 ? CORTE : x <= 35 ? 4500 : Math.round((4500 + (2000 * (x - 35)) / 40) / 100) * 100;
  }
  const a = le('agua');
  if (a == null || !EH_E46) return CORTE;
  return a <= 40 ? 4500 : a >= 80 ? CORTE : Math.round((4500 + (2000 * (a - 40)) / 40) / 100) * 100;
}

/** Potência de fábrica da F30: o torque é constante até `ate`, depois a potência é que fica constante até `fim`. */
const fabricaF30 = () => {
  const m = MODELO.motores[aj.motor] || MODELO.motores['320i'],
    P = [[1000, (m.nm * 0.7 * 1000) / 7023.5]];
  for (let r = 1250; r <= 7000; r += 250)
    P.push([r, r <= m.ate ? (m.nm * r) / 7023.5 : r <= m.fim ? Math.min(m.cv, (m.nm * r) / 7023.5) : m.cv * (1 - (r - m.fim) / 5000)]);
  return P;
};
const FABRICA = [
  [1000, 45],
  [1500, 65],
  [2000, 85],
  [2500, 103],
  [3000, 120],
  [3500, 134],
  [4000, 148],
  [4500, 157],
  [5000, 165],
  [5500, 170],
  [6000, 166],
  [6500, 155],
  [7000, 140],
];
const curva = () => {
  const L = ler('dino', []);
  return L[0] && L[0].c && L[0].c.length >= 6 ? L[0].c.map(p => [p.r, p.cv]) : F30 ? fabricaF30() : FABRICA;
};
function cvEm(c, r) {
  if (r <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++)
    if (r <= c[i][0]) {
      const [a, pa] = c[i - 1],
        [b, pb] = c[i];
      return pa + ((pb - pa) * (r - a)) / (b - a);
    }
  return c[c.length - 1][1];
}
let cacheT = {};
function trocaPotencia(m) {
  const t = tabela().t;
  if (!t[m - 1] || !t[m]) return null;
  const q = t[m - 1] / t[m],
    k = m + '|' + q.toFixed(3);
  if (cacheT[k]) return cacheT[k];
  const c = curva();
  let res = CORTE;
  for (let r = 3500; r <= CORTE + 300; r += 50)
    if (cvEm(c, r * q) >= cvEm(c, r)) {
      res = r;
      break;
    }
  return (cacheT[k] = res);
}
ouve('ajustes', () => {
  cacheT = {};
  tabelaK = null;
});
export let modoTroca = 'fixo';
/** Giro em que a luz de troca acende agora. */
export function giroTroca() {
  const teto = vermelho() - 300;
  let g = null;
  modoTroca = aj.trocaModo;
  if (aj.trocaModo !== 'fixo') {
    const m = marcha(),
      ac = le('acel');
    if (typeof m === 'number' && tabela().t[m]) {
      if (modoTroca === 'auto') modoTroca = (ac != null ? ac >= 65 : (le('carga') || 0) >= 70) ? 'pot' : 'eco';
      if (modoTroca === 'eco') {
        /* o N20 já tem todo o torque em 1.250 rpm: trocar cedo não falta força */
        g = F30 ? 1700 + (ac ?? 20) * 14 : 2300 + (ac ?? 20) * 20;
        const ag = le('agua');
        if (ag != null && ag < 70) g = Math.min(g, 2500);
        g = Math.round(Math.max(F30 ? 1700 : 2200, Math.min(F30 ? 2700 : 3600, g)) / 50) * 50;
      } else g = trocaPotencia(m);
    } else modoTroca = 'fixo';
  }
  return Math.min(g ?? aj.giro, teto);
}

/* ---------- pressão do coletor ---------- */
const CILINDRADA = 0.002494; /* m³, M52TUB25 */
/** Pressão no coletor, em kPa, deduzida do ar que entra: a mesma massa de ar em menos volume pede mais pressão.
    O enchimento cai com pouca carga (sobra gás queimado no cilindro), e isso entra como uma reta: 0,62 + 0,29 × pressão. */
export function coletor(maf, rpm, ar = 30) {
  const cheio = (100000 * 28.97 * CILINDRADA) / (8.314 * ((ar ?? 30) + 273)),
    q = (maf * 120) / rpm / cheio;
  return Math.min(102, (100 * (-0.62 + Math.sqrt(0.62 * 0.62 + 4 * 0.29 * q))) / (2 * 0.29));
}

/* ---------- combustível ---------- */
/* Etanol na gasolina: comum e aditivada 32% (resolução CNPE 9/2026, desde 01/08/2026); premium 25%. */
export const COMBUSTIVEL = {
  comum: { n: F30 ? 'Gasolina comum' : 'Comum ou aditivada', e: 0.32 },
  premium: { n: 'Premium', e: 0.25 },
  ...(F30 ? { meio: { n: 'Meio a meio', e: 0.66 }, etanol: { n: 'Etanol', e: 1 } } : { pura: { n: 'Sem etanol', e: 0 } }),
};
/** Litros por grama de ar, com mistura ideal. */
export function litrosPorGrama(et) {
  /* etanol de posto leva uns 5% de água: pesa mais e pede menos ar */
  if (et >= 1) return 1 / (8.4 * 0.809 * 1000);
  const mE = et * 0.789,
    mG = (1 - et) * 0.74,
    dens = mE + mG,
    afr = (mE * 9.0 + mG * 14.7) / dens;
  return 1 / (afr * dens * 1000);
}
let lpg = 0,
  acerto = 1;
/** Correção do consumo medida na bomba (vem de consumo.js). */
export const poeAcerto = f => {
  acerto = f;
};
export const acertoAtual = () => acerto;
const releComb = () => {
  lpg = litrosPorGrama(partEtanol());
};
/** Parte de etanol, de 0 a 1: a que a central mede, se ela contar; senão, a escolhida nos ajustes. */
export const partEtanol = () => {
  const m = le('etanol');
  return m != null ? Math.min(1, m / 100) : (COMBUSTIVEL[aj.comb] || COMBUSTIVEL.comum).e;
};
releComb();
ouve('ajustes', releComb);

/* Pedal solto rodando = a central corta o combustível. A posição de repouso do pedal fica guardada: se fosse
   reaprendida a cada conexão, reconectar na estrada com o pé parado pareceria corte e o consumo sairia zero. */
let pedalMin = ler('pedalMin');
export function emCorte() {
  const a = le('acel'),
    r = le('r'),
    v = le('v'),
    m = le('maf');
  if (a == null || r == null || v == null || m == null) return false;
  if (pedalMin == null || a < pedalMin) {
    pedalMin = a;
    if (!ehDemo()) guardar('pedalMin', a);
  }
  return (
    a <= pedalMin + 1.2 && r > 1350 && v > 15 && (m * 60) / r < 0.26
  ); /* g de ar por volta: em corte fica perto de 0,2 */
}
/** Litros por segundo agora. */
export function vazao() {
  /* a central conta os litros: é a melhor fonte, já com etanol, mistura rica e corte */
  const z = le('vaz');
  if (z != null) return (le('r') || 0) < 300 ? 0 : (z / 3600) * acerto;
  const m = le('maf'),
    r = le('r');
  return m == null || r == null || r < 300 ? null : emCorte() ? 0 : m * lpg * acerto;
}

let consS = null,
  lhS = null;
ouve('quarto', () => {
  if (!ligado() || con.fonte === 'replay') {
    consS = lhS = null;
    return;
  }
  const q = vazao(),
    v = le('v'),
    r = le('r'),
    m = le('maf');
  if (q != null && v != null) {
    if (v < 5) consS = null;
    else {
      const i = q > 0 ? Math.min(30, v / (q * 3600)) : 30;
      consS = consS == null ? i : consS + (i - consS) * 0.18;
      poe('cons', consS, 2500);
    }
  }
  if (q == null) lhS = null;
  else {
    lhS = lhS == null ? q * 3600 : lhS + (q * 3600 - lhS) * 0.25;
    poe('lh', lhS, 2500);
  }
  if (F30) deTurbo(r);
  const nm = le('torq') != null && le('tref') != null ? (le('torq') * le('tref')) / 100 : null;
  con.torque = nm != null;
  if (nm != null && r > 400) poe('pot', Math.max(0, Math.min(MODELO.tetoPot, (nm * r) / 7023.5)), 3000);
  else if (m != null && r > 400) poe('pot', Math.min(MODELO.tetoPot, m * 1.34), 3000);
  if (con.coletor === 'real') {
    const p = le('map'),
      amb = le('baro') ?? ambiente.p ?? 100;
    if (p != null && (F30 || existe('turbo') || p > amb + 15)) poe('turbo', (p - amb) / 100, 3000);
  } else if (EH_E46 && m != null && r > 400) poe('map', coletor(m, r, le('adm')), 3000);
});
/* Pressão de fora, quando a central não informa: com a ignição ligada e o motor parado, o coletor está nela. */
export const ambiente = { p: ler('ambiente') };
let paradoT = 0;
function deTurbo(r) {
  releComb();
  const p = le('map'),
    a = le('abs');
  paradoT = r != null && r < 50 && le('v') === 0 ? paradoT + 1 : 0;
  if (paradoT > 12 && p != null && le('baro') == null && p >= 65 && p <= 106 && !ehDemo() && p !== ambiente.p) {
    ambiente.p = p;
    guardar('ambiente', p);
  }
  /* sem medidor de ar na lista: a carga absoluta é, pela norma, o ar por admissão dividido pelo que cabe a 1,184 g/l */
  con.arCalc = a != null && !temAr();
  if (con.arCalc && r > 300) poe('maf', (a / 100) * 1.184 * MODELO.cilindrada * 1000 * (r / 120), 2500);
}
const temAr = () => {
  const e = elmAtual();
  return !!e && e.sup.has('10');
};
ouve('entrou', () => {
  con.arCalc = false;
  pedalMin = ehDemo() ? null : ler('pedalMin');
  consS = lhS = null;
});

/* ---------- quilometragem ---------- */
export function somaKm(km) {
  aj.kmApp = (aj.kmApp || 0) + km;
  salvaDepois();
}
/** Litros queimados com o app ligado, para as revisões que contam pela gasolina. */
export function somaLitros(l) {
  aj.lApp = (aj.lApp || 0) + l;
}
export const odometro = () => (aj.odo ? aj.odo.km + ((aj.kmApp || 0) - aj.odo.base) : null);
export function acertaOdometro(km) {
  aj.odo = { km, base: aj.kmApp || 0 };
  emite('ajustes');
}
