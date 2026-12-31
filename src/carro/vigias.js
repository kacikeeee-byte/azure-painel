/* Vigias: olham as leituras o tempo todo e avisam quando algo sai do normal, com o que fazer.
   Uma função só por assunto. Na versão antiga duas tinham o mesmo nome e estes avisos nunca disparavam. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, F30, DE_FABRICA, MODELO } from '../nucleo/armazem.js';
import { le, nivel, ligado, ehDemo, con, situacao } from '../nucleo/estado.js';
import { CANAIS } from './canais.js';
import { fala, bip } from '../nucleo/voz.js';
import { espera, fx, media, mediana } from '../nucleo/util.js';
import { elmAtual, caboAtual, exclusivo, reg, rodizio } from './conexao.js';
import { atual as viagemAtual, bordo, vencidas } from './viagem.js';
import { giroTroca, modoTroca } from './motor.js';
import { leCodigos, contaCodigos, codigosNovos, descreve, dica } from './falhas.js';

/* ---------- lista de avisos ---------- */
export const avisos = [];
const ditos = new Map();
/** nivel: 'al' perigo, 'av' atenção. `denovo`: minutos até poder repetir.
    `curto`: o que fazer, em poucas palavras, para ler de relance na faixa. `i`: símbolo. `quieto`: sem som nem voz. */
export function avisa(
  id,
  nv,
  titulo,
  texto,
  { voz = titulo, denovo = 30, curto = '', i = 'alerta', quieto = false } = {},
) {
  const t = Date.now();
  if (ditos.has(id) && t - ditos.get(id) < denovo * 60000) return;
  ditos.set(id, t);
  const a = { id, nv, titulo, texto, curto, i, d: t };
  avisos.unshift(a);
  if (avisos.length > 40) avisos.pop();
  const v = viagemAtual;
  if (v) v.avisos++;
  if (!quieto) {
    bip(660, 0.18, 0.28, 'sawtooth');
    setTimeout(() => bip(500, 0.24, 0.28, 'sawtooth'), 220);
    fala('Atenção. ' + voz);
  }
  emite('aviso', a);
}
export function limpaAvisos() {
  avisos.length = 0;
  ditos.clear();
  emite('aviso', null);
}
/** Voltou ao normal: pode avisar de novo, e a faixa da tela some. */
const some = id => {
  if (ditos.delete(id)) emite('passou', id);
};

/* ---------- a cada segundo ---------- */
const S = {};
const zera = () => {
  for (const k in S) delete S[k];
  Object.assign(S, { ligou: 0, mov: 0, m1: 0, m2: 0, alt: 0, reg: 0, h: [], ap: {}, lenta: [], ult: 0 });
};
zera();
ouve('conexao', () => {
  if (con.estado !== 'off') return;
  zera();
  /* reconectou e ainda está quente: avisa na hora, sem esperar os 3 minutos */
  ditos.delete('agua');
});
/* a demonstração tem a lista dela; ao sair, a do carro volta como estava */
let doCarro = null;
ouve('origem', g => {
  const volta = g === 'demo' ? null : doCarro;
  if (g === 'demo') doCarro = { a: [...avisos], d: [...ditos] };
  else if (!volta) return;
  else doCarro = null;
  limpaAvisos();
  if (!volta) return;
  avisos.push(...volta.a);
  volta.d.forEach(([id, t]) => ditos.set(id, t));
  emite('aviso', null);
});
ouve('segundo', () => {
  if (!ligado() || con.fonte === 'replay' || le('r') == null) return;
  const r = le('r'),
    v = le('v') || 0,
    ag = le('agua'),
    b = le('bat'),
    cg = le('carga'),
    t = Date.now();
  if (r < 400) {
    S.ligou = 0;
    return;
  }
  if (!S.ligou) S.ligou = t;
  if (v > 20) S.mov++;
  const min = (t - S.ligou) / 60000;
  temperatura(ag, v, t);
  if (DE_FABRICA && ag != null && min > 12 && S.mov > 300 && ag < 78)
    avisa(
      'termo',
      'av',
      'Motor demorando a esquentar',
      `Depois de ${Math.round(min)} minutos, a água está em ${Math.round(ag)} °C. O normal é passar de ${F30 ? 90 : 88} °C. O termostato pode estar travado aberto.`,
      { denovo: 240, curto: 'O termostato pode estar travado aberto.', i: 'termometro' },
    );
  mistura(r, cg);
  if (b != null && min > 0.7) {
    S.alt = r > 1500 && b < MODELO.tensao.lo ? S.alt + 1 : 0;
    S.reg = b > MODELO.tensao.alta ? S.reg + 1 : 0;
    if (S.alt > (F30 ? 60 : 20))
      avisa(
        'alt',
        'al',
        'Alternador carregando pouco',
        `A bateria está em ${fx(b, 1)} V com o motor acima de 1.500 rpm. O normal é de ${MODELO.tensao.texto}. Veja correia, alternador e regulador. O carro pode apagar quando a bateria acabar.`,
        { curto: 'O carro pode apagar quando a bateria acabar.', i: 'bateria' },
      );
    else if (nivel('bat', b) === 'al' && b < MODELO.tensao.lo)
      avisa(
        'bat',
        'al',
        'Bateria baixa com o motor ligado',
        `${fx(b, 1)} V. Desligue o que não precisa (ar, som, desembaçador) e evite apagar o motor longe de casa.`,
        { voz: 'Bateria baixa', curto: 'Desligue ar, som e desembaçador.', i: 'bateria' },
      );
    if (S.reg > 10)
      avisa(
        'reg',
        'al',
        'Tensão alta demais',
        `${fx(b, 1)} V é acima do normal. O regulador do alternador pode estar com defeito e isso queima módulos.`,
        { curto: 'O regulador pode estar com defeito. Isso queima módulos.', i: 'bateria' },
      );
    if (!nivel('bat', b)) for (const x of ['alt', 'bat', 'reg']) emite('passou', x);
  }
  const ol = le('oleo');
  if (ol != null && ol >= MODELO.oleo.al)
    avisa('oleo', 'al', 'Óleo muito quente', `Óleo a ${Math.round(ol)} °C. Alivie o motor até baixar de ${MODELO.oleo.volta} °C.`, {
      curto: `Alivie o pé até baixar de ${MODELO.oleo.volta} °C.`,
      i: 'oleo',
    });
  else if (ol != null && ol < MODELO.oleo.av) some('oleo');
  if (F30) turboEAr();
  meus();
});
/* só na F30: o que um motor turbo pede a mais */
function turboEAr() {
  const ad = le('adm'),
    ol = le('oleo'),
    tb = le('turbo');
  S.quente = ad != null && ad >= 80 && (le('v') || 0) > 30 ? (S.quente || 0) + 1 : 0;
  if (S.quente > 20)
    avisa(
      'arQuente',
      'av',
      'Ar de admissão muito quente',
      `${Math.round(ad)} °C entrando no motor, com o carro andando. O motor perde força e a central tira avanço para se proteger. Alivie o pé por alguns minutos.`,
      { denovo: 20, curto: 'O motor perde força. Alivie o pé.', i: 'ar' },
    );
  /* óleo grosso e turbo cheio não combinam. Só avisa se a pessoa insiste */
  S.frio = ol != null && ol < 60 && tb != null && tb > 0.5 ? (S.frio || 0) + 1 : 0;
  if (S.frio >= 3)
    avisa(
      'oleoFrio',
      'av',
      'Pé no fundo com o óleo frio',
      `Óleo a ${Math.round(ol)} °C e turbo a ${fx(tb, 1)} bar. Espere passar de 80 °C para exigir do motor: a água esquenta antes do óleo.`,
      { denovo: 15, curto: 'Espere o óleo passar de 80 °C.', i: 'oleo' },
    );
}
function temperatura(ag, v, t) {
  if (ag == null) return;
  if (ag >= aj.agua)
    avisa(
      'agua',
      'al',
      `Água a ${Math.round(ag)} °C`,
      'Pare em local seguro, deixe o motor em marcha lenta com o ar quente no máximo e veja se baixa. Não abra o reservatório quente.',
      {
        voz: `água a ${Math.round(ag)} graus`,
        denovo: 3,
        curto: 'Pare em local seguro e deixe em marcha lenta.',
        i: 'termometro',
      },
    );
  else if (ag < aj.agua - 4) some('agua');
  if (t - S.ult < 2000) return;
  S.ult = t;
  S.h.push([t, ag]);
  S.h = S.h.filter(x => t - x[0] < 180000);
  if (S.h.length < 20) return;
  const a = S.h.find(x => t - x[0] >= 55000 && t - x[0] <= 65000);
  if (!a) return;
  const sobe = (ag - a[1]) / ((t - a[0]) / 60000),
    u = S.h.filter(x => t - x[0] < 120000).map(x => x[1]),
    osc = Math.max(...u) - Math.min(...u);
  if (ag >= MODELO.agua.sobe && sobe >= 1.5)
    avisa(
      'sobe',
      'av',
      'Água subindo rápido',
      `${Math.round(ag)} °C, subindo ${fx(sobe, 1)} °C por minuto. Se continuar, pare antes de ferver.`,
      { denovo: 5, curto: 'Se continuar, pare antes de ferver.', i: 'termometro' },
    );
  else if (ag >= MODELO.agua.andando && v > 50)
    avisa(
      'andando',
      'av',
      'Água quente mesmo andando',
      `${Math.round(ag)} °C com vento no radiador. Confira nível, radiador, reservatório e bomba d’água.`,
      { denovo: 20, curto: 'Confira o nível da água quando esfriar.', i: 'termometro' },
    );
  else if (ag >= 85 && osc >= MODELO.agua.oscila)
    avisa(
      'oscila',
      'av',
      'Temperatura oscilando',
      `A água variou ${Math.round(osc)} °C em 2 minutos com o motor quente. Pode ser termostato ou ar no sistema.`,
      { denovo: 60, curto: 'Pode ser termostato ou ar no sistema.', i: 'termometro' },
    );
}
function mistura(r, cg) {
  const cruz = r > 1200 && cg != null && cg > 20 && cg < 70,
    soma = n => {
      const s = le('stft' + n),
        l = le('ltft' + n);
      return s == null && l == null ? null : (s || 0) + (l || 0);
    };
  for (const n of [1, 2]) {
    const t = soma(n);
    if (t == null) continue;
    const k = 'm' + n;
    if (cruz) S[k] = Math.abs(t) > 15 ? S[k] + 1 : Math.max(0, S[k] - 2);
    if (S[k] <= 30) continue;
    const o = soma(3 - n) || 0,
      dois = Math.abs(o) > 12 && Math.sign(o) === Math.sign(t),
      pobre = t > 0;
    avisa(
      'mist' + n + pobre,
      'av',
      F30 ? `Mistura ${pobre ? 'pobre' : 'rica'}` : `Mistura ${pobre ? 'pobre' : 'rica'} no banco ${n}`,
      `A central está ${pobre ? 'colocando' : 'tirando'} ${fx(Math.abs(t))}% de combustível há mais de 30 segundos${F30 ? '' : ` (banco ${n}, cilindros ${n === 1 ? '1 a 3' : '4 a 6'})`}. ` +
        (F30
          ? pobre
            ? 'Procure ar entrando depois do medidor, pressão de combustível baixa ou combustível diferente do habitual. Depois de trocar gasolina por etanol é normal por alguns quilômetros.'
            : 'Procure bico pingando ou respiro do motor. Depois de trocar etanol por gasolina é normal por alguns quilômetros.'
          : pobre
          ? dois
            ? 'Os dois bancos estão pobres: procure ar falso, sensor MAF sujo ou pressão de combustível baixa.'
            : 'Só este banco: procure vazamento de vácuo ou bico entupido desse lado.'
          : dois
            ? 'Os dois bancos estão ricos: veja pressão de combustível alta ou MAF lendo a mais.'
            : 'Só este banco: veja bico pingando ou sonda lambda desse lado.'),
      { denovo: 240, curto: 'Veja a causa provável em Diagnóstico.', i: 'mistura' },
    );
  }
}
/* avisos criados pelo dono do carro */
function meus() {
  (aj.avisos || []).forEach((a, i) => {
    const x = le(a.k),
      c = CANAIS[a.k];
    if (x == null || !c) return;
    const passou = a.op === '>' ? x > a.lim : x < a.lim;
    S.ap[i] = passou ? (S.ap[i] || 0) + 1 : 0;
    if (!passou) {
      some('meu' + i);
      return;
    }
    const q = a.op === '>' ? 'acima de' : 'abaixo de';
    if (S.ap[i] >= Math.max(1, a.s))
      avisa(
        'meu' + i,
        'av',
        `${c.n} ${q} ${fx(a.lim, c.d)} ${c.u}`,
        `Seu aviso: ${c.n.toLowerCase()} está em ${fx(x, c.d)} ${c.u}.`,
        { curto: 'Aviso que você criou.', i: c.i },
      );
  });
}

/* ---------- luz e bipe de troca ---------- */
let trocou = false;
ouve('dado', k => {
  if (k !== 'r' || !ligado()) return;
  const r = le('r') || 0,
    g = giroTroca();
  if (r >= g && !trocou) {
    trocou = true;
    if (modoTroca === 'eco') bip(1046, 0.08, 0.12, 'sine');
    else {
      bip(1400, 0.07);
      setTimeout(() => bip(1400, 0.07), 110);
    }
  } else if (r < g - 400) trocou = false;
});

/* ---------- marcha lenta: quanto oscila ---------- */
let am = [];
ouve('quarto', () => {
  if (!ligado() || con.fonte === 'replay') {
    am = [];
    return;
  }
  const r = le('r');
  if (situacao() !== 'lenta' || r == null || (le('v') || 0) >= 2) {
    am = [];
    return;
  }
  am.push(r);
  if (am.length < 64) return;
  const a = am;
  am = [];
  const med = mediana(a),
    dp = Math.sqrt(media(a.map(x => (x - med) ** 2))),
    quedas = a.filter(x => x < med - 70).length,
    nota = Math.max(0, Math.min(100, Math.round(100 - dp * 1.6 - quedas * 4)));
  if (!ehDemo()) guardar('lenta', [{ d: Date.now(), med, dp, quedas, nota }, ...ler('lenta', [])].slice(0, 30));
  if (nota < 55)
    avisa(
      'lenta',
      'av',
      'Marcha lenta irregular',
      `A rotação está oscilando ${Math.round(dp)} rpm. Costuma ser vela, bobina, bico sujo ou ar falso. Leia os códigos de falha.`,
      { denovo: 20, curto: 'Leia os códigos de falha quando parar.', i: 'giro' },
    );
});

/* ---------- bateria antes da partida ---------- */
let rep = { a: [], ok: false };
export const notaBat = v =>
  v >= 12.4 ? { st: 'ok', t: 'Boa' } : v >= 12.1 ? { st: 'av', t: 'Meio fraca' } : { st: 'al', t: 'Fraca' };
ouve('conexao', () => {
  if (con.estado === 'off') rep = { a: [], ok: false };
});
ouve('segundo', () => {
  if (rep.ok || ehDemo() || con.fonte === 'replay' || !['on', 'semcarro'].includes(con.estado)) return;
  const r = le('r'),
    b = le('bat');
  if (b == null) return;
  if (r != null && r > 300) {
    rep.ok = true;
    return;
  }
  rep.a.push(b);
  if (rep.a.length < 8) return;
  rep.ok = true;
  const v = mediana(rep.a),
    n = notaBat(v);
  guardar('batRep', [{ d: Date.now(), v }, ...ler('batRep', [])].slice(0, 60));
  if (n.st !== 'ok')
    avisa(
      'batrep',
      n.st,
      `Bateria ${n.t.toLowerCase()} antes da partida`,
      `${fx(v, 2)} V com o motor desligado. Bom é 12,4 V ou mais. Pode faltar força na partida: carregue ou faça o teste de bateria.`,
      { denovo: 600, curto: 'Pode faltar força na partida.', i: 'bateria' },
    );
});

/* ---------- sondas e catalisador, sozinho, em cruzeiro ---------- */
let vc = { t: 0, on: false };
const trocas = a => {
  let n = 0;
  for (let i = 1; i < a.length; i++) if ((a[i - 1][1] - 0.45) * (a[i][1] - 0.45) < 0) n++;
  const d = a.length > 1 ? a[a.length - 1][0] - a[0][0] : 0;
  return d > 5 ? (n / d) * 10 : null;
};
const faixa = a => (a.length ? Math.max(...a.map(x => x[1])) - Math.min(...a.map(x => x[1])) : null);
/** Teste guiado: só as sondas, por `s` segundos, o mais rápido possível. */
export async function leSondas(s, { vivo = () => true, aoLer = () => {} } = {}) {
  const e = elmAtual();
  if (!e) return null;
  const P = ['14', '18', '15', '19'].filter(p => e.sup.has(p));
  if (!P.length) return null;
  const d = Object.fromEntries(P.map(p => [p, []])),
    t0 = performance.now();
  return exclusivo(async () => {
    while (performance.now() - t0 < s * 1000 && vivo())
      for (const p of P) {
        let b = null;
        try {
          b = await e.pid(p, 1500);
        } catch (x) {
          if (x.tipo === 'caiu') throw x;
        }
        if (b && b.length) d[p].push([(performance.now() - t0) / 1000, b[0] / 200]);
        aoLer(d);
      }
    return d;
  });
}
/** Em viagem: um banco de cada vez, intercalado com o painel, que continua funcionando. */
async function sondasEmViagem(vivo) {
  const e = elmAtual(),
    d = {};
  for (const par of [
    ['14', '15'],
    ['18', '19'],
  ]) {
    const P = par.filter(p => e.sup.has(p));
    if (!P.length) continue;
    const t0 = performance.now();
    P.forEach(p => {
      d[p] = [];
    });
    rodizio.intercala(P, (p, b) => {
      /* a última resposta do banco anterior pode chegar já nesta volta */ if (P.includes(p) && b.length)
        d[p].push([(performance.now() - t0) / 1000, b[0] / 200]);
    });
    while (performance.now() - t0 < 15000 && vivo()) await espera(300);
    rodizio.intercala(null, null);
    if (!vivo()) break;
  }
  return d;
}
export function analisaSondas(d) {
  const R = [];
  for (const [n, a, p] of [
    [1, '14', '15'],
    [2, '18', '19'],
  ]) {
    if (!d[a] || !d[a].length) continue;
    const tp = trocas(d[a]),
      fp = faixa(d[a]),
      fo = d[p] && d[p].length ? faixa(d[p]) : null;
    if (tp == null) continue;
    R.push({
      n,
      tp,
      fp,
      fo,
      min: Math.min(...d[a].map(x => x[1])),
      max: Math.max(...d[a].map(x => x[1])),
      idx: fo != null && fp > 0.2 ? Math.min(1, fo / fp) : null,
    });
  }
  return R;
}
ouve('segundo', async () => {
  if (F30 || vc.on || !elmAtual() || caboAtual() || ehDemo() || !ligado() || Date.now() - vc.t < 600000) return;
  const r = le('r') || 0,
    ac = le('acel');
  if (!((le('agua') || 0) >= 80 && r >= 1300 && r <= 3200 && (le('v') || 0) >= 35 && (ac == null || ac < 60))) return;
  vc = { t: Date.now(), on: true };
  try {
    const e0 = elmAtual(),
      d = await sondasEmViagem(() => ligado() && elmAtual() === e0 && (le('acel') || 0) < 70),
      b = analisaSondas(d);
    if (b.length) {
      const H = [{ d: Date.now(), b }, ...ler('vigiaCat', [])].slice(0, 40);
      guardar('vigiaCat', H);
      for (const n of [1, 2]) {
        const u = H.slice(0, 3)
          .map(h => h.b.find(x => x.n === n))
          .filter(Boolean);
        if (u.length < 3) continue;
        if (u.every(x => x.tp < 2))
          avisa(
            'sonda' + n,
            'av',
            `Sonda lambda lenta, banco ${n}`,
            'Quase não oscilou nas últimas 3 medições. Isso piora consumo e mistura; ela pode estar no fim da vida.',
            { denovo: 1440, curto: 'Piora o consumo. Veja em Diagnóstico.', i: 'mistura' },
          );
        if (u.every(x => x.idx != null && x.idx > 0.6))
          avisa(
            'cat' + n,
            'av',
            `Catalisador em atenção, banco ${n}`,
            'A sonda depois do catalisador oscila quase igual à de antes nas últimas 3 medições. Pode ser o catalisador perdendo eficiência, mas vazamento no escape e sonda cansada dão o mesmo sinal.',
            { denovo: 1440, curto: 'Veja em Diagnóstico.', i: 'motor' },
          );
      }
    }
  } catch (e) {
    reg('Vigia das sondas: ' + ((e && e.message) || e));
  } finally {
    rodizio.intercala(null, null);
    vc.on = false;
  }
});

/* ---------- código de falha novo, sozinho ---------- */
/* A contagem é uma pergunta só, a cada minuto. A leitura inteira, com os pendentes, sai 20 s depois de conectar, a cada
   5 minutos ou quando a contagem muda: os relógios param por menos de um segundo. */
const INTEIRA = 5 * 60000;
export const cd = { t: 0, t1: 0, n: null, on: false, desiste: false };
let emTeste = false;
ouve('cheia', v => {
  emTeste = v;
});
ouve('entrou', () => {
  const t = Date.now();
  Object.assign(cd, { t: t - INTEIRA + 20000, t1: t, n: null, desiste: false });
});
/** Avisa o que apareceu de novo desde a última leitura. */
export function avisaCodigos(antes, R) {
  const { c, pend } = codigosNovos(antes, R),
    N = [...c, ...pend];
  if (!N.length) return;
  const x = N[0],
    um = N.length === 1,
    /* falha de ignição com o motor girando manda gasolina crua para o catalisador */
    ig = c.some(k => /^P030\d$/.test(k));
  avisa(
    'dtc' + N.join(),
    ig ? 'al' : 'av',
    um ? `Código novo: ${x}` : `${N.length} códigos novos`,
    N.map(k => `${k}: ${descreve(k)}${DE_FABRICA && dica(k) ? '. ' + dica(k) : ''}`).join(' ') +
      (c.length ? '' : ' Ainda pendente: se repetir, vira código gravado.'),
    {
      voz: um ? `código de falha novo. ${descreve(x)}` : `${N.length} códigos de falha novos`,
      denovo: 1,
      curto: ig ? 'Alivie o pé: pode estragar o catalisador.' : um ? descreve(x) : N.join(', '),
      i: 'motor',
    },
  );
}
ouve('segundo', async () => {
  const t = Date.now(),
    inteira = t - cd.t >= INTEIRA;
  if (
    cd.on ||
    cd.desiste ||
    emTeste ||
    !aj.avCod ||
    con.fonte !== 'vgate' ||
    !ligado() ||
    !elmAtual() ||
    rodizio.so ||
    (!inteira && t - cd.t1 < 60000)
  )
    return;
  cd.on = true;
  try {
    if (!inteira) {
      const n = await contaCodigos();
      cd.t1 = Date.now();
      if (n == null || cd.n == null || n === cd.n) return;
    }
    const antes = ler('ultDtc'),
      R = await leCodigos();
    cd.t = cd.t1 = Date.now();
    /* central que não responde a isto: não insiste, para não travar os relógios à toa */
    if (R.erro) {
      cd.desiste = true;
      reg('Leitura automática de códigos desligada até reconectar: ' + R.erro);
      return;
    }
    cd.n = R.n;
    avisaCodigos(antes, R);
    emite('codigos', R);
  } finally {
    cd.on = false;
  }
});

/* ---------- luzes do painel ---------- */
let lz = { t: 0, b: null, rev: [] };
/** O que está fora do normal agora: [ícone, nível, texto, destino]. */
export function luzes() {
  const L = [],
    t = Date.now();
  if (['on', 'semcarro'].includes(con.estado))
    for (const [k, i] of [
      ['agua', 'termometro'],
      ['oleo', 'oleo'],
      ['bat', 'bateria'],
    ]) {
      const x = le(k),
        n = nivel(k, x);
      if (n) L.push([i, n, `${CANAIS[k].c} ${fx(x, CANAIS[k].d)} ${CANAIS[k].u}`, 'diagnostico']);
    }
  const pr = ler('ultDtc');
  if (pr && pr.c && pr.c.length && t - pr.d < 30 * 864e5)
    L.push([
      'motor',
      pr.mil ? 'al' : 'av',
      pr.c.length === 1 ? 'Código ' + pr.c[0] : pr.c.length + ' códigos de falha',
      'diagnostico/codigos',
    ]);
  if (t - lz.t > 15000) {
    lz = { t, b: bordo(), rev: vencidas() };
  }
  if (lz.b && lz.b.aut != null && lz.b.aut < 70)
    L.push(['bomba', lz.b.aut < 30 ? 'al' : 'av', `Autonomia ${Math.round(lz.b.aut)} km`, 'carro']);
  if (lz.rev.length)
    L.push([
      'chave',
      'av',
      lz.rev.length === 1 ? lz.rev[0].n + ' vencida' : lz.rev.length + ' revisões vencidas',
      'carro/manutencao',
    ]);
  return L;
}
ouve('ajustes', () => {
  lz.t = 0;
});
ouve('viagem', () => {
  lz.t = 0;
});
