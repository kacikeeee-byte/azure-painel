/* Nota de economia: quanto do combustível da viagem dava para não gastar, e em quê. São contas de física com a massa do
   carro; valem como estimativa e para comparar uma viagem com outra. */
import { limita } from '../nucleo/util.js';
import { MODELO, F30 } from '../nucleo/modelo.js';

/* 28,7 MJ por litro de gasolina com 32% de etanol. Do que queima, 36% vira trabalho dentro do motor e 28% chega às rodas. */
let DENTRO, RODAS;
/** Etanol tem menos energia por litro: a conta acompanha a mistura do tanque, de 0 a 1. */
export const energia = et => {
  const l = et == null ? 28.7e6 : (32.5 - 11.8 * et) * 1e6;
  DENTRO = l * 0.36;
  RODAS = l * 0.28;
};
energia(F30 ? 0.32 : null);
/** Força para manter a velocidade (m/s), em newtons: pneus e ar. */
const resistencia = (m, v) => 0.015 * m * 9.81 + 0.5 * 1.2 * 0.62 * v * v;
/** Potência perdida em atrito dentro do motor, em watts. */
const atrito = r => (0.8 + r / 10000) * 1e5 * MODELO.cilindrada * (r / 120);

const FREIA = 5; /* km/h por segundo: daqui para cima é freio, não motor segurando */
/** Litros que dava para não gastar, por motivo, e quantas freadas fortes. */
export const novaEco = () => ({ par: 0, fre: 0, vel: 0, giro: 0, pe: 0, nf: 0 });

export class Medidor {
  /** ec: onde somar. aoFrear: chamado a cada freada forte. */
  constructor(ec, aoFrear = () => {}) {
    Object.assign(this, { ec, aoFrear, h: [], parado: 0, f: null });
  }
  /** t em segundos; v em km/h; q em litros por segundo (null quando não dá para saber). */
  passo({ t, dt, v, r, acel = null, q = null, agua = null, massa = 1530 }) {
    const e = this.ec,
      h = this.h;
    h.push([t, v]);
    while (h.length > 1 && t - h[1][0] >= 1) h.shift();
    const dv = t - h[0][0] >= 0.7 ? (h[0][1] - v) / (t - h[0][0]) : 0;

    /* freada: a energia do movimento vira calor nas pastilhas, e quem pagou por ela foi a gasolina */
    if (dv >= FREIA) {
      if (!this.f) this.f = { v0: h[0][1], v: h[0][1] };
      const a = this.f.v / 3.6,
        b = v / 3.6;
      e.fre += Math.max(0, 0.5 * massa * (a * a - b * b) - resistencia(massa, b) * b * dt) / RODAS;
      this.f.v = v;
    } else if (this.f) {
      if (this.f.v0 - this.f.v >= 15) {
        e.nf++;
        this.aoFrear();
      }
      this.f = null;
    }

    if (q == null || !dt) return;
    /* parado: até meio minuto é semáforo */
    this.parado = v <= 2 && r > 400 ? this.parado + dt : 0;
    if (this.parado > 30) e.par += q * dt;
    if (v <= 2 || q <= 0) return;
    const m = v / 3.6;
    /* acima de 110 o ar cobra caro: conta só o que passou do gasto a 110 */
    if (v > 110) e.vel += q * dt * (1 - resistencia(massa, 110 / 3.6) / resistencia(massa, m));
    /* motor quente, pé leve e giro alto: uma marcha acima faria o mesmo com menos atrito */
    if (r > (F30 ? 2600 : 3000) && v > 20 && acel != null && acel < 45 && (agua == null || agua >= 70) && !this.f)
      e.giro += q * dt * limita((atrito(r) - atrito(F30 ? 2000 : 2500)) / (q * DENTRO), 0, 0.5);
    /* pé no fundo: a central engorda a mistura para proteger o motor */
    if (acel != null && acel >= 75) e.pe += q * dt * 0.1;
  }
}

const MOTIVOS = {
  fre: [
    'Freadas fortes',
    n => `${n} na viagem. Tirar o pé antes não gasta nada: engatado, o motor corta o combustível.`,
  ],
  par: ['Parado com o motor ligado', () => 'Em paradas de mais de meio minuto.'],
  vel: ['Acima de 110 km/h', () => 'O gasto sobe rápido, por causa do ar.'],
  giro: ['Giro alto com o pé leve', () => 'Dava para usar uma marcha acima.'],
  pe: ['Pé no fundo', () => 'A mistura fica mais rica para proteger o motor.'],
};
/** { nota de 0 a 100, l: litros que dava para poupar, L: [{ n, d, l }] } ou null em viagem curta demais. */
export function economia(v) {
  const e = v && v.ec;
  if (!e || !(v.litros > 0.15) || !(v.dist > 1.5)) return null;
  const L = Object.entries(MOTIVOS)
      .map(([k, [n, d]]) => ({ k, n, d: d(e.nf), l: e[k] || 0 }))
      .filter(x => x.l >= 0.005)
      .sort((a, b) => b.l - a.l),
    l = Math.min(
      v.litros * 0.6,
      L.reduce((s, x) => s + x.l, 0),
    );
  /* cada 1% que dava para poupar tira 2 pontos */
  return { nota: Math.round(100 - 100 * limita((l / v.litros) * 2, 0, 1)), l, L };
}
export const corEconomia = n => (n >= 75 ? 'ok' : n >= 50 ? '' : 'av');
