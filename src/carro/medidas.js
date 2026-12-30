/* 0 a 100, retomada, frenagem e 402 m. O instante exato sai por interpolação entre as leituras,
   porque a E46 manda a velocidade poucas vezes por segundo. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar } from '../nucleo/armazem.js';
import { le, ehDemo, ligado } from '../nucleo/estado.js';
import { fala, bip } from '../nucleo/voz.js';
import { falado } from '../nucleo/util.js';
import { rodizio, motorista } from './conexao.js';

export const TIPOS = {
  '0100': { n: '0 a 100 km/h', como: 'Pare o carro e acelere.' },
  60120: { n: '60 a 120 km/h', como: 'Ande abaixo de 60 e acelere até 120.' },
  1000: { n: '100 a 0 km/h', como: 'Passe de 100 km/h e freie até parar.', freio: 1 },
  402: { n: '402 metros', como: 'Pare o carro e acelere até o fim da reta.' },
};
/** Instante em que a velocidade cruzou `alvo` entre duas leituras. */
export const cruza = (a, b, alvo) => a.t + ((b.t - a.t) * (alvo - a.v)) / (b.v - a.v);

export class Medida {
  constructor(tipo) {
    this.tipo = tipo;
    this.fase = 'armado';
    this.pronto = false;
    this.d = 0;
    this.t0 = null;
    this.ant = null;
    this.L = [];
  }
  /** Recebe uma leitura {t (s), v (km/h)}. Devolve o resultado quando termina. */
  recebe(p) {
    const a = this.ant;
    this.ant = p;
    if (!a || p.t <= a.t) return null;
    const T = this.tipo;
    if (T === '0100' || T === '402') {
      if (this.fase === 'armado') {
        if (p.v < 1) {
          this.pronto = true;
          this.zero = p;
          this.L = [];
          return null;
        }
        if (!this.pronto) return null;
        this.L.push(p);
        if (this.L.length < 2) return null;
        const [x, y] = this.L;
        if (y.v <= x.v) {
          this.L.shift();
          return null;
        }
        this.t0 = Math.max(this.zero.t, x.t - (x.v * (y.t - x.t)) / (y.v - x.v));
        this.fase = 'medindo';
        this.d = ((x.t - this.t0) * x.v) / 7.2 + ((y.t - x.t) * (x.v + y.v)) / 7.2;
        return T === '0100' && y.v >= 100 ? this.fim(cruza(x, y, 100)) : null;
      }
      if (p.v < 1) {
        this.fase = 'armado';
        this.zero = p;
        this.L = [];
        return null;
      }
      const dd = ((p.t - a.t) * (a.v + p.v)) / 7.2;
      if (T === '402' && this.d + dd >= 402.336)
        return this.fim(a.t + ((p.t - a.t) * (402.336 - this.d)) / dd, {
          vf: a.v + ((p.v - a.v) * (402.336 - this.d)) / dd,
        });
      this.d += dd;
      return T === '0100' && p.v >= 100 ? this.fim(a.v < 100 ? cruza(a, p, 100) : p.t) : null;
    }
    if (T === '60120') {
      if (p.v < 58) {
        this.pronto = true;
        this.fase = 'armado';
      }
      if (this.fase === 'armado') {
        if (this.pronto && a.v < 60 && p.v >= 60) {
          this.t0 = cruza(a, p, 60);
          this.fase = 'medindo';
        }
        return null;
      }
      return p.v >= 120 ? this.fim(cruza(a, p, 120)) : null;
    }
    if (this.fase === 'armado') {
      if (a.v >= 100 && p.v < 100) {
        this.t0 = cruza(a, p, 100);
        this.d = ((p.t - this.t0) * (100 + p.v)) / 7.2;
        this.fase = 'medindo';
      } else if (p.v >= 100) this.pronto = true;
      return null;
    }
    if (p.v > 102) {
      this.fase = 'armado';
      return null;
    }
    this.d += ((p.t - a.t) * (a.v + p.v)) / 7.2;
    return p.v < 1 ? this.fim(p.t, { dist: this.d }) : null;
  }
  fim(t, ex = {}) {
    this.fase = 'fim';
    return { t: t - this.t0, d: Date.now(), ...ex };
  }
}
export let med = null;
export function arma(tipo) {
  med = new Medida(tipo);
  rodizio.so = ['v', 'v', 'v', 'r'];
  if (ehDemo()) motorista(null);
  fala('Pronto para medir ' + TIPOS[tipo].n.replace(' km/h', ''));
  emite('medida', med);
}
export function cancela() {
  med = null;
  rodizio.so = null;
  emite('medida', null);
}
ouve('dado', k => {
  if (k !== 'v' || !med || med.fase === 'fim') return;
  const R = med.recebe({ t: performance.now() / 1000, v: le('v') });
  if (!R) return;
  const m = med,
    r = ler('recordes', {}),
    l = r[m.tipo] || [],
    melhor = l.length ? Math.min(...l.map(x => x.t)) : Infinity;
  R.rec = R.t < melhor;
  m.res = R;
  rodizio.so = null;
  if (!ehDemo()) {
    r[m.tipo] = [{ t: R.t, d: R.d, vf: R.vf, dist: R.dist }, ...l].slice(0, 30);
    guardar('recordes', r);
  }
  fala(`${falado(R.t)} segundos` + (R.rec && l.length ? '. Seu melhor tempo.' : ''));
  bip(R.rec ? 1568 : 988, 0.25);
  emite('medida', m);
});
export const melhorDe = t => {
  const l = ler('recordes', {})[t] || [];
  return l.length ? l.reduce((a, b) => (b.t < a.t ? b : a)) : null;
};

/* ---------- dinamômetro pela aceleração ---------- */
export const dino = { fase: 'off', am: [], res: null, erro: null };
export function armaDino() {
  Object.assign(dino, { fase: 'armado', am: [], res: null, erro: null });
  rodizio.so = ['r', 'v', 'r', 'acel', 'r']; /* o pedal diz quando começa e acaba a puxada */
  fala('Em terceira marcha, abaixo de duas mil rotações, pise fundo');
  emite('dino');
}
export function paraDino() {
  dino.fase = 'off';
  rodizio.so = null;
  emite('dino');
}
export function curvaDino(a, massa) {
  if (a.length < 12) return null;
  const k = a.reduce((s, x) => s + x[2], 0) / a.reduce((s, x) => s + x[1], 0),
    P = [];
  for (let i = 0; i < a.length; i++) {
    /* aceleração por reta ajustada em 7 leituras */ const j0 = Math.max(0, i - 3),
      j1 = Math.min(a.length - 1, i + 3);
    let st = 0,
      sv = 0,
      stt = 0,
      stv = 0,
      n = 0;
    for (let j = j0; j <= j1; j++) {
      const t = a[j][0] - a[0][0],
        v = (a[j][1] * k) / 3.6;
      st += t;
      sv += v;
      stt += t * t;
      stv += t * v;
      n++;
    }
    const ac = (n * stv - st * sv) / (n * stt - st * st || 1),
      v = (a[i][1] * k) / 3.6,
      F = massa * 1.05 * ac + 0.5 * 1.2 * 0.62 * v * v + 0.015 * massa * 9.81,
      kw = (F * v) / 1000;
    if (kw > 0) P.push([a[i][1], kw]);
  }
  const B = {};
  for (const [r, kw] of P) {
    const b = Math.round(r / 250) * 250;
    (B[b] = B[b] || []).push(kw);
  }
  const c = Object.keys(B)
    .map(Number)
    .sort((x, y) => x - y)
    .map(r => {
      const kw = B[r].reduce((s, x) => s + x, 0) / B[r].length / 0.85;
      return { r, cv: kw * 1.36, nm: (kw * 9549) / r };
    });
  if (c.length < 3) return null;
  const pc = c.reduce((x, y) => (y.cv > x.cv ? y : x)),
    pt = c.reduce((x, y) => (y.nm > x.nm ? y : x));
  return { d: Date.now(), c, pc: pc.cv, pr: pc.r, tn: pt.nm, tr: pt.r };
}
ouve('dado', k => {
  if (k !== 'r' || !['armado', 'gravando'].includes(dino.fase) || !ligado()) return;
  const r = le('r') || 0,
    v = le('v') || 0,
    ac = le('acel'),
    fundo = ac == null || ac > 70;
  if (dino.fase === 'armado') {
    if (fundo && r > 1400 && r < 3200 && v > 15) {
      dino.fase = 'gravando';
      dino.am = [];
      dino.t0 = performance.now();
      emite('dino');
    } else return;
  }
  dino.am.push([performance.now() / 1000, r, v]);
  if (r >= 6400 || (!fundo && dino.am.length > 6) || performance.now() - dino.t0 > 25000) {
    rodizio.so = null;
    const R = curvaDino(dino.am, aj.massa || 1530);
    dino.fase = 'off';
    if (!R) dino.erro = 'Puxada curta demais. Segure o pé no fundo por mais tempo, até perto de 6.000 rpm.';
    else {
      dino.res = R;
      if (!ehDemo()) guardar('dino', [R, ...ler('dino', [])].slice(0, 8));
      fala(`Pico de ${Math.round(R.pc)} cavalos a ${R.pr} rotações`);
    }
    emite('dino');
  }
});
