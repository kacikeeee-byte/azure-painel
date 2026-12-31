/* Conversa com o adaptador ELM327 (o Vgate). Um pedido por vez, sempre com prazo.
   Regras que a versão antiga não tinha:
   - se o adaptador cai, o pedido falha na hora com erro (nada fica esperando para sempre);
   - resposta atrasada de um pedido vencido não é entregue ao pedido seguinte. */
import { espera } from '../nucleo/util.js';

export class Falha extends Error {
  constructor(tipo, msg) {
    super(msg || tipo);
    this.tipo = tipo;
  }
}
export const limpa = r =>
  String(r || '')
    .replace(/SEARCHING\.*|BUS INIT:?\s*(\.\.\.)?\s*(OK)?/gi, '')
    .replace(/[\r\n\0]+/g, '\n')
    .trim();
const RECUSA =
  /NO ?DATA|UNABLE|BUS ?ERROR|BUS ?BUSY|CAN ?ERROR|DATA ?ERROR|FB ?ERROR|LV ?RESET|STOPPED|BUFFER|ACT ?ALERT|ERR|\?/i;
const junta = r => limpa(r).replace(/\s/g, '').toUpperCase();

/** Bytes depois de "41 0C" (modo 41, item 0C). Null se a resposta não é essa. */
export function bytes(r, modo, item = '') {
  const h = junta(r),
    k = modo + item,
    i = h.indexOf(k);
  if (i < 0) return null;
  return (h.slice(i + k.length).match(/[0-9A-F]{2}/g) || []).map(x => parseInt(x, 16));
}
/** Linhas de resposta que começam com o modo pedido, já em bytes (sem o modo). */
export function linhas(r, modo) {
  return limpa(r)
    .toUpperCase()
    .split('\n')
    .map(l => l.replace(/\s/g, ''))
    .filter(l => l.startsWith(modo))
    .map(l => (l.slice(modo.length).match(/[0-9A-F]{2}/g) || []).map(x => parseInt(x, 16)));
}

export class Elm {
  constructor(porta, reg = () => {}) {
    this.porta = porta;
    this.reg = reg;
    this.viva = true;
    this.unica = false;
    this.recusas = 0;
    this.sup = new Set();
    this.fila = Promise.resolve();
    this.buf = '';
    this.vez = null;
    this.cai = null;
    this.sujo = false;
    porta.aoReceber = t => this.chega(t);
    porta.aoCair = () => this.mata();
  }
  chega(t) {
    this.buf += t;
    for (let i; (i = this.buf.indexOf('>')) >= 0;) {
      const r = this.buf.slice(0, i);
      this.buf = this.buf.slice(i + 1);
      if (this.vez) this.vez(r);
    }
    if (this.buf.length > 4096) this.buf = this.buf.slice(-1024);
  }
  mata() {
    if (!this.viva) return;
    this.viva = false;
    if (this.cai) this.cai(new Falha('caiu', 'O adaptador desconectou'));
    if (this.aoMorrer) this.aoMorrer();
  }

  /** Manda um comando e devolve o texto limpo. Rejeita com Falha('prazo') ou Falha('caiu'). */
  cmd(c, op = {}) {
    const p = this.fila.then(() => this.faz(c, op));
    this.fila = p.catch(() => {});
    return p;
  }
  async faz(c, { prazo = 2500, espera: quer = null } = {}) {
    if (!this.viva) throw new Falha('caiu', 'O adaptador desconectou');
    if (this.sujo) await this.limpaLinha();
    const t0 = performance.now();
    try {
      const r = await new Promise((ok, nao) => {
        let t;
        const fim = f => x => {
          clearTimeout(t);
          this.vez = null;
          this.cai = null;
          f(x);
        };
        const certo = fim(ok),
          errado = fim(nao);
        t = setTimeout(() => {
          this.sujo = true;
          errado(new Falha('prazo', 'Sem resposta a ' + c));
        }, prazo);
        this.cai = errado;
        this.vez = bruto => {
          const l = limpa(bruto);
          if (quer && !junta(l).includes(quer) && !RECUSA.test(l)) {
            this.reg(c + ' ← ' + l.replace(/\n/g, ' | ') + ' (atrasada, ignorada)');
            return;
          }
          certo(l);
        };
        this.buf = '';
        this.porta
          .escreve(c + '\r')
          .catch(e =>
            errado(
              this.viva
                ? new Falha('escrita', 'Erro ao enviar ' + c + ': ' + ((e && e.message) || e))
                : new Falha('caiu', 'O adaptador desconectou'),
            ),
          );
      });
      this.reg(`${c} (${Math.round(performance.now() - t0)} ms) → ${r.replace(/\n/g, ' | ')}`);
      return r;
    } catch (e) {
      this.reg(`${c} (${Math.round(performance.now() - t0)} ms) ✗ ${e.message}`);
      throw e;
    }
  }
  /* depois de um prazo vencido o adaptador pode estar ocupado: um Enter interrompe e devolve o ">" */
  async limpaLinha() {
    this.sujo = false;
    this.buf = '';
    await new Promise(r => {
      const t = setTimeout(() => {
          this.vez = null;
          this.cai = null;
          r();
        }, 1200),
        fim = () => {
          clearTimeout(t);
          this.vez = null;
          this.cai = null;
          r();
        };
      this.vez = fim;
      this.cai = fim;
      this.porta.escreve('\r').catch(fim);
    });
    await espera(60);
    this.buf = '';
  }
  /** Igual a cmd, mas um prazo vencido devolve '' em vez de erro. Queda continua sendo erro. */
  async tenta(c, op) {
    try {
      return await this.cmd(c, op);
    } catch (e) {
      if (e.tipo === 'caiu') throw e;
      return '';
    }
  }

  /** Leitura do modo 01. Devolve os bytes, ou null se o carro não informou. */
  async pid(p, prazo = 2500) {
    const r = await this.cmd('01' + p + (this.unica ? '1' : ''), { prazo, espera: '41' + p }),
      b = bytes(r, '41', p);
    if (b && b.length) {
      this.recusas = 0;
      return b;
    }
    if (this.unica && ++this.recusas > 6) {
      this.unica = false;
      this.reg('Resposta única desligada: o adaptador recusou vários pedidos');
    }
    return null;
  }
  async tensao() {
    const x = parseFloat((await this.tenta('ATRV', { prazo: 1500 })).replace(',', '.'));
    return isNaN(x) || x < 3 || x > 20 ? null : x;
  }
}

const suportados = (b, base, s) => {
  for (let i = 0; i < 32; i++)
    if (b[i >> 3] & (0x80 >> (i & 7))) s.add((base + i + 1).toString(16).toUpperCase().padStart(2, '0'));
};

/** Prepara o adaptador e acha a central. Mesma ordem que conectou na E46 em 29/12/2026.
    Devolve { ok, volt, resp }. */
export async function prepara(elm, { rapida = true, aoPassar = () => {} } = {}) {
  const seq = rapida
    ? ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', 'ATSP3']
    : ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT1', 'ATSP0'];
  for (const c of seq) await elm.tenta(c, { prazo: c === 'ATZ' ? 4000 : 2000 });
  const volt = await elm.tensao();
  aoPassar('carro', volt);
  const bom = b => b && b.length >= 4;
  let r = await elm.tenta('0100', { prazo: 12000, espera: '4100' });
  if (!bom(bytes(r, '41', '00'))) {
    await elm.tenta(rapida ? 'ATSP0' : 'ATSP3', { prazo: 2000 });
    r = await elm.tenta('0100', { prazo: 20000, espera: '4100' });
  }
  const b = bytes(r, '41', '00');
  if (!bom(b)) return { ok: false, volt, resp: limpa(r) };
  elm.sup.clear();
  suportados(b, 0, elm.sup);
  if (b[3] & 1) {
    const b2 = bytes(await elm.tenta('0120', { prazo: 4000, espera: '4120' }), '41', '20');
    if (bom(b2)) suportados(b2, 32, elm.sup);
  }
  await elm.tenta('ATDPN', { prazo: 1500 });
  if (rapida && elm.sup.has('0C')) {
    const t = await elm.tenta('010C1', { prazo: 2500, espera: '410C' });
    elm.unica = !!bytes(t, '41', '0C');
  }
  return { ok: true, volt, resp: '' };
}

/* ---------- leituras do OBD2 ---------- */
export const PIDS = {
  '0C': ['r', b => (b[0] * 256 + b[1]) / 4],
  '0D': ['v', b => b[0]],
  '05': ['agua', b => b[0] - 40],
  '0F': ['adm', b => b[0] - 40],
  '04': ['carga', b => (b[0] * 100) / 255],
  11: ['acel', b => (b[0] * 100) / 255],
  '0E': ['avanco', b => b[0] / 2 - 64],
  10: ['maf', b => (b[0] * 256 + b[1]) / 100],
  '06': ['stft1', b => ((b[0] - 128) * 100) / 128],
  '07': ['ltft1', b => ((b[0] - 128) * 100) / 128],
  '08': ['stft2', b => ((b[0] - 128) * 100) / 128],
  '09': ['ltft2', b => ((b[0] - 128) * 100) / 128],
  '0B': ['map', b => b[0]],
  33: ['baro', b => b[0]],
};
export const PID_DE = Object.fromEntries(Object.entries(PIDS).map(([p, [k]]) => [k, p]));
/** De quanto em quanto tempo cada leitura interessa, em ms. Rotação e velocidade entram sempre. */
const PERIODO = {
  acel: 500,
  maf: 700,
  avanco: 1200,
  carga: 1000,
  stft1: 2500,
  stft2: 2500,
  agua: 4000,
  adm: 6000,
  ltft1: 7000,
  ltft2: 7000,
  map: 800,
  baro: 60000,
};
export const vidaDe = k =>
  k === 'r' || k === 'v' ? 3500 : (PERIODO[k] || 1500) * (PERIODO[k] >= 6000 ? 4 : 2.5) + 3500;

/** Escolhe a próxima leitura. De cada 5, três são rotação e velocidade; as outras duas vão para a mais atrasada. */
export class Rodizio {
  constructor() {
    this.i = 0;
    this.ult = {};
    this.visiveis = new Set();
    this.so = null;
    this.extra = null;
    this.aoExtra = null;
    this.j = 0;
  }
  /** Intercala leituras avulsas (as sondas) com as do painel, meio a meio, sem parar os relógios. */
  intercala(pids, fn) {
    this.extra = pids;
    this.aoExtra = fn;
  }
  proxima(sup, agora = performance.now()) {
    /* a temperatura da água passa na frente de tudo, até de uma medição armada: é o que evita fundir o motor */
    this.t0 ??= agora;
    if (sup.has('05') && agora - (this.ult.agua ?? this.t0) > 5000) {
      this.ult.agua = agora;
      return '05';
    }
    if (this.extra && this.extra.length && this.j++ % 2) return this.extra[(this.j >> 1) % this.extra.length];
    if (this.so) {
      const L = this.so.filter(k => sup.has(PID_DE[k]));
      if (L.length) return PID_DE[L[this.i++ % L.length]];
    }
    const vez = ['r', 'x', 'v', 'r', 'x'][this.i++ % 5];
    if (vez === 'x') {
      let m = null,
        at = 1;
      for (const k in PERIODO) {
        if (!sup.has(PID_DE[k])) continue;
        const a = (agora - (this.ult[k] ?? -1e6)) / (PERIODO[k] * (this.visiveis.has(k) ? 0.6 : 1));
        if (a > at) {
          at = a;
          m = k;
        }
      }
      if (m) {
        this.ult[m] = agora;
        return PID_DE[m];
      }
    }
    const k = vez === 'v' ? 'v' : 'r';
    return sup.has(PID_DE[k]) ? PID_DE[k] : sup.has('0C') ? '0C' : [...sup].find(p => PIDS[p]) || null;
  }
}
