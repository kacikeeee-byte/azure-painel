/* Contas sobre o motor: marcha, corte, ponto de troca, consumo e potência. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, salvaDepois, EH_E46 } from '../nucleo/armazem.js';
import { le, poe, ligado, ehDemo, con, existe } from '../nucleo/estado.js';
import { SIM_K } from './simulador.js';

/* ---------- marcha ---------- */
/* Relações da E46 323i (dados de imprensa da BMW). A escala muda com diferencial e pneu, então o app procura a que encaixa. */
const CAIXAS = {
  manual: [4.23, 2.52, 1.66, 1.22, 1.0],
  autoGM: [3.42, 2.22, 1.6, 1.0, 0.75],
  autoZF: [3.67, 2.0, 1.41, 1.0, 0.74],
};
/* km/h a cada 1000 rpm numa relação 1:1, com diferencial 3,07 e pneu 205/55 R16 */
const BASE = 38.4;
export const NOME_CAIXA = {
  auto: 'Descobrir sozinho',
  automatico: 'Automático de 5',
  manual: 'Manual de 5',
  autoGM: 'Automático de 5 (GM)',
  autoZF: 'Automático de 5 (ZF)',
};
/* A 323i automática saiu com o câmbio da GM até 03/2000 e com o da ZF depois. As relações são parecidas o bastante
   para mostrar a marcha certa com qualquer um; rodando, o app descobre qual é. */
const PROCURA = { auto: null, automatico: ['autoGM', 'autoZF'] };
const DE_FABRICA = { automatico: 'autoZF' };
export const ehAutomatico = () => /^auto(matico|GM|ZF)$/.test(aj.cambio) || /^auto/.test(tabela().caixa || '');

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
    for (let e = 30; e <= 46; e += 0.2) {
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
    const m = EH_E46 ? encaixa(gs, aj.cambio in PROCURA ? PROCURA[aj.cambio] : aj.cambio) : null;
    if (m) {
      tabelaK = { t: m.t, origem: 'aprendida', caixa: m.nome, vistas: gs.length };
      return;
    }
    if (gs.length >= 4 && gs.length <= 6) {
      tabelaK = { t: gs, origem: 'aprendida', vistas: gs.length };
      return;
    }
  }
  if (EH_E46 && aj.cambio !== 'auto') {
    const c = DE_FABRICA[aj.cambio] || aj.cambio;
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
const CORTE = 6500;
/** Início da faixa vermelha. Com o motor frio ela desce, como no painel do M3. */
export function vermelho() {
  const a = le('agua');
  if (a == null || !EH_E46) return CORTE;
  return a <= 40 ? 4500 : a >= 80 ? CORTE : Math.round((4500 + (2000 * (a - 40)) / 40) / 100) * 100;
}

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
  return L[0] && L[0].c && L[0].c.length >= 6 ? L[0].c.map(p => [p.r, p.cv]) : FABRICA;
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
  for (let r = 3500; r <= 6800; r += 50)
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
        g = 2300 + (ac ?? 20) * 20;
        const ag = le('agua');
        if (ag != null && ag < 70) g = Math.min(g, 2500);
        g = Math.round(Math.max(2200, Math.min(3600, g)) / 50) * 50;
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
  comum: { n: 'Comum ou aditivada', e: 0.32 },
  premium: { n: 'Premium', e: 0.25 },
  pura: { n: 'Sem etanol', e: 0 },
};
/** Litros por grama de ar, com mistura ideal. */
export function litrosPorGrama(et) {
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
  lpg = litrosPorGrama((COMBUSTIVEL[aj.comb] || COMBUSTIVEL.comum).e);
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
  if (m != null && r > 400) poe('pot', Math.min(220, m * 1.34), 3000);
  if (con.coletor === 'real') {
    const p = le('map'),
      amb = le('baro') ?? 100;
    if (p != null && (existe('turbo') || p > amb + 15)) poe('turbo', (p - amb) / 100, 3000);
  } else if (EH_E46 && m != null && r > 400) poe('map', coletor(m, r, le('adm')), 3000);
});
ouve('entrou', () => {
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
