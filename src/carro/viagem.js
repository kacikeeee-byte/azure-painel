/* Viagens, tanque, abastecimentos e manutenção. A viagem começa com o motor e termina quando ele desliga. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, apagar, MODELO, F30 } from '../nucleo/armazem.js';
import { le, ligado, ehDemo, con } from '../nucleo/estado.js';
import { vazao, partEtanol, acertoAtual, somaKm, somaLitros, odometro } from './motor.js';
import { Medidor, novaEco, energia } from './economia.js';
import { fala } from '../nucleo/voz.js';
import { falado, milhar } from '../nucleo/util.js';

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
  ec: novaEco(),
  /* para o Azure Guardian. [soma, segundos]: água com o motor já quente e andando, tensão com o motor girando.
     Lenta quente: [soma, soma dos quadrados, segundos] */
  a0: null,
  qt: 0,
  wq: [0, 0],
  wm: null,
  bt: [0, 0],
  ln: [0, 0, 0],
  /* maior pressão do turbo com o pé no fundo, em bar */
  pb: null,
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
let medidor = null,
  aoFrear = () => {};
/** Quem quer saber de cada freada forte (o trajeto marca no mapa). */
export const quandoFrear = f => {
  aoFrear = f;
};
let ant = 0,
  parado = 0,
  sumiu = 0,
  mudo = 0,
  naLenta = 0;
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
    if (!ehDemo()) somaLitros(q * dt);
    a.kmc += km;
    if (v <= 2) a.lpar += q * dt;
  }
  if (!medidor || medidor.ec !== a.ec) medidor = new Medidor(a.ec, () => aoFrear());
  if (F30) energia(partEtanol());
  medidor.passo({ t: t / 1000, dt, v, r, acel: le('acel'), q, agua: le('agua'), massa: aj.massa || 1530 });
  if (a.frio == null && le('agua') != null) a.frio = (a.a0 = le('agua')) < 50;
  vigia(a, dt, r, v);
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
    if (parado > MODELO.parado) termina();
  } else parado = 0;
});
/** O que cada viagem deixa para comparar com as outras. Só conta em situações parecidas, senão compara trânsito com estrada. */
function vigia(a, dt, r, v) {
  const ag = le('agua'),
    b = le('bat'),
    tb = le('turbo');
  if (F30 && tb != null && r > 2000 && (le('acel') ?? 0) > 80) a.pb = Math.max(a.pb ?? tb, tb);
  if (ag != null) {
    a.wm = Math.max(a.wm ?? ag, ag);
    if (ag >= 80) a.qt += dt;
    /* três minutos depois de quente, andando: aí quem manda é o termostato, não a partida nem o trânsito */
    if (a.qt > 180 && v > 20) {
      a.wq[0] += ag * dt;
      a.wq[1] += dt;
    }
  }
  if (b != null && r > 900) {
    a.bt[0] += b * dt;
    a.bt[1] += dt;
  }
  naLenta = v < 2 && r > 400 && r < 1100 && (le('acel') ?? 0) < 25 ? naLenta + dt : 0;
  /* os 4 primeiros segundos são o giro ainda caindo */
  if (naLenta > 4 && ag >= 80) {
    a.ln[0] += r * dt;
    a.ln[1] += r * r * dt;
    a.ln[2] += dt;
  }
}
const casas = (x, d) => (x == null ? null : +x.toFixed(d));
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
  const { wq = [0, 0], bt = [0, 0], ln = [0, 0, 0] } = a,
    lr = ln[2] > 20 ? ln[0] / ln[2] : null;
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
    a0: a.a0,
    wq: wq[1] > 60 ? casas(wq[0] / wq[1], 1) : null,
    wm: casas(a.wm, 0),
    bt: bt[1] > 60 ? casas(bt[0] / bt[1], 2) : null,
    lr: casas(lr, 0),
    ld: lr == null ? null : casas(Math.sqrt(Math.max(0, ln[1] / ln[2] - lr * lr)), 1),
    pb: casas(a.pb ?? null, 2),
    avisos: a.avisos,
    uso: a.uso,
    ec: a.ec && Object.fromEntries(Object.entries(a.ec).map(([k, x]) => [k, +x.toFixed(4)])),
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

/* ---------- tanque ---------- */
/** O painel do carro mostra quatro algarismos sem a vírgula: "0439" são 43,9 litros. No 6.0 são seis, três de cada lado
    do tanque: "237415" são 23,7 mais 41,5. */
export function litrosDoPainel(t) {
  const s = String(t ?? '').replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (/^\d{6}$/.test(s)) return (+s.slice(0, 3) + +s.slice(3)) / 10;
  const x = /[.,]/.test(s) ? parseFloat(s.replace(',', '.')) : s.length > 2 ? +s / 10 : +s;
  return isFinite(x) ? x : null;
}
/* onde a viagem estava quando o tanque foi cheio ou lido: o que ela gastou antes disso não sai dele */
const ponto = () => {
  const a = ehDemo() ? null : atual || (aberta && Date.now() - aberta.salvo < RETOMA ? aberta : null);
  return a ? { v: a.ini, la: a.litros } : {};
};
/** Litros lidos no painel do carro. Valem daqui para a frente, até o próximo tanque cheio ou a próxima leitura. */
export function acertaTanque(l) {
  guardar('tanqueReal', { d: Date.now(), l, ...ponto() });
  emite('ajustes', 'tanque');
}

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
  guardar('abast', [...ler('abast', []), { d: Date.now(), ...ponto(), ...e }].slice(-120));
  if (e.p) aj.preco = e.p;
  emite('ajustes');
}
export const apagaAbast = d =>
  guardar(
    'abast',
    ler('abast', []).filter(x => x.d !== d),
  );

/* Quando a central informa o nível, ele manda na conta. A gasolina balança: vale a mediana de várias leituras. */
let nivelLido = null,
  nivs = [],
  nivT = 0;
ouve('dado', k => {
  if (k !== 'nivel' || ehDemo() || con.fonte === 'replay') return;
  nivs.push(le('nivel'));
  if (nivs.length > 25) nivs.shift();
  if (nivs.length >= 3) nivelLido = [...nivs].sort((a, b) => a - b)[nivs.length >> 1];
});
function guardaNivel() {
  if (Date.now() - nivT < 60000) return;
  nivT = Date.now();
  guardar('tanqueReal', { d: nivT, l: ((aj.tanque || 63) * nivelLido) / 100, ...ponto() });
}

/** Tanque, autonomia e gastos do mês. */
export function bordo() {
  if (nivelLido != null) guardaNivel();
  const tq = aj.tanque || 63,
    ab = [...ler('abast', [])].sort((a, b) => a.d - b.d),
    vs = ler('viagens', []),
    cheio = [...ab].reverse().find(a => a.cheio),
    real = ler('tanqueReal'),
    /* a conta parte do que for mais novo: o último tanque cheio ou os litros lidos no painel do carro */
    de = real && !(cheio && cheio.d > real.d) ? real : cheio && { ...cheio, l: tq };
  let resta = null;
  if (de) {
    const dep = ab.filter(a => a.d > de.d).reduce((s, a) => s + a.l, 0),
      gasto = [...vs, ...(atual && !ehDemo() ? [{ d: atual.ini, litros: atual.litros }] : [])].reduce(
        (s, v) => s + (v.d > de.d ? v.litros || 0 : v.d === de.v ? Math.max(0, (v.litros || 0) - de.la) : 0),
        0,
      );
    resta = Math.max(0, Math.min(tq, de.l - gasto + dep));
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
/* O painel da E46 conta a revisão pela gasolina queimada, além da distância: cidade e pé fundo desgastam mais o óleo.
   Um litro a cada 10 km é o uso médio; quem gasta mais chega ao limite de litros com menos quilômetros. */
export const KM_POR_LITRO = 10;
const MES = 30.44 * 864e5;
/** Litros desde a última vez. O app só mede quando está conectado: o resto da distância entra na mesma proporção. */
function litrosDesde(m, km, kml) {
  const ka = m.uk == null ? 0 : (aj.kmApp || 0) - m.uk,
    la = m.ul == null ? 0 : (aj.lApp || 0) - m.ul;
  return ka >= 50 && la > 0 ? (la * km) / ka : km / kml;
}
/** Cada revisão com as contas que valem para ela. `f` é quanto resta, de 1 a 0 (negativo: venceu), pela que vence antes. */
export function revisoes(agora = Date.now()) {
  const o = odometro(),
    kml = aj.manut.some(m => m.gas) ? bordo().kml || KM_POR_LITRO : KM_POR_LITRO;
  return aj.manut
    .map((m, i) => {
      const C = [],
        km = o != null && m.u != null ? o - m.u : null;
      if (km != null) {
        C.push({ por: 'km', f: 1 - km / m.i, falta: m.i - km });
        if (m.gas) {
          const l = litrosDesde(m, km, kml),
            lim = m.i / KM_POR_LITRO;
          C.push({ por: 'gas', f: 1 - l / lim, falta: (lim - l) * kml, l, lim });
        }
      }
      if (m.m && m.ud) {
        const t = (agora - m.ud) / MES;
        C.push({ por: 'tempo', f: 1 - t / m.m, falta: null, meses: m.m - t });
      }
      const p = C.reduce((a, b) => (a && a.f <= b.f ? a : b), null) || { por: '', f: null, falta: null },
        perto = p.por === 'tempo' ? p.meses < 1 : p.falta < 1000;
      return { ...m, idx: i, contas: C, ...p, st: p.f == null ? '' : p.f < 0 ? 'al' : perto ? 'av' : 'ok' };
    })
    .sort((a, b) => (a.f ?? 9) - (b.f ?? 9));
}
export const vencidas = () => revisoes().filter(m => m.f != null && m.f < 0);
const prazo = meses => {
  const x = Math.abs(meses),
    n = x < 1 ? Math.max(1, Math.round(x * 30.44)) : Math.round(x);
  return x < 1 ? `${n} ${n > 1 ? 'dias' : 'dia'}` : `${n} ${n > 1 ? 'meses' : 'mês'}`;
};
/** "faltam 4.200 km", "venceu há 2 meses". */
export const textoRevisao = m =>
  m.f == null
    ? 'sem data'
    : `${m.f < 0 ? 'venceu há' : 'faltam'} ${m.por === 'tempo' ? prazo(m.meses) : milhar(Math.abs(m.falta)) + ' km'}`;
/** Registra a revisão feita agora. */
export function fezRevisao(i) {
  Object.assign(aj.manut[i], {
    u: Math.round(odometro()),
    uk: aj.kmApp || 0,
    ul: aj.lApp || 0,
    ud: Date.now(),
  });
}
/** Litros desde a última vez, lidos no painel do carro (teste 3.0): a conta passa a partir deles. */
export function acertaLitros(m, l) {
  const o = odometro();
  if (o == null || m.u == null) return;
  m.uk = (aj.kmApp || 0) - Math.max(50, o - m.u);
  m.ul = (aj.lApp || 0) - l;
}

/* ---------- quando vence ---------- */
/** Quilômetros por dia medidos pelo app nos últimos 45 dias, ou null com menos de uma semana de uso. */
export function ritmo(agora = Date.now()) {
  const L = ler('viagens', []).filter(v => agora - v.d < 45 * 864e5);
  if (L.length < 4) return null;
  const dias = (agora - Math.min(...L.map(v => v.d))) / 864e5;
  return dias < 7 ? null : L.reduce((s, v) => s + v.dist, 0) / dias;
}
/** Dia em que a revisão deve vencer, no ritmo medido. null sem dados ou se já venceu. */
export function vence(m, agora = Date.now()) {
  if (m.f == null || m.f < 0) return null;
  if (m.por === 'tempo') return agora + m.meses * MES;
  const k = ritmo(agora);
  return k > 0.5 ? agora + (m.falta / k) * 864e5 : null;
}
