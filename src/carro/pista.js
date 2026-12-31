/* Voltas pelo GPS, com fantasma da melhor, e força G pelos sensores do celular. */
import { ouve, emite } from '../nucleo/eventos.js';
import { ler, guardar } from '../nucleo/armazem.js';
import { le, ehDemo } from '../nucleo/estado.js';
import { fala, bip } from '../nucleo/voz.js';
import { falado } from '../nucleo/util.js';
import { gps } from './gps.js';

export const vt = {
  linha: ler('linha'),
  t0: null,
  voltas: [],
  melhor: ler('melhorVolta'),
  dist: 0,
  ref: [],
  longe: false,
  ult: null,
  on: false,
};
export function marcaLinha() {
  if (!gps.pos) return 'Ainda sem posição do GPS.';
  if (gps.h == null) return 'Ande alguns metros para o GPS saber a direção.';
  vt.linha = { p: gps.pos.slice(), h: gps.h };
  if (!ehDemo()) guardar('linha', vt.linha);
  vt.t0 = null;
  vt.longe = false;
  fala('Linha de largada marcada');
  return '';
}
export function zeraVoltas() {
  vt.voltas = [];
  vt.t0 = null;
}
export function apagaMelhor() {
  vt.melhor = null;
  guardar('melhorVolta', null);
}
const falaTempo = t => {
  const m = Math.floor(t / 60);
  return (m ? m + (m > 1 ? ' minutos ' : ' minuto ') : '') + falado(t % 60) + ' segundos';
};
/** Onde o carro está em relação à linha: metros à frente dela e metros para o lado. */
export function daLinha(p, L = vt.linha) {
  const r = Math.PI / 180,
    h = L.h * r,
    n = (p[0] - L.p[0]) * 111320,
    e = (p[1] - L.p[1]) * 111320 * Math.cos(L.p[0] * r);
  return { f: n * Math.cos(h) + e * Math.sin(h), l: e * Math.cos(h) - n * Math.sin(h) };
}
/** Instante da passagem entre duas posições { f, l, t }, ou null se não cruzou. O GPS do celular manda uma posição por
    segundo: a 100 km/h são 28 metros entre uma e outra, e sem esta conta a volta erraria até um segundo inteiro. */
export function cruzou(a, b, largura = 25) {
  if (!a || a.f >= 0 || b.f < 0 || b.f - a.f > 200 || b.t - a.t > 4000) return null;
  const k = -a.f / (b.f - a.f);
  return Math.abs(a.l + (b.l - a.l) * k) <= largura ? a.t + (b.t - a.t) * k : null;
}
let antL = null;
ouve('gps', g => {
  if (!vt.on || !vt.linha || !g.pos) {
    antL = null;
    return;
  }
  const n = performance.now(),
    q = { ...daLinha(g.pos), t: n },
    dh = Math.abs((((g.h ?? vt.linha.h) - vt.linha.h + 540) % 360) - 180);
  if (vt.ult && vt.t0) vt.dist += (((g.v || 0) / 3.6) * (n - vt.ult)) / 1000;
  vt.ult = n;
  if (vt.t0) vt.ref.push([vt.dist, (n - vt.t0) / 1000, g.pos[0], g.pos[1]]);
  if (Math.hypot(q.f, q.l) > 45) vt.longe = true;
  const passou = vt.longe && dh < 60 ? cruzou(antL, q, ehDemo() ? 18 : 25) : null;
  antL = q;
  if (passou == null) return;
  vt.longe = false;
  if (vt.t0) {
    const t = (passou - vt.t0) / 1000;
    if (t > 10) {
      vt.voltas.unshift(t);
      const rec = !vt.melhor || t < vt.melhor.t;
      if (rec) {
        vt.melhor = { t, dist: vt.dist, ref: vt.ref.filter((_, i) => i % 3 === 0) };
        if (!ehDemo()) guardar('melhorVolta', vt.melhor);
      }
      fala('Volta ' + vt.voltas.length + ', ' + falaTempo(t) + (rec ? '. Melhor volta' : ''));
      bip(rec ? 1568 : 988, 0.2);
    }
  }
  vt.t0 = passou;
  vt.dist = q.f / 1000;
  vt.ref = [[vt.dist, (n - passou) / 1000, g.pos[0], g.pos[1]]];
  emite('volta');
});
export const tempoVolta = () => (vt.t0 ? (performance.now() - vt.t0) / 1000 : null);
/** Segundos à frente (−) ou atrás (+) da melhor volta neste ponto. */
export function delta() {
  const M = vt.melhor;
  if (!vt.t0 || !M || !M.ref.length) return null;
  const r = M.ref,
    i = r.findIndex(x => x[0] >= vt.dist);
  if (i <= 0) return null;
  const a = r[i - 1],
    b = r[i];
  return tempoVolta() - (a[1] + ((b[1] - a[1]) * (vt.dist - a[0])) / Math.max(0.1, b[0] - a[0]));
}
export function fantasma() {
  const M = vt.melhor;
  if (!vt.t0 || !M || !M.ref || !M.ref.length || M.ref[0][2] == null) return null;
  const te = tempoVolta(),
    r = M.ref;
  let i = r.findIndex(x => x[1] >= te);
  if (i < 0) return { lat: r[r.length - 1][2], lon: r[r.length - 1][3] };
  if (!i) i = 1;
  const a = r[i - 1],
    b = r[i],
    f = Math.max(0, Math.min(1, (te - a[1]) / Math.max(0.05, b[1] - a[1])));
  return { lat: a[2] + (b[2] - a[2]) * f, lon: a[3] + (b[3] - a[3]) * f };
}

/* ---------- força G ---------- */
export const g = { on: false, e: null, lat: 0, lon: 0, pk: { a: 0, f: 0, e: 0, d: 0 }, tr: [], cal: null, inv: 0 };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function base(m) {
  const n = Math.hypot(...m) || 1,
    u = m.map(x => x / n),
    ax = Math.abs(u[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1],
    d = dot(ax, u);
  let e1 = ax.map((x, i) => x - d * u[i]);
  const q = Math.hypot(...e1) || 1;
  e1 = e1.map(x => x / q);
  return {
    g0: m,
    e1,
    e2: [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]],
    chato: Math.abs(u[2]) > 0.9,
  };
}
function picos() {
  g.tr.push([g.lat, g.lon]);
  if (g.tr.length > 60) g.tr.shift();
  const p = g.pk;
  p.a = Math.max(p.a, g.lon);
  p.f = Math.max(p.f, -g.lon);
  p.d = Math.max(p.d, g.lat);
  p.e = Math.max(p.e, -g.lat);
}
function move(ev) {
  const a = ev.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  const v = [a.x, a.y, a.z];
  g.on = true;
  if (g.cal) {
    g.cal.push(v);
    if (g.cal.length >= 30) {
      g.e = base([0, 1, 2].map(i => g.cal.reduce((s, x) => s + x[i], 0) / g.cal.length));
      g.cal = null;
      emite('forcag');
    }
    return;
  }
  if (!g.e) return;
  const l = v.map((x, i) => x - g.e.g0[i]);
  let lo = ((g.e.chato ? 1 : -1) * dot(l, g.e.e1)) / 9.81,
    la = dot(l, g.e.e2) / 9.81;
  if (g.inv & 1) lo = -lo;
  if (g.inv & 2) la = -la;
  g.lon += (lo - g.lon) * 0.3;
  g.lat += (la - g.lat) * 0.3;
  picos();
}
export async function ligaG() {
  try {
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      DeviceMotionEvent.requestPermission &&
      (await DeviceMotionEvent.requestPermission()) !== 'granted'
    )
      return 'O iPhone não liberou os sensores de movimento.';
  } catch (e) {
    return 'Este navegador não libera os sensores de movimento.';
  }
  removeEventListener('devicemotion', move);
  addEventListener('devicemotion', move);
  g.cal = [];
  zeraG();
  return '';
}
export function paraG() {
  removeEventListener('devicemotion', move);
  g.on = false;
}
/** Volta a ouvir os sensores com a calibração que já existe. */
export function retomaG() {
  if (g.e) {
    paraG();
    addEventListener('devicemotion', move);
  }
}
/** Curva só existe com os sensores do celular ligados. Frente e trás o app também tira da velocidade do carro. */
export const temCurva = () => g.on || ehDemo();
export function zeraG() {
  g.pk = { a: 0, f: 0, e: 0, d: 0 };
  g.tr = [];
}
let va = null;
ouve('quarto', t => {
  if (!vt.on || g.on) {
    va = null;
    return;
  }
  const v = le('v');
  if (v == null) return;
  if (va) {
    const a = (v - va.v) / 3.6 / ((t - va.t) / 1000) / 9.81;
    g.lon += (Math.max(-1.2, Math.min(1, a)) - g.lon) * 0.4;
    if (ehDemo()) g.lat += (0.55 * Math.sin(t / 1300) * Math.min(1, v / 60) - g.lat) * 0.4;
    picos();
  }
  va = { v, t };
});
