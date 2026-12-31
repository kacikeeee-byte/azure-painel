/* 0 a 100, retomada, frenagem e 402 m. O instante exato sai por interpolação entre as leituras,
   porque a E46 manda a velocidade poucas vezes por segundo. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar } from '../nucleo/armazem.js';
import { le, ehDemo, ligado } from '../nucleo/estado.js';
import { fala, bip } from '../nucleo/voz.js';
import { falado } from '../nucleo/util.js';
import { rodizio, motorista } from './conexao.js';
import { ehAutomatico } from './motor.js';

export const TIPOS = {
  '0100': { n: '0 a 100 km/h', como: 'Pare o carro e acelere.' },
  60120: { n: '60 a 120 km/h', como: 'Ande abaixo de 60 e acelere até 120.', de: 60, ate: 120 },
  100200: {
    n: '100 a 200 km/h',
    como: 'Só em pista fechada. Ande abaixo de 100 e acelere até 200.',
    de: 100,
    ate: 200,
  },
  1000: { n: '100 a 0 km/h', como: 'Passe de 100 km/h e freie até parar.', freio: 1 },
  402: { n: '402 metros', como: 'Pare o carro e acelere até o fim da reta.' },
};
/** Instante em que a velocidade cruzou `alvo` entre duas leituras. */
export const cruza = (a, b, alvo) => a.t + ((b.t - a.t) * (alvo - a.v)) / (b.v - a.v);

/** Margem de erro em segundos. A velocidade chega em números inteiros e poucas vezes por segundo: quanto mais forte a
    aceleração, menos meio km/h pesa no tempo. Largada parada soma mais: abaixo de uns 3 km/h o carro informa zero. */
export function margem(c, tipo) {
  const n = c.length;
  if (n < 4) return null;
  const dt = (c[n - 1][0] - c[0][0]) / (n - 1),
    k = Math.min(4, n - 1),
    ac = (i, j) => Math.max(1, Math.abs((c[j][1] - c[i][1]) / (c[j][0] - c[i][0] || 1))),
    larga = tipo === '0100' || tipo === '402' ? 1.5 : 0.5,
    fim = tipo === '402' ? c[n - 1][0] * 0.005 : 0.5 / ac(n - 1 - k, n - 1);
  return Math.max(0.05, Math.hypot(larga / ac(0, k), fim, dt / 2));
}
/** Até 90 pontos, para caber no aparelho. */
const enxugaCurva = c => {
  const p = Math.max(1, Math.ceil(c.length / 90));
  return c.filter((x, i) => i % p === 0 || i === c.length - 1).map(([t, v]) => [+t.toFixed(2), +v.toFixed(1)]);
};

export class Medida {
  constructor(tipo) {
    this.tipo = tipo;
    this.fase = 'armado';
    this.pronto = false;
    this.d = 0;
    this.t0 = null;
    this.ant = null;
    this.L = [];
    this.c = [];
  }
  /** Recebe uma leitura {t (s), v (km/h)}. Devolve o resultado quando termina. */
  recebe(p) {
    const R = this.passo(p);
    if (this.fase === 'armado') this.c = [];
    else if (p.t > this.t0) {
      /* a curva começa no instante exato da largada, não na leitura seguinte */
      if (!this.c.length) this.c.push([0, this.tipo === '1000' ? 100 : TIPOS[this.tipo].de || 0]);
      this.c.push([p.t - this.t0, p.v]);
    }
    if (R) {
      R.m = margem(this.c, this.tipo);
      R.c = enxugaCurva(this.c);
    }
    return R;
  }
  passo(p) {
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
    const { de, ate } = TIPOS[T];
    if (de) {
      if (p.v < de - 2) {
        this.pronto = true;
        this.fase = 'armado';
      }
      if (this.fase === 'armado') {
        if (this.pronto && a.v < de && p.v >= de) {
          this.t0 = cruza(a, p, de);
          this.fase = 'medindo';
        }
        return null;
      }
      return p.v >= ate ? this.fim(cruza(a, p, ate)) : null;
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
    r[m.tipo] = [{ t: R.t, d: R.d, vf: R.vf, dist: R.dist, m: R.m && +R.m.toFixed(2), c: R.c }, ...l].slice(0, 30);
    /* a curva fica nas oito últimas e na melhor */
    const min = Math.min(...r[m.tipo].map(x => x.t));
    r[m.tipo].forEach((x, i) => {
      if (i >= 8 && x.t !== min) delete x.c;
    });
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
  fala(
    ehAutomatico()
      ? 'No modo manual do câmbio, em terceira, abaixo de duas mil rotações, pise fundo sem passar do clique do pedal'
      : 'Em terceira marcha, abaixo de duas mil rotações, pise fundo',
  );
  emite('dino');
}
export function paraDino() {
  dino.fase = 'off';
  rodizio.so = null;
  emite('dino');
}
/** `auto`: câmbio automático. O conversor escorrega em baixa, então a rotação não diz a velocidade: vale a velocidade lida,
    que anda de 1 em 1 km/h e pede uma reta ajustada em mais leituras. */
export function curvaDino(a, massa, auto = false) {
  if (a.length < 12) return null;
  const k = a.reduce((s, x) => s + x[2], 0) / a.reduce((s, x) => s + x[1], 0),
    vel = x => (auto ? x[2] : x[1] * k) / 3.6,
    lado = auto ? 6 : 3,
    P = [];
  for (let i = 0; i < a.length; i++) {
    /* aceleração por reta ajustada em 7 leituras (13 no automático) */ const j0 = Math.max(0, i - lado),
      j1 = Math.min(a.length - 1, i + lado);
    let st = 0,
      sv = 0,
      stt = 0,
      stv = 0,
      n = 0;
    for (let j = j0; j <= j1; j++) {
      const t = a[j][0] - a[0][0],
        v = vel(a[j]);
      st += t;
      sv += v;
      stt += t * t;
      stv += t * v;
      n++;
    }
    const ac = (n * stv - st * sv) / (n * stt - st * st || 1),
      v = vel(a[i]),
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
      const kw = B[r].reduce((s, x) => s + x, 0) / B[r].length / (auto ? 0.8 : 0.85);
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
    const R = curvaDino(dino.am, aj.massa || 1530, ehAutomatico() && !ehDemo());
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
