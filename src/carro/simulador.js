/* Carro de mentira para a demonstração. Responde como o Vgate responderia, então todas as telas e testes
   rodam pelo mesmo caminho do carro de verdade. */
import { limita } from '../nucleo/util.js';

const hx = (x, n) =>
  Math.max(0, Math.round(x))
    .toString(16)
    .toUpperCase()
    .padStart(n * 2, '0')
    .replace(/(..)(?=.)/g, '$1 ');
export const SIM_K = [9.1, 15.2, 23.1, 31.4, 38.4]; // km/h a cada 1000 rpm, câmbio manual

class CarroSim {
  constructor() {
    Object.assign(this, {
      r: 0,
      v: 0,
      m: 0,
      pedal: 0,
      carga: 20,
      maf: 0,
      agua: 71,
      bat: 12.4,
      t: performance.now(),
      t0: performance.now(),
      ordem: null,
      partida: 0,
      giraChave: 0,
      codigos: ['P0174'],
      pos: 0,
    });
    this.liga(true);
  }
  liga(ja) {
    this.motor = true;
    if (ja) {
      this.r = 820;
    } else this.giraChave = performance.now();
  }
  desligaMotor() {
    this.motor = false;
    this.r = 0;
    this.v = 0;
    this.m = 0;
    this.pedal = 0;
  }
  /** Pedido dos testes guiados: { r: 2500 } parado, { motor: false }, null volta a dirigir. */
  pede(o) {
    this.ordem = o;
    if (o && o.motor === false) this.desligaMotor();
    else if (o && o.motor && !this.motor) this.liga();
  }
  passo() {
    const agora = performance.now(),
      dt = limita((agora - this.t) / 1000, 0, 0.5);
    this.t = agora;
    const chave = this.giraChave ? agora - this.giraChave : 9e9;
    if (!this.motor) {
      this.bat += (12.35 - this.bat) * dt * 2;
      this.maf = 0;
      return;
    }
    if (chave < 1100) {
      this.r = 210;
      this.bat = 10.3 + Math.random() * 0.2;
      this.maf = 1;
      return;
    }
    if (chave < 1500) {
      this.r = 1180;
    }
    this.bat += (14.1 + Math.sin(agora / 3000) * 0.04 - (this.consumidores ? 0.35 : 0) - this.bat) * dt * 1.5;
    this.agua += ((this.agua < 92 ? 96 : 92 + 3 * Math.sin(agora / 40000)) - this.agua) * dt * 0.02;
    const o = this.ordem;
    if (o && o.r != null) {
      this.v += (0 - this.v) * dt * 2;
      this.m = 0;
      this.r += (o.r + Math.sin(agora / 700) * (o.r > 1500 ? 35 : 9) - this.r) * dt * 2.2;
      this.pedal = o.r > 1200 ? 6 + o.r / 400 : 0;
      this.carga = o.r > 1200 ? 24 : 21;
      this.maf = this.r * 0.0053;
      return;
    }
    if (o && o.puxa != null) {
      /* teste do VANOS: rotação baixa em 2ª e, quando pede, pé no fundo */
      const fundo = o.puxa && this.pedal > 60;
      this.m = 2;
      this.pedal += ((o.puxa ? 96 : 16) - this.pedal) * dt * 8;
      this.r = fundo ? Math.min(5200, this.r + 560 * dt) : this.r + (1550 - this.r) * Math.min(1, dt * 3);
      this.v = (this.r / 1000) * SIM_K[1];
      this.carga = fundo ? 94 : 28;
      this.maf = (this.r / 1000) * (fundo ? 22.4 * (1 - 0.11 * Math.max(0, (3200 - this.r) / 1700)) : 7);
      return;
    }
    /* volta de 64 s: sai, acelera forte, cruza, retoma, freia e para */
    const f = ((agora - this.t0) / 1000) % 64;
    const alvo = f < 4 ? 0 : f < 22 ? 128 : f < 38 ? 92 : f < 46 ? 122 : f < 58 ? 0 : 0;
    const forte = (f >= 4 && f < 22) || (f >= 38 && f < 46);
    if (this.v < alvo - 1) {
      this.pedal += ((forte ? 88 : 30) - this.pedal) * dt * 4;
    } else if (this.v > alvo + 2) this.pedal += (0 - this.pedal) * dt * 8;
    else this.pedal += (17 - this.pedal) * dt * 3;
    if (alvo === 0 && this.v < 2) {
      this.v = 0;
      this.m = 0;
      this.r += (735 + Math.sin(agora / 500) * 9 - this.r) * dt * 2.5;
      this.pedal = 0;
    } else {
      if (!this.m) this.m = 1;
      const ac =
        this.v < alvo
          ? (this.pedal / 100) * [0, 4.6, 3.4, 2.4, 1.7, 1.1][this.m] - 0.12 - this.v * 0.0025
          : this.v > alvo + 2
            ? alvo === 0
              ? -3.1
              : -0.7
            : 0;
      this.v = Math.max(0, this.v + ac * 3.6 * dt);
      const rr = (this.v / SIM_K[this.m - 1]) * 1000;
      if (rr > (forte ? 6150 : 2900) && this.m < 5 && ac > 0) {
        this.m++;
        this.troca = agora;
      } else if (rr < 1150 && this.m > 1) this.m--;
      else if (forte && ac > 0 && rr < 2400 && this.m > 2) this.m--;
      const rAlvo = Math.max((this.v / SIM_K[this.m - 1]) * 1000, 780 + this.pedal * 12);
      this.r += (rAlvo - this.r) * Math.min(1, dt * (agora - (this.troca || 0) < 300 ? 9 : 14));
    }
    this.carga = limita(14 + this.pedal * 0.82 + Math.sin(agora / 900) * 1.5, 8, 97);
    this.maf = Math.max(3.6, (this.r / 1000) * (3.2 + this.pedal * 0.2));
    this.pos += (this.v / 3.6) * dt;
  }
}

/* Histórico inventado para o Azure Guardian ter o que mostrar na demonstração. Combina com o código P0174 do carro de
   mentira: o banco 2 vem ficando pobre. Sempre igual, para a tela não mudar sozinha. */
const onda = (i, a, b) => Math.sin(i * a + b) * 0.6 + Math.sin(i * a * 2.3 + b * 3) * 0.4;
export const HISTORICO_SIM = (() => {
  const t = Date.now(),
    dia = 864e5,
    N = 16;
  return {
    viagens: Array.from({ length: N }, (_, i) => ({
      d: t - (N - i) * 1.7 * dia,
      dist: 9 + 6 * Math.abs(onda(i, 1.7, 0.4)),
      dur: 1500,
      frio: true,
      a0: 27,
      aqu: 7.5 + 0.8 * onda(i, 2.1, 1),
      wq: +(93 + 1.4 * onda(i, 1.3, 2)).toFixed(1),
      bt: +(14 + 0.06 * onda(i, 1.9, 0.7)).toFixed(2),
      ld: +(11 + 3 * onda(i, 2.4, 0.2)).toFixed(1),
      lt1: +(3 + 0.7 * onda(i, 1.6, 1.4)).toFixed(1),
      lt2: +(3.6 + i * 0.5 + 0.8 * onda(i, 2.2, 0.9)).toFixed(1),
      kml: +(8.6 + 0.7 * onda(i, 1.1, 0.3)).toFixed(1),
    })).reverse(),
    batRep: Array.from({ length: 9 }, (_, i) => ({
      d: t - i * 2.9 * dia,
      v: +(12.52 + 0.05 * onda(i, 1.4, 2)).toFixed(2),
    })),
    vigiaCat: Array.from({ length: 8 }, (_, i) => ({
      d: t - (i * 3.1 + 0.6) * dia,
      b: [
        { n: 1, tp: 7.4 + 0.5 * onda(i, 1.5, 1), idx: 0.16 + 0.02 * onda(i, 2, 1) },
        { n: 2, tp: 6.9 + 0.5 * onda(i, 1.8, 2), idx: 0.18 + 0.02 * onda(i, 1.2, 2) },
      ],
    })),
    ultDtc: { d: t, c: ['P0174'], pend: [], mil: true },
  };
})();

/** Porta com a mesma cara da porta Bluetooth. */
export class PortaSim {
  constructor(carro = new CarroSim()) {
    this.carro = carro;
    this.buf = '';
    this.lento = 85;
  }
  async escreve(t) {
    this.buf += t;
    if (!this.buf.includes('\r')) return;
    const c = this.buf.replace(/\s/g, '').toUpperCase();
    this.buf = '';
    setTimeout(
      () => {
        if (this.aoReceber && !this.morta) this.aoReceber(this.responde(c) + '\r\r>');
      },
      c.startsWith('AT') ? 25 : this.lento,
    );
  }
  async fecha() {
    this.morta = true;
  }
  responde(c) {
    const s = this.carro;
    s.passo();
    if (c === 'ATRV') return s.bat.toFixed(1) + 'V';
    if (c.startsWith('AT')) return c === 'ATZ' || c === 'ATI' ? 'ELM327 v2.2' : 'OK';
    const p = c.slice(2, 4),
      q = performance.now() / 1000,
      lp = Math.sin(q * 2 * Math.PI * 1.1),
      frio = s.agua < 60;
    const um = {
      '00': 'BF 9F B9 91',
      '01': `${hx((s.codigos.length ? 0x80 : 0) + s.codigos.length, 1)} 07 65 04`,
      20: '80 00 00 00',
      '0C': hx(s.r * 4, 2),
      '0D': hx(s.v, 1),
      '05': hx(s.agua + 40, 1),
      '0F': hx(31 + 40 + Math.sin(q / 9) * 2, 1),
      '04': hx(s.carga * 2.55, 1),
      11: hx((13 + s.pedal * 0.86) * 2.55, 1),
      '0E': hx(((s.pedal > 60 ? 20 + s.r / 800 : s.r > 1200 ? 28 : 9) + Math.sin(q) * 1.5 + 64) * 2, 1),
      10: hx(s.maf * 100, 2),
      '06': hx(Math.sin(q * 2.1) * 3 * 1.28 + 128, 1),
      '07': hx(3.1 * 1.28 + 128, 1),
      '08': hx((Math.cos(q * 1.7) * 2 + 3) * 1.28 + 128, 1),
      '09': hx((frio ? 4 : 11.4) * 1.28 + 128, 1),
      14: hx((0.45 + 0.38 * lp) * 200, 1) + ' FF',
      18: hx((0.45 + 0.36 * Math.sin(q * 2 * Math.PI * 0.8)) * 200, 1) + ' FF',
      15: hx((0.66 + 0.03 * Math.sin(q * 3)) * 200, 1) + ' FF',
      19: hx((0.64 + 0.04 * Math.sin(q * 2.2)) * 200, 1) + ' FF',
    };
    if (c.startsWith('01')) return um[p] ? '41 ' + p + ' ' + um[p] : 'NO DATA';
    if (c === '03') return '43 ' + (s.codigos.length ? '01 74' : '00 00') + ' 00 00 00 00';
    if (c === '07') return '47 00 00 00 00 00 00';
    if (c === '04') {
      s.codigos = [];
      return '44';
    }
    if (c.startsWith('02')) {
      const f = {
        '02': s.codigos.length ? '00 01 74' : '00 00 00',
        '0C': '00 21 70',
        '0D': '00 3E',
        '05': '00 83',
        '04': '00 57',
        11: '00 2E',
        '06': '00 86',
        '07': '00 84',
        '08': '00 8A',
        '09': '00 96',
      }[p];
      return f ? '42 ' + p + ' ' + f : 'NO DATA';
    }
    return 'NO DATA';
  }
}
