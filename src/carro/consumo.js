/* Consumo de combustível: a média desde que você zerou, o imediato, o gasto em cada velocidade e o acerto pela bomba. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar } from '../nucleo/armazem.js';
import { le, poe, ligado, ehDemo, con } from '../nucleo/estado.js';
import { fx } from '../nucleo/util.js';
import { vazao, poeAcerto } from './motor.js';
import { bordo, resumoAtual } from './viagem.js';

/* ---------- imediato ---------- */
/** km/l andando; parado, litros por hora, porque km/l parado seria zero. Só aparece para quem escolher. */
export function consumoAgora() {
  const v = le('v'),
    h = le('lh'),
    c = le('cons');
  if (v != null && v < 5) return h == null ? null : { x: h, t: fx(h, 1), u: 'l/h', parado: true };
  return c == null ? null : { x: c, t: c >= 29.5 ? '30+' : fx(c, 1), u: 'km/l' };
}
/* no primeiro quilômetro a média ainda pula demais para valer, ainda mais com o motor frio */
const MINIMO = 1;
/** Média só da viagem de agora. */
export function mediaViagem() {
  const a = resumoAtual();
  return a && a.dist >= MINIMO ? a.kml : null;
}
/** O que o carro está fazendo: quilômetros divididos por litros desde que a medição foi zerada. */
export function media() {
  if (con.fonte === 'replay') return le('med');
  const m = medida();
  return m.km >= MINIMO && m.l > 0.02 ? m.km / m.l : null;
}
/** Tanque para o painel: { f: quanto resta de 0 a 1, aut: km }. Null enquanto não houver um tanque cheio registrado. */
let tq = { t: 0, v: null };
export function tanque() {
  if (ehDemo()) return { f: 0.64, aut: 402 };
  if (Date.now() - tq.t > 5000) {
    const b = bordo();
    tq = { t: Date.now(), v: b.resta == null ? null : { f: b.resta / b.tq, aut: b.aut } };
  }
  return tq.v;
}
const reTanque = () => {
  tq.t = 0;
};
ouve('ajustes', reTanque);
ouve('viagem', reTanque);

/* ---------- medição ---------- */
const nova = () => ({ ini: Date.now(), km: 0, l: 0, t: 0, tp: 0, lp: 0 });
export const FAIXAS_VEL = ['20 a 40', '40 a 60', '60 a 80', '80 a 100', '100 a 120', 'acima de 120'];
const vazias = () => ({ k: Array(6).fill(0), l: Array(6).fill(0) });
/* Primeira vez com a medição: aproveita as viagens feitas com a 2.0.1, para a média aparecer na hora. As de antes ficam
   de fora: a 2.0 gravava viagem da demonstração, e as mais antigas usavam outra conta. `lp` nulo: gasto parado não medido. */
export function semente(vs = ler('viagens', []), desde = Date.UTC(2026, 11, 30, 10, 16)) {
  const V = vs.filter(v => v.d >= desde && v.litros > 0.02 && v.dist >= 0.3),
    soma = f => V.reduce((s, v) => s + f(v), 0);
  if (!V.length) return null;
  return {
    ini: Math.min(...V.map(v => v.d)),
    km: soma(v => v.kmc ?? v.dist),
    l: soma(v => v.litros),
    t: soma(v => v.tmov),
    tp: soma(v => Math.max(0, v.dur - v.tmov)),
    lp: null,
  };
}
let doCarro = { m: ler('medCons') || semente() || nova(), v: ler('consVel') || vazias() },
  daDemo = null;
/* a demonstração já começa com uma média, senão ficaria vazia até rodar 1 km */
const exemplo = () => ({
  m: { ini: Date.now() - 1.5 * 864e5, km: 38, l: 3.9, t: 3100, tp: 520, lp: 0.24 },
  v: vazias(),
});
const conta = () => (ehDemo() ? (daDemo ||= exemplo()) : doCarro);
/** Medição em andamento: { ini, km, l, t e tp (segundos andando e parado), lp (litros parado, ou null) }. */
export const medida = () => conta().m;
ouve('origem', () => {
  daDemo = null;
});

let salvo = 0,
  mudou = false;
function salva() {
  if (!mudou) return;
  mudou = false;
  salvo = Date.now();
  guardar('medCons', doCarro.m);
  guardar('consVel', doCarro.v);
}
addEventListener('pagehide', salva);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') salva();
});
/** Fecha a medição de agora e começa outra. A que terminou fica na lista. */
export function zeraMedida() {
  const m = medida();
  if (ehDemo()) daDemo.m = nova();
  else {
    if (m.km >= MINIMO && m.l > 0.02)
      guardar(
        'consHist',
        [{ d: m.ini, f: Date.now(), km: m.km, l: m.l, preco: aj.preco || null }, ...ler('consHist', [])].slice(0, 30),
      );
    doCarro.m = nova();
    mudou = true;
    salva();
  }
  emite('consumo');
}
export const apagaMedida = d =>
  guardar(
    'consHist',
    ler('consHist', []).filter(m => m.d !== d),
  );

/* Consumo por velocidade só conta com a velocidade firme por 5 s: acelerando, o gasto é da arrancada. */
let ult = [];
export function firme(L, t, v) {
  L.push([t, v]);
  while (t - L[0][0] > 5000) L.shift();
  if (t - L[0][0] < 4000) return false;
  let a = v,
    b = v;
  for (const [, x] of L) {
    a = Math.min(a, x);
    b = Math.max(b, x);
  }
  return b - a <= 5;
}
let ant = 0;
ouve('quarto', t => {
  const dt = Math.min(1, (t - (ant || t)) / 1000);
  ant = t;
  if (!ligado() || con.fonte === 'replay') {
    ult = [];
    return;
  }
  const md = media();
  if (md != null) poe('med', md, 5000);
  /* só conta quando dá para medir: distância sem o combustível conhecido estragaria a média */
  const q = vazao(),
    v = le('v');
  if (q == null || v == null) return;
  const C = conta(),
    m = C.m,
    km = (v * dt) / 3600,
    l = q * dt;
  m.km += km;
  m.l += l;
  if (v > 2) m.t += dt;
  else {
    m.tp += dt;
    if (m.lp != null) m.lp += l;
  }
  if (firme(ult, t, v) && v >= 20) {
    const i = Math.min(5, Math.floor((v - 20) / 20));
    C.v.k[i] += km;
    C.v.l[i] += l;
    /* o carro muda com o tempo: depois de 300 km numa faixa, o antigo passa a pesar metade */
    if (C.v.k[i] > 300) {
      C.v.k[i] /= 2;
      C.v.l[i] /= 2;
    }
  }
  if (ehDemo()) return;
  mudou = true;
  if (Date.now() - salvo > 10000) salva();
});
/** Média em cada faixa de velocidade já rodada por pelo menos 500 m. */
export const porVelocidade = (V = conta().v) =>
  FAIXAS_VEL.map((n, i) => ({ n, km: V.k[i], kml: V.l[i] > 0.001 ? V.k[i] / V.l[i] : null })).filter(
    f => f.km >= 0.5 && f.kml != null,
  );

/* ---------- acerto pela bomba ---------- */
/** Compara os litros que o app mediu com os que entraram na bomba, entre tanques cheios.
    Devolve { f: fator, n: tanques usados } ou null. Fora de 0,7 a 1,4 é dado digitado errado, não sensor. */
export function acertoBomba(ab = ler('abast', []), vs = ler('viagens', [])) {
  const L = [...ab].sort((a, b) => a.km - b.km),
    P = [];
  let u = null,
    lit = 0;
  for (const e of L) {
    if (u) lit += e.l;
    if (!e.cheio) continue;
    const km = u ? e.km - u.km : 0;
    if (km >= 80) {
      const V = vs.filter(v => v.d >= u.d && v.d < e.d && v.litros > 0),
        kv = V.reduce((s, v) => s + (v.kmc ?? v.dist), 0),
        lv = V.reduce((s, v) => s + v.litros / (v.ac || 1), 0),
        parte = kv / km;
      if (parte >= 0.6 && parte <= 1.2 && lv > 1) P.push({ real: lit * Math.min(1, parte), app: lv });
    }
    u = e;
    lit = 0;
  }
  const U = P.slice(-3);
  if (!U.length) return null;
  const f = U.reduce((s, p) => s + p.real, 0) / U.reduce((s, p) => s + p.app, 0);
  return f >= 0.7 && f <= 1.4 ? { f, n: U.length } : { f: 1, n: U.length, ruim: true };
}
export let acerto = null;
function refaz() {
  acerto = acertoBomba();
  poeAcerto(acerto && aj.ajBomba ? acerto.f : 1);
}
refaz();
ouve('ajustes', refaz);
