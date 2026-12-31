/* Cabo K+DCAN direto na MS42, protocolo BMW DS2 (o mesmo do INPA). Só leitura, com uma exceção: apagar falhas, sob confirmação.
   Posições contadas a partir do primeiro byte da resposta. Fonte: conversão do INPA, conferida com a coleta real do carro. */
import { F30 } from '../nucleo/modelo.js';
import { espera } from '../nucleo/util.js';
import { Falha } from './elm.js';

export const MAPA = {
  r: { o: 3, n: 2, f: 1, a: 0 },
  v: { o: 5, n: 1, f: 1, a: 0 },
  acel: { o: 6, n: 2, f: (0.00173504 * 100) / 82, a: 0 },
  maf: { o: 8, n: 2, f: 0.25 / 3.6, a: 0 },
  adm: { o: 10, n: 1, f: 0.75, a: -48 },
  agua: { o: 11, n: 1, f: 0.75, a: -48 },
  oleo: { o: 12, n: 1, f: 0.7961, a: -48 },
  agR: { o: 13, n: 1, f: 0.75, a: -48 },
  avanco: { o: 14, n: 1, f: -0.375, a: 72 },
  inj: { o: 15, n: 2, f: 0.004, a: 0 },
  lli: { o: 17, n: 2, s: 1, f: 0.001526, a: 0 },
  isa: { o: 19, n: 2, f: 0.001526, a: 0 },
  bat: { o: 23, n: 1, f: 0.10196, a: 0 },
  stft1: { o: 24, n: 2, f: 0.0015259, a: -50 },
  stft2: { o: 26, n: 2, f: 0.0015259, a: -50 },
};
export const hexa = a => [...a].map(x => x.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const xor = a => a.reduce((x, y) => x ^ y, 0);
export function valorDe(r, m) {
  if (!m || r.length < m.o + m.n) return null;
  let v = 0;
  for (let i = 0; i < m.n; i++) v = v * 256 + r[m.o + i];
  if (m.s && v >= 2 ** (8 * m.n - 1)) v -= 2 ** (8 * m.n);
  return v * m.f + m.a;
}
/* o cabo deste app fala com a MS42 da E46; a F30 usa outro protocolo */
export const temCabo = () => !F30 && 'serial' in navigator;

/** Todos os valores de um bloco 0B 03. */
export function valores(r) {
  const o = {};
  for (const k in MAPA) {
    const v = valorDe(r, MAPA[k]);
    if (v != null && isFinite(v)) o[k] = v;
  }
  return o;
}

export class Ds2 {
  constructor(porta, reg) {
    this.porta = porta;
    this.reg = reg;
    this.buf = [];
    this.viva = false;
    this.fila = Promise.resolve();
    this.ult = null;
    this.est = {};
    this.id = null;
  }
  async abre() {
    await this.porta.open({ baudRate: 9600, dataBits: 8, parity: 'even', stopBits: 1, bufferSize: 4096 });
    this.wr = this.porta.writable.getWriter();
    this.rd = this.porta.readable.getReader();
    this.viva = true;
    this.escuta();
    for (const dtr of [false, true]) {
      try {
        await this.porta.setSignals({ dataTerminalReady: dtr, requestToSend: false });
      } catch (e) {
        /* nem todo cabo aceita */
      }
      await espera(300);
      const id = await this.pede([0x00], 2000);
      if (id && id[2] === 0xa0) {
        this.id = {
          txt: String.fromCharCode(...id.slice(3, -1))
            .replace(/[^\x20-\x7e]/g, ' ')
            .trim(),
          raw: hexa(id),
        };
        return true;
      }
    }
    return false;
  }
  async escuta() {
    try {
      while (this.viva) {
        const { value, done } = await this.rd.read();
        if (done) break;
        if (value) this.buf.push(...value);
      }
    } catch (e) {
      this.reg('Cabo: ' + ((e && e.message) || e));
    }
    if (this.viva) {
      this.viva = false;
      if (this.aoMorrer) this.aoMorrer();
    }
  }
  async fecha() {
    this.viva = false;
    try {
      await this.rd.cancel();
    } catch (e) {
      /* já parou */
    }
    try {
      this.rd.releaseLock();
      this.wr.releaseLock();
      await this.porta.close();
    } catch (e) {
      /* já fechou */
    }
  }
  /** Um pedido por vez. Devolve a resposta inteira, ou null se não veio ou veio com erro de soma. */
  pede(corpo, ms = 1500) {
    const p = this.fila.then(() => this.faz(corpo, ms));
    this.fila = p.catch(() => {});
    return p;
  }
  async faz(corpo, ms) {
    if (!this.viva) throw new Falha('caiu', 'O cabo desconectou');
    const f = [0x12, corpo.length + 3, ...corpo];
    f.push(xor(f));
    this.buf = [];
    try {
      await this.wr.write(new Uint8Array(f));
    } catch (e) {
      throw new Falha('caiu', 'O cabo desconectou');
    }
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      await espera(15);
      if (!this.viva) throw new Falha('caiu', 'O cabo desconectou');
      let b = this.buf;
      if (b.length >= f.length && f.every((x, i) => b[i] === x)) b = b.slice(f.length); // eco do próprio pedido
      if (b.length >= 2 && b[1] >= 4 && b.length >= b[1]) {
        const r = b.slice(0, b[1]);
        if (xor(r.slice(0, -1)) === r[r.length - 1]) return r;
        this.reg('DS2 soma errada: ' + hexa(r));
        return null;
      }
    }
    this.reg('DS2 sem resposta a ' + hexa(f) + (this.buf.length ? ' (veio ' + hexa(this.buf) + ')' : ''));
    return null;
  }
  async aoVivo() {
    const r = await this.pede([0x0b, 0x03]);
    if (!r || r[2] !== 0xa0) return null;
    this.ult = r;
    return valores(r);
  }
}
