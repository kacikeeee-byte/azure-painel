/* Carro de mentira para a demonstração. Responde como o Vgate responderia, então todas as telas e testes
   rodam pelo mesmo caminho do carro de verdade. */
import { limita } from '../nucleo/util.js';
import { F30, MODELO } from '../nucleo/modelo.js';

const hx = (x, n) =>
  Math.max(0, Math.round(x))
    .toString(16)
    .toUpperCase()
    .padStart(n * 2, '0')
    .replace(/(..)(?=.)/g, '$1 ');
/* km/h a cada 1000 rpm: câmbio manual na E46, o automático de 8 na F30 */
export const SIM_K = F30 ? MODELO.caixas.autoZF8.map(r => MODELO.base / r) : [9.1, 15.2, 23.1, 31.4, 38.4];
const ARRANCA = F30 ? [0, 5.4, 4.6, 3.6, 2.9, 2.2, 1.6, 1.1, 0.7] : [0, 4.6, 3.4, 2.4, 1.7, 1.1];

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
      codigos: F30 ? ['P0299'] : ['P0174'],
      oleo: 62,
      tb: -0.08,
      quente: 0,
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
    const t0 = this.t;
    this.anda();
    if (F30) this.turbo(limita((this.t - t0) / 1000, 0, 0.5));
  }
  /** Turbo com atraso para encher, óleo que esquenta depois da água e alternador que descansa quando se acelera. */
  turbo(dt) {
    const p = this.motor ? this.pedal : 0,
      alvo =
        p > 25 && this.r > 1100
          ? limita((p - 25) / 60, 0, 1) * 0.82 * limita((this.r - 1100) / 800, 0, 1) * (this.r > 4800 ? 1 - (this.r - 4800) / 9000 : 1)
          : this.motor
            ? -0.09
            : 0;
    this.tb += (alvo - this.tb) * Math.min(1, dt * (alvo > this.tb ? 2.6 : 7));
    this.oleo += ((this.agua > 85 ? 104 : 78) - this.oleo) * dt * 0.012;
    this.quente += (Math.max(0, this.tb) * 22 - this.quente) * dt * 0.25;
    if (this.motor && this.r > 400) {
      this.bat += ((p > 50 ? 12.7 : p < 3 && this.v > 15 ? 14.9 : 13.6) - this.bat) * dt * 1.6;
      this.maf = Math.max(2.6, (this.r / 1000) * (2.7 + Math.max(0, this.tb) * 14 + p * 0.1));
    }
  }
  anda() {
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
      this.m = F30 ? 3 : 2;
      this.pedal += ((o.puxa ? 96 : 16) - this.pedal) * dt * 8;
      this.r = fundo ? Math.min(5200, this.r + 560 * dt) : this.r + (1550 - this.r) * Math.min(1, dt * 3);
      this.v = (this.r / 1000) * SIM_K[this.m - 1];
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
          ? (this.pedal / 100) * ARRANCA[this.m] - 0.12 - this.v * 0.0025
          : this.v > alvo + 2
            ? alvo === 0
              ? -3.1
              : -0.7
            : 0;
      this.v = Math.max(0, this.v + ac * 3.6 * dt);
      const rr = (this.v / SIM_K[this.m - 1]) * 1000;
      if (rr > (forte ? 6150 : F30 ? 2250 : 2900) && this.m < SIM_K.length && ac > 0) {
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
const HIST_E46 = () => {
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
};
/* na F30 de mentira o turbo vem perdendo pressão aos poucos, o que combina com o código P0299 dela */
const HIST_F30 = () => {
  const h = HIST_E46();
  h.viagens = h.viagens.map(({ lt2: _, ...v }, j) => {
    const i = 15 - j;
    return {
      ...v,
      wq: +(103 + 1.6 * onda(i, 1.3, 2)).toFixed(1),
      bt: +(13.6 + 0.2 * onda(i, 1.9, 0.7)).toFixed(2),
      lt1: +(2.4 + 0.7 * onda(i, 1.6, 1.4)).toFixed(1),
      kml: +(10.2 + 0.8 * onda(i, 1.1, 0.3)).toFixed(1),
      pb: +(0.86 - i * 0.012 + 0.025 * onda(i, 2.2, 0.9)).toFixed(2),
    };
  });
  h.vigiaCat = [];
  h.ultDtc = { d: Date.now(), c: ['P0299'], pend: [], mil: true };
  return h;
};
export const HISTORICO_SIM = F30 ? HIST_F30() : HIST_E46();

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
    if (F30 && c === 'ATDPN') return '6';
    if (F30 && c.startsWith('ATSH')) {
      this.para = c.slice(4);
      return 'OK';
    }
    if (c.startsWith('AT')) return c === 'ATZ' || c === 'ATI' ? 'ELM327 v2.2' : 'OK';
    if (F30) return this.can(c);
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
  /** Rede CAN como na F30: até seis itens por pedido, resposta longa em pedaços e a quantidade antes dos códigos. */
  can(c) {
    const s = this.carro,
      q = performance.now() / 1000,
      lento = Math.sin(q / 9),
      b1 = x => [limita(Math.round(x), 0, 255)],
      b2 = x => {
        const n = limita(Math.round(x), 0, 65535);
        return [n >> 8, n & 255];
      },
      nm = this.motorLigado() ? limita(35 + s.pedal * 0.8 + Math.max(0, s.tb) * 210, 0, 270) : 0,
      I = {
        '01': () => [(s.codigos.length ? 0x80 : 0) + s.codigos.length, 0x07, 0x65, 0x04],
        '04': () => b1(s.carga * 2.55),
        '05': () => b1(s.agua + 8 + 40),
        '06': () => b1(128 + Math.sin(q * 2.1) * 3),
        '07': () => b1(131),
        '0B': () => b1(92 + s.tb * 100),
        '0C': () => b2(s.r * 4),
        '0D': () => b1(s.v),
        '0E': () => b1(((s.pedal > 60 ? 9 + s.r / 900 : s.r > 1200 ? 26 : 6) + Math.sin(q) * 1.5 + 64) * 2),
        '0F': () => b1(37 + s.quente + lento * 2 + 40),
        10: () => b2(s.maf * 100),
        11: () => b1(210),
        23: () => b2((60 + s.pedal * 1.3 + Math.sin(q * 3) * 2) * 10),
        '2F': () => b1(0.64 * 255),
        33: () => b1(92),
        34: () => [...b2((s.pedal > 80 ? 0.88 : 1 + Math.sin(q * 4) * 0.01) * 32768), 0x80, 0],
        46: () => b1(29 + 40),
        49: () => b1((15 + s.pedal * 0.8) * 2.55),
        '5A': () => b1(s.pedal * 2.55),
        '5C': () => b1(s.oleo + 40),
        '5E': () => b2(s.maf * 0.000106 * 3600 * 20),
        62: () => b1((nm / 270) * 100 + 125),
        63: () => b2(270),
      },
      mapa = base => {
        const o = [0, 0, 0, 0];
        for (const p of [...Object.keys(I).map(x => parseInt(x, 16)), 0x20, 0x40, 0x60]) {
          const n = p - base - 1;
          if (n >= 0 && n < 32) o[n >> 3] |= 0x80 >> (n & 7);
        }
        return o;
      },
      diz = B => {
        const h = B.map(x => x.toString(16).toUpperCase().padStart(2, '0'));
        if (B.length <= 7) return h.join('');
        const L = [B.length.toString(16).toUpperCase().padStart(3, '0'), '0:' + h.slice(0, 6).join('')];
        for (let i = 6, n = 1; i < h.length; i += 7, n++)
          L.push((n % 16).toString(16).toUpperCase() + ':' + [...h.slice(i, i + 7), ...Array(7).fill('AA')].slice(0, 7).join(''));
        return L.join('\r');
      },
      cods = L => [L.length, ...L.flatMap(x => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3), 16)])];
    if (this.para === '7E1') return c === '03' ? diz([0x43, 0]) : c === '04' ? '44' : 'NO DATA';
    if (c === '03') return diz([0x43, ...cods(s.codigos)]);
    if (c === '07') return diz([0x47, 0]);
    if (c === '04') {
      s.codigos = [];
      return '44';
    }
    if (c.startsWith('01')) {
      const B = [0x41];
      for (const p of c.slice(2).match(/../g) || [])
        if (['00', '20', '40', '60'].includes(p)) B.push(parseInt(p, 16), ...mapa(parseInt(p, 16)));
        else if (I[p]) B.push(parseInt(p, 16), ...I[p]());
      return B.length > 1 ? diz(B) : 'NO DATA';
    }
    if (c.startsWith('02')) {
      const f = {
        '02': s.codigos.length ? [2, 0x99] : [0, 0],
        '0C': [0x2e, 0xe0],
        '0D': [92],
        '05': [143],
        '04': [235],
        '0B': [131],
        11: [214],
        '06': [130],
        '07': [131],
      }[c.slice(2, 4)];
      return f ? diz([0x42, parseInt(c.slice(2, 4), 16), 0, ...f]) : 'NO DATA';
    }
    return 'NO DATA';
  }
  motorLigado() {
    return this.carro.motor && this.carro.r > 400;
  }
}
