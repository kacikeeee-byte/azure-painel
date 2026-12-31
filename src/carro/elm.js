/* Conversa com o adaptador ELM327 (o Vgate). Um pedido por vez, sempre com prazo.
   Regras que a versão antiga não tinha:
   - se o adaptador cai, o pedido falha na hora com erro (nada fica esperando para sempre);
   - resposta atrasada de um pedido vencido não é entregue ao pedido seguinte. */
import { espera } from '../nucleo/util.js';
import { F30 } from '../nucleo/modelo.js';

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

/** Mensagens inteiras, já em bytes. Na rede CAN uma resposta longa chega em pedaços: o tamanho em três algarismos numa
    linha ("00B") e depois "0:4100…", "1:…". Aqui os pedaços são colados e a sobra do último é cortada. */
export function mensagens(r) {
  const M = [];
  let c = null;
  for (const b of limpa(r).toUpperCase().split('\n')) {
    const l = b.replace(/\s/g, ''),
      p = l.match(/^([0-9A-F]):([0-9A-F]*)$/);
    if (/^[0-9A-F]{3}$/.test(l)) M.push((c = { n: parseInt(l, 16), h: '' }));
    else if (p) {
      if (!c) M.push((c = { n: 0, h: '' }));
      c.h += p[2];
    } else if (/^([0-9A-F]{2})+$/.test(l)) {
      c = null;
      M.push({ n: 0, h: l });
    }
  }
  return M.map(({ n, h }) => {
    const x = (h.match(/../g) || []).map(q => parseInt(q, 16));
    return n ? (x.length >= n ? x.slice(0, n) : []) : x;
  }).filter(x => x.length);
}
/** Resposta de um pedido com vários itens: { '0C': [..], '0D': [..] }. Para no primeiro item que não conhece. */
export function varios(r, pedidos) {
  const o = {};
  for (const m of mensagens(r)) {
    if (m[0] !== 0x41) continue;
    for (let i = 1; i < m.length;) {
      const p = m[i].toString(16).toUpperCase().padStart(2, '0'),
        n = TAM[p];
      if (!n || !pedidos.includes(p) || i + n >= m.length) break;
      o[p] ??= m.slice(i + 1, i + 1 + n);
      i += 1 + n;
    }
  }
  return o;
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
    /* rede CAN: a central do motor responde sozinha em 7E0 e aceita até seis itens num pedido só */
    this.can = false;
    this.alvo = '';
    this.porVez = 1;
    this.semLote = 0;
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
  /** Vários itens num pedido só. Se a central não aceitar três vezes, volta a perguntar um por um. */
  async pids(L, prazo = 2500) {
    if (L.length < 2) {
      const b = await this.pid(L[0], prazo);
      return b ? { [L[0]]: b } : {};
    }
    const o = varios(await this.cmd('01' + L.join(''), { prazo }), L);
    if (Object.keys(o).length > 1) this.semLote = 0;
    else if (++this.semLote >= 3) {
      this.porVez = 1;
      this.reg('Pedidos em grupo desligados: a central parou de aceitar');
    }
    return o;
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
  /* F30: rede CAN de 500 kbit/s com endereço curto (protocolo 6). E46: linha K (protocolo 3) */
  const SP = F30 ? 'ATSP6' : 'ATSP3';
  Object.assign(elm, { can: false, alvo: '', porVez: 1, semLote: 0 });
  const seq = rapida
    ? ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', SP]
    : ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT1', 'ATSP0'];
  for (const c of seq) await elm.tenta(c, { prazo: c === 'ATZ' ? 4000 : 2000 });
  const volt = await elm.tensao();
  aoPassar('carro', volt);
  const bom = b => b && b.length >= 4;
  let r = await elm.tenta('0100', { prazo: 12000, espera: '4100' });
  if (!bom(bytes(r, '41', '00'))) {
    await elm.tenta(rapida ? 'ATSP0' : SP, { prazo: 2000 });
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
  const pr = (limpa(await elm.tenta('ATDPN', { prazo: 1500 })).match(/^A?([0-9A-C])$/i) || [])[1];
  elm.can = !!pr && parseInt(pr, 16) >= 6;
  if (elm.can) await preparaCan(elm, pr);
  else if (rapida && elm.sup.has('0C')) {
    const t = await elm.tenta('010C1', { prazo: 2500, espera: '410C' });
    elm.unica = !!bytes(t, '41', '0C');
  }
  return { ok: true, volt, resp: '' };
}

/** Rede CAN. No pedido geral respondem o motor e o câmbio juntos, e a lista de um esconderia a do outro. Falando só com
    a central do motor (endereço 7E0, da norma ISO 15765-4) a lista é a certa e não se espera pelos outros. */
async function preparaCan(elm, pr) {
  const lista = async p => {
    const L = mensagens(await elm.tenta('01' + p, { prazo: 4000, espera: '41' + p })).filter(
      m => m[0] === 0x41 && m[1] === parseInt(p, 16) && m.length >= 6,
    );
    /* mais de um módulo: junta as listas */
    return L.length ? [2, 3, 4, 5].map(i => L.reduce((a, m) => a | m[i], 0)) : null;
  };
  if (pr === '6' || pr === '8') {
    await elm.tenta('ATSH7E0', { prazo: 1500 });
    if (await lista('00')) elm.alvo = '7E0';
    else await elm.tenta('ATSH7DF', { prazo: 1500 });
  }
  elm.sup.clear();
  for (const p of ['00', '20', '40', '60']) {
    const b = await lista(p);
    if (!b) break;
    suportados(b, parseInt(p, 16), elm.sup);
    if (!(b[3] & 1)) break;
  }
  if (!elm.alvo) return;
  const L = ['0C', '0D', '05', '0F', '04'].filter(p => elm.sup.has(p));
  if (L.length < 4) return;
  /* só usa o pedido em grupo se a resposta em pedaços vier inteira */
  const o = varios(await elm.tenta('01' + L.join(''), { prazo: 3000 }), L);
  if (L.every(p => o[p])) elm.porVez = 6;
  elm.reg(`CAN ${pr}, central 7E0, ${elm.porVez} item(ns) por pedido`);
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
  /* do bloco 21 em diante só carros mais novos informam */
  23: ['ral', b => (b[0] * 256 + b[1]) / 10],
  '2F': ['nivel', b => (b[0] * 100) / 255],
  34: ['lam', b => (b[0] * 256 + b[1]) / 32768],
  43: ['abs', b => ((b[0] * 256 + b[1]) * 100) / 255],
  46: ['ext', b => b[0] - 40],
  49: ['acel', b => (b[0] * 100) / 255],
  52: ['etanol', b => (b[0] * 100) / 255],
  '5A': ['acel', b => (b[0] * 100) / 255],
  '5C': ['oleo', b => b[0] - 40],
  '5E': ['vaz', b => (b[0] * 256 + b[1]) / 20],
  62: ['torq', b => b[0] - 125],
  63: ['tref', b => b[0] * 256 + b[1]],
};
/** Quantos bytes cada item devolve: sem isso não dá para separar uma resposta com vários. */
const DOIS = ['0C', '10', '23', '43', '5E', '63'];
const TAM = Object.fromEntries(Object.keys(PIDS).map(p => [p, p === '34' ? 4 : DOIS.includes(p) ? 2 : 1]));
export const PID_DE = Object.fromEntries(Object.entries(PIDS).map(([p, [k]]) => [k, p]));
/* O item 11 é a borboleta, não o pedal. No N20 quem dosa o ar é o Valvetronic e a borboleta fica quase toda aberta,
   então o pedal vem dos itens próprios dele, quando a central tem. */
const PEDAL = ['5A', '49', '11'];
PID_DE.acel = '11';
/** Item que traz esta leitura neste carro. */
export const pidDe = (k, sup) => (k === 'acel' && PEDAL.find(p => sup.has(p))) || PID_DE[k];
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
  vaz: 700,
  torq: 700,
  tref: 60000,
  abs: 700,
  oleo: 4000,
  lam: 1500,
  ral: 2000,
  ext: 30000,
  nivel: 15000,
  etanol: 30000,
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
      const L = this.so.filter(k => sup.has(pidDe(k, sup)));
      if (L.length) return pidDe(L[this.i++ % L.length], sup);
    }
    const vez = ['r', 'x', 'v', 'r', 'x'][this.i++ % 5];
    if (vez === 'x') {
      let m = null,
        at = 1;
      for (const k in PERIODO) {
        if (!sup.has(pidDe(k, sup))) continue;
        const a = (agora - (this.ult[k] ?? -1e6)) / (PERIODO[k] * (this.visiveis.has(k) ? 0.6 : 1));
        if (a > at) {
          at = a;
          m = k;
        }
      }
      if (m) {
        this.ult[m] = agora;
        return pidDe(m, sup);
      }
    }
    const k = vez === 'v' ? 'v' : 'r';
    return sup.has(PID_DE[k]) ? PID_DE[k] : sup.has('0C') ? '0C' : [...sup].find(p => PIDS[p]) || null;
  }
  /** Pedido em grupo, até `n` itens: rotação, velocidade e pressão vão em todos; o resto entra pelo atraso. */
  lote(sup, n, agora = performance.now()) {
    const tem = k => sup.has(pidDe(k, sup)),
      S = new Set();
    this.t0 ??= agora;
    if (tem('agua') && agora - (this.ult.agua ?? this.t0) > 5000) S.add('agua');
    if (this.so) for (const k of this.so) tem(k) && S.add(k);
    else {
      for (const k of ['r', 'v', 'map']) if (tem(k)) S.add(k);
      const L = Object.keys(PERIODO)
        .filter(k => !S.has(k) && tem(k))
        .map(k => [k, (agora - (this.ult[k] ?? -1e6)) / (PERIODO[k] * (this.visiveis.has(k) ? 0.6 : 1))])
        /* o pedido em grupo é barato: não espera vencer de todo */
        .filter(x => x[1] > 0.35)
        .sort((a, b) => b[1] - a[1]);
      for (const [k] of L) if (S.size < n) S.add(k);
    }
    const K = [...S].slice(0, n);
    for (const k of K) this.ult[k] = agora;
    return K.map(k => pidDe(k, sup));
  }
}
