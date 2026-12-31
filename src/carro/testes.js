/* Testes guiados. Cada um é um roteiro com passos; a tela só mostra o que o roteiro manda.
   Se o carro desconecta ou a pessoa para, o roteiro acaba na hora: nada fica rodando com leitura velha. */
import { ouve, emite } from '../nucleo/eventos.js';
import { ler, guardar, EH_E46, F30 } from '../nucleo/armazem.js';
import { le, ehDemo, con, brutaV, totalLeituras } from '../nucleo/estado.js';
import { espera, fx, sinal, media, desvio, limita } from '../nucleo/util.js';
import { fala, bip } from '../nucleo/voz.js';
import { ORDEM } from './canais.js';
import { elmAtual, caboAtual, exclusivo, motorista, rodizio } from './conexao.js';
import { ehAutomatico } from './motor.js';
import { hexa } from './ds2.js';
import { gps, quer, larga, gpsVivo } from './gps.js';
import { leSondas, analisaSondas } from './vigias.js';

export class Parou extends Error {}
export class Roteiro {
  constructor(tipo, aoMudar) {
    this.tipo = tipo;
    this.aoMudar = aoMudar;
    this.fim = false;
    this.pula = false;
    this.t = { titulo: '', dica: '', leitura: '—', nv: '', prog: 0, nota: '' };
  }
  mostra(o) {
    Object.assign(this.t, o);
    this.aoMudar(this.t);
  }
  passo(titulo, dica, { voz, demo, prog } = {}) {
    this.pula = false;
    if (demo !== undefined) motorista(demo);
    this.mostra({ titulo, dica, leitura: '—', nv: '', nota: '', ...(prog != null ? { prog } : {}) });
    fala(voz || titulo + '. ' + dica, true);
  }
  para() {
    this.fim = true;
  }
  /** Pausa que acaba o roteiro se a pessoa parou ou o carro caiu. */
  async dorme(ms, semCarro) {
    await espera(ms);
    if (this.fim) throw new Parou('parado');
    if (con.estado === 'off' || (!semCarro && !['on', 'semcarro'].includes(con.estado))) throw new Parou('caiu');
  }
}
const item = (nv, t, d) => ({ nv, t, d });
export const pior = L => (L.some(x => x.nv === 'al') ? 'al' : L.some(x => x.nv === 'av') ? 'av' : 'ok');
function guarda(tipo, itens, extra = {}) {
  const R = { tipo, d: Date.now(), nv: pior(itens), itens, ...extra };
  if (!ehDemo()) {
    guardar('guiados', [R, ...ler('guiados', [])].slice(0, 24));
    emite('ajustes');
  }
  return R;
}
const soma = n => {
  const s = le('stft' + n),
    l = le('ltft' + n);
  return s == null && l == null ? null : (s || 0) + (l || 0);
};

/* ---------- check-up: lenta e 2.500 rpm ---------- */
async function checkup(R) {
  const F = [
      [
        'lenta',
        'Marcha lenta',
        'Não encoste no acelerador.',
        38,
        () => {
          const r = le('r');
          return r > 500 && r < 1150 && (le('v') || 0) < 3;
        },
        { r: 760 },
        'Tire o pé do acelerador.',
      ],
      [
        'alta',
        'Segure em 2.500 rpm',
        'Acelere devagar, parado.',
        28,
        () => {
          const r = le('r');
          return r >= 2200 && r <= 2800 && (le('v') || 0) < 3;
        },
        { r: 2500 },
        'Fique entre 2.200 e 2.800 rpm.',
      ],
    ],
    C = {},
    ag0 = le('agua');
  for (const [id, t, d, seg, bom, demo, dica] of F) {
    R.passo(t, d, { demo });
    C[id] = { r: [], t1: [], t2: [], maf: [] };
    let n = 0,
      ini = performance.now();
    while (n < seg * 4 && !R.pula) {
      await R.dorme(250);
      const r = le('r'),
        ok = bom();
      if (r == null) {
        R.mostra({ leitura: 'sem leitura', nv: 'av' });
        continue;
      }
      if (ok && performance.now() - ini > (id === 'lenta' ? 3000 : 1500)) {
        n++;
        const c = C[id];
        c.r.push(r);
        for (const b of [1, 2]) {
          const x = soma(b);
          if (x != null) c['t' + b].push(x);
        }
        if (le('maf') != null) c.maf.push(le('maf'));
      }
      R.mostra({
        leitura: fx(r) + ' rpm',
        nv: ok ? 'ok' : 'av',
        nota: ok ? 'Ótimo, continue assim.' : dica,
        prog: ((id === 'alta' ? 38 : 0) + n / 4) / 66,
      });
    }
  }
  const L = C.lenta,
    A = C.alta,
    o = [],
    sd = desvio(L.r),
    mr = media(L.r);
  if (mr != null)
    o.push(
      item(
        sd < 25 ? 'ok' : sd < 50 ? 'av' : 'al',
        `Lenta em ${fx(mr)} rpm, varia ${fx(sd)}`,
        sd < 25
          ? 'Bem estável.'
          : sd < 50
            ? 'Um pouco irregular. Pode ser ar falso, velas ou corpo de borboleta sujo.'
            : 'Instável. Investigue ar falso, ignição e a válvula de marcha lenta.',
      ),
    );
  for (const b of [1, 2]) {
    const l = media(L['t' + b]),
      a = media(A['t' + b]);
    if (l == null) continue;
    const q = `${sinal(l)}% na lenta, ${sinal(a)}% a 2.500 rpm.`;
    let nv = 'ok',
      tx = 'Dentro do normal: ' + q;
    if (l > 10 && a != null && l - a >= 5) {
      nv = 'al';
      tx = `${q} Pobre na lenta e melhor em alta costuma ser ar falso: confira sanfona, mangueiras de vácuo, junta do coletor e respiro do cárter.`;
    } else if (l > 10) {
      nv = 'al';
      tx = `${q} Pobre nos dois regimes costuma ser sensor MAF sujo ou pressão de combustível baixa.`;
    } else if (l < -10 || (a != null && a < -10)) {
      nv = 'al';
      tx = `${q} Rica: procure bico pingando, pressão alta ou MAF lendo a mais.`;
    } else if (Math.abs(l) > 6 || (a != null && Math.abs(a) > 6)) {
      nv = 'av';
      tx = `${q} Um pouco alta, mas aceitável. Acompanhe.`;
    }
    o.push(item(nv, F30 ? 'Mistura' : `Mistura, banco ${b} (cilindros ${b === 1 ? '1 a 3' : '4 a 6'})`, tx));
  }
  if (!L.t1.length && !L.t2.length)
    o.push(item('av', 'Mistura', 'O carro não informou as correções, então não deu para avaliar ar falso.'));
  const m = media(L.maf);
  if (m != null && EH_E46)
    o.push(
      item(
        m < 2.8 ? 'av' : 'ok',
        `Fluxo de ar na lenta: ${fx(m, 1)} g/s`,
        m < 2.8
          ? 'Abaixo dos 3 a 5 g/s esperados para o 2.5. Pode ser MAF sujo ou ar falso.'
          : 'Dentro dos 3 a 5 g/s esperados para o 2.5.',
      ),
    );
  if (ag0 != null && ag0 < 75)
    o.push(
      item(
        'av',
        'O motor estava frio',
        `A água estava a ${fx(ag0)} °C. Repita acima de 80 °C para um resultado confiável.`,
      ),
    );
  return guarda('ck', o);
}

/* ---------- bateria, partida e alternador ---------- */
async function bateria(R) {
  if ((le('r') || 0) > 400 && !ehDemo())
    throw new Parou('O motor está ligado. Desligue, deixe só a ignição ligada e comece de novo.');
  R.passo('Medindo parado', 'Motor desligado, ignição ligada. Não mexa em nada.', { demo: { motor: false }, prog: 0 });
  if (ehDemo()) await R.dorme(1800);
  const V = async ms => {
    const e = elmAtual();
    const x = e ? await e.tensao().catch(() => null) : le('bat');
    await R.dorme(ms ?? 40, true);
    return x;
  };
  return exclusivo(async () => {
    const rep = [];
    let t0 = performance.now();
    while (performance.now() - t0 < 3500) {
      const v = await V(120);
      if (v != null) rep.push(v);
      R.mostra({ leitura: fx(v, 1) + ' V', prog: (0.2 * (performance.now() - t0)) / 3500 });
    }
    const vr = media(rep);
    if (vr == null) throw new Parou('O adaptador não informou a tensão.');
    R.passo('Dê a partida', 'Ligue o motor normalmente.', { demo: { motor: true }, prog: 0.2 });
    let vmin = 99,
      caiu = false,
      pos = [],
      sumiu = 0;
    t0 = performance.now();
    while (pos.length < 12) {
      if (performance.now() - t0 > 45000) {
        if (!caiu && !sumiu) throw new Parou('Não percebi a partida em 45 segundos. Comece de novo.');
        break;
      }
      if (con.estado !== 'on' && con.estado !== 'semcarro') {
        if (!sumiu) sumiu = performance.now();
        R.mostra({
          leitura: 'reconectando',
          nv: 'av',
          nota: 'O adaptador reiniciou com a queda de tensão. Pode continuar.',
        });
        await R.dorme(400, true);
        if (performance.now() - sumiu > 40000) throw new Parou('O adaptador não voltou depois da partida.');
        continue;
      }
      const v = await V(30);
      if (v == null) continue;
      vmin = Math.min(vmin, v);
      if (v < vr - 0.8) caiu = true;
      if ((caiu || sumiu) && v > 13) pos.push(v);
      R.mostra({
        leitura: fx(v, 1) + ' V',
        nota: vmin < 99 ? `Mínima: ${fx(vmin, 1)} V` : '',
        nv: '',
        prog: 0.2 + Math.min(0.3, pos.length / 40),
      });
    }
    const vc = media(pos),
      o = [];
    let vl = null;
    if (vc != null) {
      R.passo('Ligue tudo', 'Faróis, ar no máximo e desembaçador traseiro.', {
        demo: { r: 760, motor: true },
        prog: 0.55,
      });
      for (let i = 8; i > 0; i--) {
        R.mostra({ leitura: i + ' s' });
        await R.dorme(1000);
      }
      R.mostra({ titulo: 'Medindo com carga', dica: 'Deixe tudo ligado.' });
      const L = [];
      t0 = performance.now();
      while (performance.now() - t0 < 8000) {
        const v = await V(120);
        if (v != null) L.push(ehDemo() ? v - 0.3 : v);
        R.mostra({ leitura: fx(v, 1) + ' V', prog: 0.65 + (0.35 * (performance.now() - t0)) / 8000 });
      }
      vl = media(L);
    }
    o.push(
      item(
        vr >= 12.4 ? 'ok' : vr >= 12.1 ? 'av' : 'al',
        `Parada: ${fx(vr, 1)} V`,
        vr >= 12.4
          ? 'Bem carregada.'
          : vr >= 12.1
            ? 'Carga parcial. Rode mais tempo ou use um carregador.'
            : 'Descarregada, ou pode estar no fim da vida.',
      ),
    );
    if (sumiu)
      o.push(
        item(
          'al',
          'O adaptador reiniciou na partida',
          'A tensão caiu tanto que o Vgate desligou por um instante. Pode ser bateria fraca ou mau contato nos cabos e no aterramento.',
        ),
      );
    else
      o.push(
        item(
          vmin >= 10 ? 'ok' : vmin >= 9.6 ? 'av' : 'al',
          `Mínima na partida: ${fx(vmin, 1)} V`,
          vmin >= 10
            ? 'Bateria e motor de arranque saudáveis.'
            : vmin >= 9.6
              ? 'No limite. Pode ser a bateria envelhecendo.'
              : 'Pode ser bateria fraca, ou cabos e aterramento com mau contato. Num dia frio pode não pegar.',
        ),
      );
    if (vc != null)
      o.push(
        item(
          vc >= 13.4 && vc <= 14.8 ? 'ok' : 'al',
          `Alternador: ${fx(vc, 1)} V`,
          vc >= 13.4 && vc <= 14.8
            ? 'Carregando normalmente.'
            : vc < 13.4
              ? 'Carga baixa. Veja alternador, regulador e correia.'
              : 'Tensão alta. O regulador pode estar com defeito.',
        ),
      );
    if (vl != null)
      o.push(
        item(
          vl >= 13.2 ? 'ok' : vl >= 12.8 ? 'av' : 'al',
          `Com tudo ligado: ${fx(vl, 1)} V`,
          vl >= 13.2
            ? 'O alternador dá conta de toda a carga.'
            : vl >= 12.8
              ? 'Cai sob carga: pode ser alternador cansado ou correia escorregando.'
              : 'O alternador não dá conta e a bateria está sendo gasta com o carro ligado.',
        ),
      );
    return guarda('pt', o);
  });
}

/* ---------- sondas lambda ---------- */
async function sondas(R) {
  const e = elmAtual();
  if (!e) throw new Parou('Este teste é feito com o Vgate.');
  if (!['14', '18', '15', '19'].some(p => e.sup.has(p)) && !ehDemo())
    throw new Parou('A central do seu carro não informa as sondas pelo OBD2.');
  if (ehDemo()) ['14', '18', '15', '19'].forEach(p => e.sup.add(p));
  R.passo('Segure em 2.500 rpm', 'Motor quente e carro parado.', { demo: { r: 2500 }, prog: 0 });
  let t0 = performance.now();
  while (performance.now() - t0 < 25000 && !((le('r') || 0) >= 2000) && !R.pula) {
    await R.dorme(250);
    R.mostra({ leitura: fx(le('r')) + ' rpm', nv: 'av', nota: 'Suba até 2.500 rpm.' });
  }
  t0 = performance.now();
  R.mostra({ titulo: 'Medindo as sondas', nota: '' });
  const d = await leSondas(14, {
    vivo: () => !R.fim,
    aoLer: x =>
      R.mostra({
        sondas: x,
        leitura: fx(14 - (performance.now() - t0) / 1000) + ' s',
        nv: '',
        prog: (performance.now() - t0) / 14000,
      }),
  });
  if (R.fim) throw new Parou('parado');
  const o = analisaSondas(d || {}).flatMap(b => {
    const L = [
      item(
        b.tp >= 5 ? 'ok' : b.tp >= 2 ? 'av' : 'al',
        `Antes do catalisador, banco ${b.n}: ${fx(b.tp)} trocas em 10 s`,
        (b.tp >= 5
          ? 'Oscila bem entre rico e pobre.'
          : b.tp >= 2
            ? 'Oscila devagar. Sonda cansada piora consumo e mistura.'
            : b.max < 0.3
              ? 'Parada em pobre. Confira ar falso ou a própria sonda.'
              : b.min > 0.6
                ? 'Parada em rico. Confira bicos e pressão de combustível.'
                : 'Quase não oscila. Pode estar no fim da vida.') + ` De ${fx(b.min, 2)} a ${fx(b.max, 2)} V.`,
      ),
    ];
    if (b.idx != null)
      L.push(
        item(
          b.idx <= 0.35 ? 'ok' : b.idx <= 0.6 ? 'av' : 'al',
          `Catalisador, banco ${b.n}`,
          b.idx <= 0.35
            ? 'A sonda de depois está estável, como deve ser.'
            : b.idx <= 0.6
              ? 'A sonda de depois oscila um pouco. Acompanhe.'
              : 'A sonda de depois oscila quase igual à de antes. Pode ser o catalisador perdendo eficiência; vazamento no escape dá o mesmo sinal.',
        ),
      );
    return L;
  });
  if (!o.length) throw new Parou('As sondas não responderam.');
  const X = guarda('so', o);
  if (!ehDemo()) guardar('ultSonda', { d: Date.now(), txt: o.map(x => x.t + '. ' + x.d).join(' ') });
  return X;
}

/* ---------- teste no carro: grava tudo e gera um arquivo ---------- */
async function noCarro(R, op) {
  const am = [],
    t0 = performance.now(),
    n0 = totalLeituras(),
    modo = con.fonte;
  quer('teste');
  const grava = f => {
    const o = { t: Math.round(performance.now() - t0), f };
    for (const k of ORDEM) {
      const x = le(k);
      if (x != null) o[k] = Math.round(x * 100) / 100;
    }
    if (brutaV != null && le('v') != null) o.vb = brutaV;
    if (gpsVivo(2500) && gps.v != null) {
      o.g = Math.round(gps.v * 10) / 10;
      if (gps.prec != null) o.ga = Math.round(gps.prec);
    }
    const c = caboAtual();
    if (c && c.ult) o.h = hexa(c.ult);
    am.push(o);
  };
  const passo = async (f, t, d, seg, { conta, fim, alvo, max = 900, voz, demo } = {}) => {
    R.passo(t, d, { voz, demo, prog: 0 });
    let ac = 0,
      ini = performance.now(),
      ant = ini;
    while (!R.pula) {
      await R.dorme(350, true);
      const n = performance.now();
      if (con.estado === 'on' || con.estado === 'semcarro') {
        if (!conta || conta()) ac += n - ant;
        grava(f);
      }
      ant = n;
      const r = le('r');
      R.mostra({
        leitura: f === 'roda' ? fx(le('v')) + ' km/h' : fx(r) + ' rpm',
        nv: alvo && r != null ? (Math.abs(r - alvo) <= 250 ? 'ok' : 'av') : '',
        nota:
          con.estado === 'voltando'
            ? 'Reconectando ao Vgate…'
            : alvo && r != null
              ? r < alvo - 250
                ? 'Suba mais.'
                : r > alvo + 250
                  ? 'Baixe um pouco.'
                  : 'Segure aí.'
              : am.length + ' leituras gravadas',
        prog: seg ? limita(ac / seg / 1000, 0, 1) : 0,
      });
      if (fim ? fim() : ac >= seg * 1000) break;
      if ((n - ini) / 1000 > max) break;
    }
  };
  const r = () => le('r') || 0;
  try {
    if (r() < 300) {
      await passo('off', 'Motor desligado', 'Deixe só a ignição ligada.', 10);
      await passo('liga', 'Ligue o motor', 'O teste segue sozinho quando ele pegar.', 0, {
        fim: () => r() > 450,
        max: 180,
        demo: { motor: true },
      });
    }
    await passo('lenta', 'Marcha lenta', 'Não encoste no acelerador.', 30, { demo: { r: 760 } });
    if (op.acelera) {
      await passo('r2', '2.000 rpm', 'Suba devagar e segure.', 15, {
        alvo: 2000,
        conta: () => Math.abs(r() - 2000) <= 250,
        max: 60,
        demo: { r: 2000 },
        voz: 'Suba para duas mil rotações e segure',
      });
      await passo('r3', '3.000 rpm', 'Suba devagar e segure.', 15, {
        alvo: 3000,
        conta: () => Math.abs(r() - 3000) <= 250,
        max: 60,
        demo: { r: 3000 },
        voz: 'Agora suba para três mil e segure',
      });
      await passo('solta', 'Solte o acelerador', 'Deixe voltar para a lenta.', 12, { demo: { r: 760 } });
    }
    if (op.roda)
      await passo('roda', 'Dirija normalmente', 'Sem olhar para a tela. A voz avisa quando terminar.', 120, {
        conta: () => (le('v') || 0) > 10,
        max: 900,
        demo: null,
        voz: 'Agora pode dirigir normalmente. Não olhe para a tela, eu aviso quando terminar',
      });
  } finally {
    larga('teste');
    motorista(null);
  }
  if (am.length < 5) throw new Parou('Não chegaram leituras suficientes.');
  const S = resumoCarro(am, modo, totalLeituras() - n0),
    H = ler('testesCarro', []),
    outro = H.find(x => x.modo !== S.modo) || null;
  if (modo !== 'demo') guardar('testesCarro', [S, ...H].slice(0, 8));
  const arquivo = {
    nome: 'azure-teste-carro-' + modo + '.txt',
    txt: JSON.stringify({
      app: 'Azure',
      versao: __VERSAO__,
      tipo: 'teste-carro',
      data: new Date().toISOString(),
      modo,
      opcoes: op,
      itens: elmAtual() ? [...elmAtual().sup] : null,
      resumo: S,
      anterior: outro,
      amostras: am,
    }),
  };
  return guarda('tc', itensCarro(S, outro), { arquivo });
}
function resumoCarro(A, modo, leituras) {
  const i0 = {};
  A.forEach(o => {
    i0[o.f] ??= o.t;
  }); /* os 6 s iniciais da lenta ainda são a partida */
  const sel = (f, k, c) =>
      A.filter(o => o.f === f && (f !== 'lenta' || o.t - i0.lenta > 6000) && o[k] != null && (!c || c(o))).map(
        o => o[k],
      ),
    fx2 = { lenta: null, r2: o => Math.abs(o.r - 2000) <= 250, r3: o => Math.abs(o.r - 3000) <= 250 },
    M = {};
  for (const f in fx2) {
    M[f] = {};
    for (const k of ['r', 'avanco', 'carga', 'maf', 'inj', 'stft1', 'stft2', 'ltft1', 'ltft2', 'acel', 'isa', 'lli', 'turbo']) {
      const m = media(sel(f, k, fx2[f]));
      if (m != null) M[f][k] = Math.round(m * 100) / 100;
    }
  }
  const rl = sel('lenta', 'r'),
    ult = k => {
      const l = A.filter(o => o[k] != null);
      return l.length ? l[l.length - 1][k] : null;
    },
    pr = A.filter(o => o.vb > 30 && o.g > 30 && (o.ga == null || o.ga <= 15))
      .map(o => o.vb / o.g)
      .sort((a, b) => a - b),
    seg = (A[A.length - 1].t - A[0].t) / 1000;
  return {
    d: Date.now(),
    modo,
    M,
    osc: rl.length > 3 ? desvio(rl) : null,
    batOff: media(sel('off', 'bat')),
    bat: media(sel('lenta', 'bat')),
    agua: ult('agua'),
    oleo: ult('oleo'),
    gps: pr.length >= 15 ? (pr[pr.length >> 1] - 1) * 100 : null,
    hz: modo !== 'demo' && seg > 5 ? leituras / seg : null,
  };
}
function itensCarro(S, outro) {
  const o = [],
    l = S.M.lenta,
    q = (S.agua || 0) >= 75,
    add = (t, v, ok, d) => o.push(item(ok == null ? '' : ok ? 'ok' : 'av', `${t}: ${v}`, d));
  if (S.batOff != null) add('Bateria parada', fx(S.batOff, 1) + ' V', S.batOff >= 12.3, 'Bom: 12,4 V ou mais.');
  if (S.bat != null)
    add('Alternador na lenta', fx(S.bat, 1) + ' V', F30 ? S.bat >= 12.2 && S.bat <= 15.6 : S.bat >= 13.4 && S.bat <= 14.8, F30 ? 'Normal: 12,2 a 15,6 V. O alternador é controlado.' : 'Normal: 13,4 a 14,8 V.');
  if (l.r != null)
    add(
      'Marcha lenta',
      fx(l.r) + ' rpm',
      q ? l.r >= (F30 ? 600 : 650) && l.r <= (F30 ? 850 : 800) : null,
      `Normal com motor quente: ${F30 ? '600 a 850' : '650 a 800'} rpm.`,
    );
  if (S.osc != null) add('Oscilação da lenta', fx(S.osc) + ' rpm', S.osc <= 25, 'Normal: até 25 rpm.');
  if (l.maf != null)
    add(
      'Fluxo de ar na lenta',
      fx(l.maf, 1) + ' g/s',
      q && !F30 ? l.maf >= 3.2 && l.maf <= 5 : null,
      F30 ? 'Sem faixa de referência para o N20. Serve para comparar com você mesmo.' : 'Normal com motor quente: 3,2 a 5 g/s.',
    );
  for (const b of [1, 2]) {
    const s = l['stft' + b],
      g = l['ltft' + b];
    if (s != null || g != null) {
      const t = (s || 0) + (g || 0);
      add(F30 ? 'Mistura na lenta' : `Mistura na lenta, banco ${b}`, sinal(t, 1) + '%', q ? Math.abs(t) <= 10 : null, 'Normal: de −10 a +10%.');
    }
  }
  if (S.agua != null)
    add('Água no fim', fx(S.agua) + ' °C', S.agua <= (F30 ? 114 : 110) ? null : false, F30 ? '80 a 112 °C depois de aquecer.' : '85 a 110 °C depois de aquecer.');
  if (S.oleo != null) add('Óleo no fim', fx(S.oleo) + ' °C', null, F30 ? '90 a 120 °C depois de aquecer.' : 'Lido pelo cabo.');
  if (S.gps != null)
    add('Velocímetro contra GPS', sinal(S.gps, 1) + '%', Math.abs(S.gps) <= 5, 'Diferença de até 5% é normal.');
  if (S.hz != null)
    add('Velocidade de leitura', fx(S.hz, 1) + ' por segundo', null, S.modo === 'cabo' ? 'Pelo cabo.' : 'Pelo Vgate.');
  const cb = S.modo === 'cabo' ? S : outro && outro.modo === 'cabo' ? outro : null,
    vg = S.modo === 'vgate' ? S : outro && outro.modo === 'vgate' ? outro : null;
  for (const [f, n] of [
    ['lenta', 'na lenta'],
    ['r2', 'a 2.000 rpm'],
    ['r3', 'a 3.000 rpm'],
  ]) {
    const a = vg && vg.M[f] && vg.M[f].avanco,
      c = cb && cb.M[f] && cb.M[f].avanco;
    if (a != null || c != null)
      add(
        'Avanço ' + n,
        [a != null ? fx(a, 1) + '° pelo Vgate' : '', c != null ? fx(c, 1) + '° pelo cabo' : '']
          .filter(Boolean)
          .join(' e '),
        a != null && c != null ? Math.abs(a - c) < 3 : null,
        a != null && c != null
          ? 'As duas leituras devem ser parecidas.'
          : 'Faça o teste também com o outro adaptador para comparar.',
      );
  }
  return o;
}

/* ---------- VANOS: quanto ar entra em cada volta, abaixo e acima de 3.000 rpm ---------- */
/** am: [[segundos, 'r' ou 'maf', valor]], na ordem em que chegaram. As duas leituras não vêm juntas: a rotação de cada
    medida de ar sai da reta entre as vizinhas. Tudo em % do que entra entre 3.250 e 4.250 rpm, então altitude, calor e
    sensor de ar descalibrado não mudam o resultado. Devolve { c: [[rpm, %]], q, salto } ou null. */
export function enchimento(am) {
  const R = am.filter(x => x[1] === 'r'),
    B = {};
  for (const [t, k, m] of am) {
    if (k !== 'maf') continue;
    const i = R.findIndex(x => x[0] >= t);
    if (i < 1) continue;
    const a = R[i - 1],
      b = R[i],
      r = a[2] + ((b[2] - a[2]) * (t - a[0])) / (b[0] - a[0] || 1),
      q = Math.round(r / 250) * 250;
    (B[q] = B[q] || []).push((m * 60) / r);
  }
  const c = Object.keys(B)
      .map(Number)
      .sort((a, b) => a - b)
      .map(r => [r, media(B[r])]),
    f = (a, b) => media(c.filter(x => x[0] >= a && x[0] <= b).map(x => x[1])),
    alto = f(3250, 4250),
    baixo = f(2000, 2750),
    antes = f(2500, 2750),
    depois = f(3000, 3500);
  if (alto == null || baixo == null || c.length < 6) return null;
  return {
    c: c.map(([r, x]) => [r, +((x / alto) * 100).toFixed(1)]),
    q: (baixo / alto) * 100,
    salto: antes == null || depois == null ? 0 : ((depois - antes) / alto) * 100,
  };
}
async function vanos(R) {
  /* acabou de conectar: a temperatura leva uns segundos para chegar */
  R.passo('Um instante', 'Vendo se o motor está quente.', { prog: 0.02 });
  for (let i = 0; i < 40 && le('agua') == null; i++) await R.dorme(250);
  if ((le('agua') || 0) < 75 && !ehDemo())
    throw new Parou('O motor ainda está frio. Rode até a água passar de 75 °C e comece de novo.');
  const am = [];
  let grava = false,
    D = null;
  const solta = ouve('dado', k => {
    if (grava && (k === 'r' || k === 'maf')) am.push([performance.now() / 1000, k, le(k)]);
  });
  try {
    for (let n = 0; n < 3 && !D; n++) {
      rodizio.so = ['r', 'v', 'r', 'acel'];
      R.passo(
        n ? 'Vamos de novo' : 'Rode abaixo de 1.800 rpm',
        ehAutomatico() ? 'Em 2ª, no modo manual do câmbio, numa reta livre.' : 'Em 2ª ou 3ª marcha, numa reta livre.',
        {
          demo: { puxa: 0 },
          prog: 0.1,
        },
      );
      let ok = 0;
      while (ok < 5) {
        await R.dorme(250);
        const r = le('r') || 0,
          v = le('v') || 0;
        ok = r > 1000 && r < 1950 && v > 12 ? ok + 1 : 0;
        R.mostra({
          leitura: fx(r) + ' rpm',
          nv: ok ? 'ok' : 'av',
          nota: ok
            ? 'Isso, segure aí.'
            : v <= 12
              ? 'Ande um pouco mais.'
              : r >= 1950
                ? 'Rotação alta. Alivie o pé ou passe uma marcha acima.'
                : 'Acelere um pouco.',
        });
      }
      rodizio.so = ['r', 'maf', 'r', 'maf', 'acel'];
      R.passo('Pise fundo agora', 'Segure até 4.500 rpm e solte.', { demo: { puxa: 1 }, prog: 0.4 });
      bip(1175, 0.15);
      am.length = 0;
      grava = true;
      const t0 = performance.now();
      let pisou = false,
        topo = 0;
      while (performance.now() - t0 < 22000) {
        await R.dorme(100);
        const r = le('r') || 0,
          ac = le('acel');
        if (!pisou && (ac == null || ac >= 68)) {
          pisou = true;
          /* o que veio antes do pé no fundo é meia carga: não vale */
          am.splice(0, Math.max(0, am.length - 1));
        }
        topo = Math.max(topo, r);
        R.mostra({
          leitura: fx(r) + ' rpm',
          nv: pisou ? 'ok' : 'av',
          nota: pisou ? 'Segure o pé no fundo.' : 'Pise até o fim.',
          prog: 0.4 + 0.55 * limita((r - 1500) / 3100, 0, 1),
        });
        if (r >= 4600 || (pisou && ac != null && ac < 50)) break;
        if (!pisou && performance.now() - t0 > 9000) break;
      }
      grava = false;
      D = topo >= 4000 ? enchimento(am) : null;
      if (!D && n < 2) {
        fala('Foi curta demais', true);
        R.mostra({ nota: 'Foi curta demais. Segure até 4.500 rpm.', nv: 'av' });
        await R.dorme(2500);
      }
    }
  } finally {
    grava = false;
    rodizio.so = null;
    solta();
  }
  if (!D) throw new Parou('Não deu para medir. Precisa de uma acelerada só, com o pé no fundo, de 1.800 a 4.500 rpm.');
  const o = [],
    q = Math.round(D.q),
    antes = ler('guiados', []).find(x => x.tipo === 'va' && x.q != null);
  o.push(
    item(
      q >= 86 ? 'ok' : q >= 78 ? 'av' : 'al',
      `Abaixo de 3.000 rpm entra ${q}% do ar que entra acima`,
      q >= 86
        ? 'O motor enche bem desde baixo. Sem sinal de vedação gasta no VANOS.'
        : q >= 78
          ? 'Um pouco fraco embaixo. Repita outro dia, no mesmo lugar: se cair com o tempo, pode ser a vedação do VANOS começando a gastar.'
          : 'Fraco embaixo e forte em cima costuma ser vedação gasta no VANOS. Confirme na oficina: ar falso também tira força em baixa.',
    ),
  );
  if (D.salto >= 10)
    o.push(
      item(
        'av',
        `Salto de ${fx(D.salto)}% perto de 3.000 rpm`,
        'O motor acorda de repente nesse giro. É outro sinal comum do VANOS com a vedação gasta.',
      ),
    );
  if (antes)
    o.push(
      item(
        q >= Math.round(antes.q) - 4 ? 'ok' : 'av',
        `Da última vez eram ${fx(antes.q)}%`,
        q >= Math.round(antes.q) - 4 ? 'Sem mudança importante.' : 'Caiu desde a última medição.',
      ),
    );
  return guarda('va', o, { q: D.q, c: D.c });
}

export const TESTES = {
  tc: {
    n: 'Teste no carro',
    d: 'Confere todas as leituras e gera um arquivo para enviar no chat.',
    antes: [
      'Freio de mão puxado e câmbio em ponto morto.',
      'Lugar aberto, nunca em garagem fechada.',
      'Celular no suporte. A voz guia cada passo.',
    ],
    op: [
      ['acelera', 'Acelerar parado', 'Desligue se for tarde da noite.', 1],
      ['roda', 'Rodar 2 minutos', 'Compara o velocímetro com o GPS.', 1],
    ],
    roda: noCarro,
  },
  ck: {
    n: 'Check-up do motor',
    d: 'Marcha lenta e 2.500 rpm: acha ar falso, mistura e lenta irregular.',
    antes: ['Motor ligado e quente.', 'Carro parado, câmbio em ponto morto ou P, freio de mão puxado.'],
    roda: checkup,
  },
  pt: {
    n: 'Bateria e alternador',
    d: 'Mede a bateria parada, na partida e com tudo ligado.',
    antes: ['Motor desligado e ignição ligada.', 'Tenha à mão faróis, ar e desembaçador.'],
    roda: bateria,
  },
  so: {
    n: 'Sondas lambda',
    d: 'Vê se as sondas e o catalisador estão trabalhando.',
    antes: ['Motor quente e carro parado.'],
    roda: sondas,
    vgate: 1,
  },
  va: {
    n: 'VANOS',
    d: 'Uma acelerada mostra se falta força abaixo de 3.000 rpm.',
    antes: [
      'Motor quente e uma reta livre, sem trânsito. Em 2ª marcha não passa de 70 km/h.',
      'Respeite o limite da via. A voz guia: não olhe para a tela.',
    ],
    antesAuto: [
      'Câmbio automático: use o modo manual, em 2ª. Sem modo manual, ponha a alavanca em 2.',
      'Pise fundo, mas pare antes do clique no fim do pedal: ele manda o câmbio reduzir e estraga o teste.',
    ],
    roda: vanos,
  },
};
/* ---------- turbo: quanto enche e em quanto tempo ---------- */
/** am: [[segundos, rpm, bar, admissão]] desde que o pé chegou ao fundo. { pico, rp, t80, c, q4, sobe } ou null. */
export function puxadaTurbo(am) {
  if (am.length < 8) return null;
  const pico = Math.max(...am.map(x => x[2]));
  if (pico < 0.15) return null;
  const i = am.findIndex(x => x[2] === pico),
    i80 = am.findIndex(x => x[2] >= pico * 0.8),
    B = {};
  for (const [, r, b] of am) {
    const q = Math.round(r / 250) * 250;
    (B[q] = B[q] || []).push(b);
  }
  const alto = am.filter(x => x[1] >= 4200 && x[1] <= 5200).map(x => x[2]),
    ad = am.map(x => x[3]).filter(x => x != null);
  return {
    pico,
    rp: Math.round(am[i][1] / 50) * 50,
    t80: am[i80][0] - am[0][0],
    r80: Math.round(am[i80][1] / 50) * 50,
    q4: alto.length ? media(alto) : null,
    sobe: ad.length ? Math.max(...ad) - ad[0] : null,
    c: Object.keys(B)
      .map(Number)
      .sort((a, b) => a - b)
      .map(r => [r, +media(B[r]).toFixed(2)]),
  };
}
async function turbo(R) {
  R.passo('Um instante', 'Vendo se o motor está quente.', { prog: 0.02 });
  for (let i = 0; i < 40 && (le('agua') == null || le('turbo') == null); i++) await R.dorme(250);
  if (le('turbo') == null) throw new Parou('A central não informa a pressão do coletor, então este teste não dá para fazer.');
  if (!ehDemo() && ((le('agua') || 0) < 75 || (le('oleo') ?? 80) < 75))
    throw new Parou('O motor ainda está frio. Rode até o óleo e a água passarem de 75 °C e comece de novo.');
  let D = null;
  try {
    for (let n = 0; n < 3 && !D; n++) {
      rodizio.so = ['r', 'v', 'map', 'acel', 'adm', 'baro'];
      R.passo(n ? 'Vamos de novo' : 'Rode perto de 1.800 rpm', 'Em 3ª, no modo manual do câmbio, numa reta livre.', {
        demo: { puxa: 0 },
        prog: 0.1,
      });
      let ok = 0;
      while (ok < 5) {
        await R.dorme(250);
        const r = le('r') || 0,
          v = le('v') || 0;
        ok = r > 1300 && r < 2200 && v > 15 ? ok + 1 : 0;
        R.mostra({
          leitura: fx(r) + ' rpm',
          nv: ok ? 'ok' : 'av',
          nota: ok ? 'Isso, segure aí.' : v <= 15 ? 'Ande um pouco mais.' : r >= 2200 ? 'Alivie o pé.' : 'Acelere um pouco.',
        });
      }
      R.passo('Pise fundo agora', 'Segure até 5.000 rpm e solte.', { demo: { puxa: 1 }, prog: 0.4 });
      bip(1175, 0.15);
      const am = [],
        t0 = performance.now();
      let pisou = false,
        pmax = 0;
      while (performance.now() - t0 < 20000) {
        await R.dorme(60);
        const r = le('r') || 0,
          ac = le('acel'),
          b = le('turbo');
        pmax = Math.max(pmax, ac ?? 0);
        if (!pisou && (ac == null || ac >= 60)) pisou = true;
        if (pisou && b != null) am.push([performance.now() / 1000, r, b, le('adm')]);
        R.mostra({
          leitura: fx(b, 2) + ' bar',
          nv: pisou ? 'ok' : 'av',
          nota: pisou ? 'Segure o pé no fundo.' : 'Pise até o fim.',
          prog: 0.4 + 0.55 * limita((r - 1500) / 3500, 0, 1),
        });
        if (r >= 5000 || (pisou && ac != null && ac < pmax - 25)) break;
        if (!pisou && performance.now() - t0 > 9000) break;
      }
      D = am.length && Math.max(...am.map(x => x[1])) >= 3500 ? puxadaTurbo(am) : null;
      if (!D && n < 2) {
        fala('Foi curta demais', true);
        R.mostra({ nota: 'Foi curta demais. Segure até 5.000 rpm.', nv: 'av' });
        await R.dorme(2500);
      }
    }
  } finally {
    rodizio.so = null;
  }
  if (!D) throw new Parou('Não deu para medir. Precisa de uma acelerada só, com o pé no fundo, de 1.800 a 5.000 rpm.');
  const antes = ler('guiados', []).find(x => x.tipo === 'tu' && x.pico != null),
    o = [
      item('', `Pico de ${fx(D.pico, 2)} bar a ${fx(D.rp)} rpm`, 'Acima da pressão de fora.'),
      item('', `Encheu em ${fx(D.t80, 1)} s`, `Tempo do pé no fundo até 80% do pico, a ${fx(D.r80)} rpm.`),
    ];
  if (D.q4 != null) o.push(item('', `De 4.200 a 5.200 rpm segurou ${fx(D.q4, 2)} bar`, 'Cair um pouco no alto é normal num turbo pequeno.'));
  if (D.sobe != null) o.push(item('', `O ar de admissão subiu ${fx(D.sobe)} °C`, 'Quanto menos, melhor está trabalhando o intercooler.'));
  if (antes) {
    const dif = D.pico - antes.pico,
      ok = Math.abs(dif) < 0.12;
    o.push(
      item(
        ok ? 'ok' : 'av',
        `Da última vez o pico foi ${fx(antes.pico, 2)} bar`,
        ok
          ? 'Sem mudança importante.'
          : dif < 0
            ? 'Caiu. Repita no mesmo lugar e com o mesmo calor. Se confirmar, procure vazamento nas mangueiras do turbo, na wastegate ou na válvula de alívio.'
            : 'Subiu. Pode ser só um dia mais frio. Se confirmar, veja a wastegate.',
      ),
    );
  } else
    o.push(
      item('', 'Esta é a sua referência', 'A BMW não publica o valor certo por rotação, então o app compara o carro com ele mesmo. Repita de vez em quando no mesmo lugar.'),
    );
  return guarda('tu', o, { pico: D.pico, t80: D.t80, c: D.c });
}
if (F30) {
  /* sondas de banda larga e outro VANOS: estes dois testes são da E46 */
  delete TESTES.so;
  delete TESTES.va;
  TESTES.ck.d = 'Marcha lenta e 2.500 rpm: acha entrada de ar, mistura e lenta irregular.';
  TESTES.ck.antes = ['Motor ligado e quente, com o Start/Stop desligado no botão.', 'Carro parado em P, freio de mão puxado.'];
  TESTES.tu = {
    n: 'Turbo',
    d: 'Uma acelerada mostra quanto o turbo enche e em quanto tempo.',
    antes: [
      'Motor e óleo quentes, e uma reta livre, sem trânsito. Em 3ª, 5.000 rpm dão uns 90 km/h.',
      'Respeite o limite da via. A voz guia: não olhe para a tela.',
    ],
    antesAuto: ['Use o modo manual, em 3ª, e pare antes do clique no fim do pedal: ele manda o câmbio reduzir.'],
    roda: turbo,
  };
}
export const ultimoTeste = t => ler('guiados', []).find(x => x.tipo === t) || null;

/* ---------- termostato: roda em segundo plano enquanto o motor esquenta ---------- */
export const termo = { on: false, pts: [], t0: 0 };
export function comecaTermo() {
  const a = le('agua');
  if (a == null) return 'Ainda não chegou a temperatura da água.';
  if (a > 55 && !ehDemo()) return `A água já está a ${fx(a)} °C. Comece com o motor frio.`;
  Object.assign(termo, { on: true, t0: Date.now(), pts: [[0, a]] });
  fala('Teste do termostato começou. Pode dirigir normalmente');
  return '';
}
export function paraTermo() {
  termo.on = false;
}
let nT = 0;
ouve('segundo', () => {
  if (!termo.on || ++nT % (ehDemo() ? 1 : 10)) return;
  const a = le('agua');
  if (a == null) return;
  const m = (Date.now() - termo.t0) / 60000;
  termo.pts.push([m, a]);
  const u = termo.pts.filter(p => p[0] > m - 2),
    est = u.length > 8 && Math.max(...u.map(p => p[1])) - Math.min(...u.map(p => p[1])) < 1.5 && a >= 85;
  if (!est && m < 30) return;
  termo.on = false;
  const p80 = termo.pts.find(p => p[1] >= 80),
    mx = Math.max(...termo.pts.map(p => p[1]));
  let nv, tx;
  if (!p80) {
    nv = 'al';
    tx = `Em ${fx(m)} minutos a água não chegou a 80 °C (máxima ${fx(mx)} °C). O termostato pode estar travado aberto.`;
  } else if (p80[0] > 13) {
    nv = 'av';
    tx = `Levou ${fx(p80[0], 1)} min para chegar a 80 °C. Está lento: o termostato pode estar abrindo cedo.`;
  } else {
    nv = mx >= 88 ? 'ok' : 'av';
    tx =
      `Chegou a 80 °C em ${fx(p80[0], 1)} min e ficou perto de ${fx(mx)} °C. ` +
      (mx >= 88 ? 'Aquecimento normal.' : 'Ficou um pouco baixo; vale observar.');
  }
  if (!ehDemo()) guardar('ultTermo', { d: Date.now(), st: nv, tx, pts: termo.pts });
  bip(988, 0.25);
  fala('Teste do termostato concluído');
  emite('termo');
});
