/* Viagens, tanque, abastecimentos e manutenção. A viagem começa com o motor e termina quando ele desliga. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, apagar } from '../nucleo/armazem.js';
import { le, ligado, ehDemo, con } from '../nucleo/estado.js';
import { vazao, acertoAtual, somaKm, odometro } from './motor.js';
import { fala } from '../nucleo/voz.js';
import { falado } from '../nucleo/util.js';

const nova = () => ({
  ini: Date.now(),
  dist: 0,
  tmov: 0,
  tpar: 0,
  vmax: 0,
  rmax: 0,
  litros: 0,
  /* km rodados sabendo o consumo: sem isso, um trecho sem a leitura do ar deixaria a média boa demais */
  kmc: 0,
  /* litros gastos com o carro parado */
  lpar: 0,
  aqu: null,
  frio: null,
  uso: Array(32).fill(0),
  lt1: [0, 0],
  lt2: [0, 0],
  avisos: 0,
});
export let atual = null;
/* A viagem em andamento é guardada de tempos em tempos: fechar o app ou travar o celular não a perde. */
const RETOMA = 15 * 60000;
let aberta = null,
  salvou = 0;
const guardaAberta = () => {
  if (!atual || ehDemo()) return;
  salvou = Date.now();
  guardar('viagemAberta', { ...atual, salvo: salvou });
};
addEventListener('pagehide', guardaAberta);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') guardaAberta();
});
let ant = 0,
  parado = 0,
  sumiu = 0,
  mudo = 0;
/* trocou entre carro e demonstração: uma viagem não pode ter dados dos dois, nem a da demonstração ir para o histórico */
ouve('origem', () => {
  if (!ehDemo()) {
    termina();
    return;
  }
  atual = null;
  parado = sumiu = mudo = 0;
  emite('viagem', null);
});
ouve('quarto', t => {
  const dt = Math.min(1, (t - (ant || t)) / 1000);
  ant = t;
  if (con.fonte === 'replay') return;
  if (!ligado()) {
    if (atual && (con.estado === 'voltando' || con.estado === 'semcarro' || con.estado === 'off')) {
      sumiu += dt;
      if (sumiu > (con.estado === 'voltando' ? 180 : 20)) termina();
    }
    return;
  }
  sumiu = 0;
  /* sem leitura não é motor desligado: espera voltar */
  if (le('r') == null) {
    mudo += dt;
    if (atual && mudo > 90) termina();
    return;
  }
  mudo = 0;
  const r = le('r'),
    v = le('v') || 0;
  if (!atual) {
    if (r <= 400) return;
    /* voltou em até 15 minutos: continua a mesma viagem */
    if (aberta && !ehDemo() && Date.now() - aberta.salvo < RETOMA) {
      atual = { ...nova(), kmc: aberta.dist, ...aberta };
      apagaViagem(atual.ini);
    } else atual = nova();
    if (!ehDemo()) aberta = null;
  }
  const a = atual,
    km = (v * dt) / 3600;
  a.dist += km;
  if (!ehDemo()) somaKm(km);
  if (v > 2) a.tmov += dt;
  else a.tpar += dt;
  a.vmax = Math.max(a.vmax, v);
  a.rmax = Math.max(a.rmax, r);
  const q = vazao();
  if (q != null) {
    a.litros += q * dt;
    a.kmc += km;
    if (v <= 2) a.lpar += q * dt;
  }
  if (a.frio == null && le('agua') != null) a.frio = le('agua') < 50;
  if (Date.now() - salvou > 10000) guardaAberta();
  if (a.aqu == null && a.frio && le('agua') >= 80) a.aqu = (Date.now() - a.ini) / 60000;
  const cg = le('carga');
  if (r > 400) a.uso[Math.min(7, Math.floor(r / 1000)) * 4 + Math.min(3, Math.floor((cg || 0) / 25))] += dt;
  if (r > 1200 && cg > 20 && cg < 70)
    for (const n of [1, 2]) {
      const l = le('ltft' + n);
      if (l != null) {
        a['lt' + n][0] += l * dt;
        a['lt' + n][1] += dt;
      }
    }
  if (r < 300) {
    parado += dt;
    if (parado > 8) termina();
  } else parado = 0;
});
/** Fecha a viagem. Devolve o resumo, ou null se foi curta demais. */
export function termina() {
  const a = atual;
  atual = null;
  parado = sumiu = 0;
  if (!a) return null;
  if (!ehDemo()) apagar('viagemAberta');
  const R = resume(a);
  if (!R) {
    emite('viagem', null);
    return null;
  }
  if (ehDemo()) {
    R.demo = 1;
    emite('viagem', R);
    return R;
  }
  guardar('viagens', [R, ...ler('viagens', [])].slice(0, 200));
  fala(`Viagem encerrada. ${falado(R.dist)} quilômetros em ${Math.round(R.dur / 60)} minutos.`);
  emite('viagem', R);
  return R;
}
/** Resumo de uma viagem, ou null se foi curta demais para guardar. */
function resume(a) {
  const dur = a.tmov + a.tpar;
  if (dur < 30 || a.dist < 0.05) return null;
  return {
    d: a.ini,
    dur,
    tmov: a.tmov,
    dist: a.dist,
    vmax: a.vmax,
    rmax: a.rmax,
    litros: a.litros,
    kml: a.litros > 0.01 ? (a.kmc ?? a.dist) / a.litros : null,
    kmc: a.kmc,
    lpar: a.lpar,
    ac: acertoAtual(),
    aqu: a.aqu,
    frio: a.frio,
    lt1: a.lt1[1] > 20 ? a.lt1[0] / a.lt1[1] : null,
    lt2: a.lt2[1] > 20 ? a.lt2[0] / a.lt2[1] : null,
    avisos: a.avisos,
    uso: a.uso,
    preco: aj.preco || null,
  };
}
/* ao abrir o app: fecha a viagem que ficou aberta quando ele foi encerrado */
(() => {
  const a = ler('viagemAberta');
  if (!a) return;
  apagar('viagemAberta');
  const R = resume(a);
  if (R && !ler('viagens', []).some(v => v.d === R.d)) guardar('viagens', [R, ...ler('viagens', [])].slice(0, 200));
  aberta = a;
})();
export const resumoAtual = () =>
  atual
    ? {
        ...atual,
        d: atual.ini,
        dur: atual.tmov + atual.tpar,
        kml: atual.litros > 0.02 ? atual.kmc / atual.litros : null,
        preco: aj.preco,
      }
    : null;
export const custo = v => {
  const p = v.preco || aj.preco;
  return p && v.litros ? v.litros * p : null;
};
export const apagaViagem = d =>
  guardar(
    'viagens',
    ler('viagens', []).filter(v => v.d !== d),
  );

/* ---------- abastecimentos ---------- */
/** Consumo real entre dois tanques cheios. */
export function consumoReal(L = ler('abast', [])) {
  const a = [...L].sort((x, y) => x.km - y.km),
    R = [];
  let ult = null,
    lit = 0;
  for (const e of a) {
    if (ult != null) lit += e.l;
    if (e.cheio) {
      if (ult != null && lit > 0 && e.km > ult) R.push({ de: ult, ate: e.km, kml: (e.km - ult) / lit });
      ult = e.km;
      lit = 0;
    }
  }
  return R;
}
export function abastece(e) {
  guardar('abast', [...ler('abast', []), { d: Date.now(), ...e }].slice(-120));
  if (e.p) aj.preco = e.p;
  emite('ajustes');
}
export const apagaAbast = d =>
  guardar(
    'abast',
    ler('abast', []).filter(x => x.d !== d),
  );

/** Tanque, autonomia e gastos do mês. */
export function bordo() {
  const tq = aj.tanque || 63,
    ab = [...ler('abast', [])].sort((a, b) => a.d - b.d),
    vs = ler('viagens', []),
    cheio = [...ab].reverse().find(a => a.cheio);
  let resta = null;
  if (cheio) {
    const dep = ab.filter(a => a.d > cheio.d).reduce((s, a) => s + a.l, 0),
      gasto =
        vs.filter(v => v.d > cheio.d).reduce((s, v) => s + (v.litros || 0), 0) +
        (atual && !ehDemo() ? atual.litros : 0);
    resta = Math.max(0, Math.min(tq, tq - gasto + dep));
  }
  const cr = consumoReal(ab),
    kv = vs.filter(v => v.litros > 0.05 && v.dist > 2).slice(0, 15),
    kl = kv.reduce((s, v) => s + v.litros, 0);
  const kml = cr.length ? cr[cr.length - 1].kml : kl > 0.5 ? kv.reduce((s, v) => s + v.dist, 0) / kl : null;
  const m0 = new Date();
  m0.setDate(1);
  m0.setHours(0, 0, 0, 0);
  const mes = vs.filter(v => v.d >= m0.getTime()),
    km = mes.reduce((s, v) => s + v.dist, 0),
    L = mes.reduce((s, v) => s + (v.litros || 0), 0),
    par = mes.filter(v => v.lpar != null),
    cs = mes.map(custo).filter(x => x != null);
  return {
    tq,
    resta,
    kml,
    aut: resta != null && kml ? resta * kml : null,
    mes: {
      n: mes.length,
      km,
      L,
      kml: L > 0.2 ? km / L : null,
      custo: cs.length ? cs.reduce((a, b) => a + b, 0) : null,
      tpar: par.reduce((s, v) => s + Math.max(0, v.dur - v.tmov), 0),
      Lpar: par.reduce((s, v) => s + v.lpar, 0),
    },
  };
}

/* ---------- manutenção ---------- */
export function revisoes() {
  const o = odometro();
  return aj.manut
    .map((m, i) => {
      const falta = o != null && m.u != null ? m.i - (o - m.u) : null;
      return { ...m, idx: i, falta, st: falta == null ? '' : falta < 0 ? 'al' : falta < 1000 ? 'av' : 'ok' };
    })
    .sort((a, b) => (a.falta ?? 9e9) - (b.falta ?? 9e9));
}
export const vencidas = () => revisoes().filter(m => m.falta != null && m.falta < 0);

/* ---------- mistura ao longo das viagens ---------- */
export function tendencia() {
  const vs = ler('viagens', []).filter(v => v.lt1 != null);
  if (vs.length < 4) return 'Ainda há poucas viagens para ver uma tendência.';
  const m = a => a.reduce((s, v) => s + v.lt1, 0) / a.length,
    dif = m(vs.slice(0, 3)) - m(vs.slice(3, 10)),
    t = Math.abs(dif).toFixed(1).replace('.', ',');
  return Math.abs(dif) < 3
    ? 'A correção longa está estável entre as viagens.'
    : dif > 0
      ? `A correção longa do banco 1 subiu ${t} pontos nas últimas viagens: o motor está ficando mais pobre. Pode ser começo de ar falso.`
      : `A correção longa do banco 1 caiu ${t} pontos nas últimas viagens: o motor está ficando mais rico.`;
}
