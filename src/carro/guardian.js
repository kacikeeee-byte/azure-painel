/* Azure Guardian: compara o carro com ele mesmo. Cada viagem deixa um número por assunto; aqui eles viram costume e
   tendência. Diz o que mudou e o que costuma causar isso. Nunca diz o que está quebrado: isso é da oficina. */
import { ouve } from '../nucleo/eventos.js';
import { aj, ler, guardar, EH_E46, F30 } from '../nucleo/armazem.js';
import { le, nivel, ligado, existe, ehDemo, con } from '../nucleo/estado.js';
import { fx, mediana } from '../nucleo/util.js';
import { avisa, avisos, notaBat } from './vigias.js';
import { odometro } from './motor.js';
import { vencidas } from './viagem.js';
import { HISTORICO_SIM } from './simulador.js';

/** Abaixo disto não há o que comparar. */
export const MINIMO = 6;
const JANELA = 20 /* só as últimas: o que mudou há um ano já não é novidade */,
  CERTEZA = 2.3 /* desvios do acaso: numa série sem tendência, menos de 1 em 40 passa daqui */,
  DIA = 864e5;

/* na demonstração o histórico também é de mentira: o do carro não aparece misturado */
export const passado = (k, d = null) => (ehDemo() ? HISTORICO_SIM[k] : ler(k)) ?? d;
export const doCarro = k => ler(k, []);
const dados = k => passado(k, []);
const viagens = f => D =>
  D('viagens')
    .map(v => [v.d, f(v)])
    .filter(p => p[1] != null);
const sondas = f => D =>
  D('vigiaCat')
    .map(h => [h.d, f(h.b)])
    .filter(p => p[1] != null);
const banco = (n, f) => b => {
  const x = b.find(y => y.n === n);
  return x ? f(x) : null;
};
const PIORA_MISTURA = {
  sobe: 'O motor está ficando mais pobre. Pode ser ar falso, sensor MAF sujo ou pressão de combustível baixa. Outra gasolina também muda este número.',
  desce:
    'O motor está ficando mais rico. Pode ser bico pingando, pressão de combustível alta ou sensor MAF. Outra gasolina também muda este número.',
};

/* min: a menor mudança que importa. ruim: 1 quando subir preocupa, −1 quando cair, 0 nos dois sentidos.
   faixa: o normal, para desenhar no gráfico. solta: muda demais com o trajeto, então aparece mas não vira aviso. */
export const METRICAS = {
  wq: {
    n: 'Água em movimento',
    u: '°C',
    d: 0,
    i: 'termometro',
    min: 4,
    ruim: 1,
    faixa: EH_E46 ? [85, 108] : F30 ? [80, 112] : null,
    tira: viagens(v => v.wq),
    como: 'Média da água com o motor já quente e o carro andando.',
    sobe: 'Pode ser nível baixo, radiador sujo, ventoinha ou termostato. Dias quentes, serra e ar-condicionado também sobem a água.',
    desce: 'Pode ser o termostato abrindo cedo, ou só dias mais frios.',
  },
  aqu: {
    n: 'Tempo para esquentar',
    u: 'min',
    d: 1,
    i: 'termometro',
    min: 3,
    ruim: 1,
    /* saindo morno o tempo é outro: só partidas a frio */
    tira: viagens(v => (v.frio && !(v.a0 > 40) ? v.aqu : null)),
    como: 'Da partida a frio até a água chegar a 80 °C.',
    sobe: 'Pode ser o termostato abrindo cedo. Dias frios e trânsito parado também demoram mais.',
    desce: 'Dias quentes e estrada esquentam o motor mais depressa.',
  },
  bt: {
    n: 'Tensão com o motor ligado',
    u: 'V',
    d: 1,
    i: 'bateria',
    min: 0.3,
    ruim: 0,
    /* com o alternador controlado a média depende do trajeto */
    ...(F30 ? { solta: 1, faixa: [12.2, 15.6] } : { faixa: [13.4, 14.8] }),
    tira: viagens(v => v.bt),
    como: 'Média da tensão acima de 900 rpm.',
    sobe: 'Pode ser o regulador do alternador. Dias frios também sobem um pouco a tensão.',
    desce: 'Pode ser alternador, regulador, correia ou mau contato. Farol, ar e desembaçador ligados também baixam.',
  },
  bat: {
    n: 'Bateria antes da partida',
    u: 'V',
    d: 2,
    i: 'bateria',
    min: 0.2,
    ruim: -1,
    faixa: [12.4, 12.9],
    q: 'medições',
    tira: D => D('batRep').map(b => [b.d, b.v]),
    como: 'Tensão com o motor ainda desligado, logo ao conectar.',
    sobe: 'A bateria está chegando mais carregada.',
    desce:
      'Pode ser a bateria envelhecendo, trajetos curtos ou algo gastando energia com o carro parado. O próprio Vgate na tomada gasta um pouco.',
  },
  ld: {
    n: 'Oscilação da lenta',
    u: 'rpm',
    d: 0,
    i: 'giro',
    min: 12,
    ruim: 1,
    faixa: [0, 25],
    tira: viagens(v => v.ld),
    como: 'Quanto a rotação varia parado, com o motor quente.',
    sobe: 'Pode ser vela, bobina, bico sujo ou ar falso. O ar-condicionado ligando e desligando também mexe.',
    desce: 'A lenta está mais estável.',
  },
  lt1: {
    n: 'Mistura, banco 1',
    u: '%',
    d: 1,
    i: 'mistura',
    min: 4,
    ruim: 0,
    faixa: [-10, 10],
    tira: viagens(v => v.lt1),
    como: 'Correção longa de combustível, cilindros 1 a 3.',
    ...PIORA_MISTURA,
  },
  lt2: {
    n: 'Mistura, banco 2',
    u: '%',
    d: 1,
    i: 'mistura',
    min: 4,
    ruim: 0,
    faixa: [-10, 10],
    tira: viagens(v => v.lt2),
    como: 'Correção longa de combustível, cilindros 4 a 6.',
    ...PIORA_MISTURA,
  },
  kml: {
    n: 'Consumo médio',
    u: 'km/l',
    d: 1,
    i: 'bomba',
    min: 1,
    ruim: -1,
    solta: 1,
    tira: viagens(v => (v.dist > 3 ? v.kml : null)),
    como: 'Uma média por viagem, só nas de mais de 3 km.',
    sobe: 'O carro está gastando menos.',
    desce: 'Quase sempre é o trajeto. Se os trajetos são parecidos, confira pneus, mistura e velas.',
  },
  so1: {
    n: 'Sonda, banco 1',
    u: 'trocas em 10\u00a0s',
    d: 1,
    i: 'mistura',
    min: 2,
    ruim: -1,
    q: 'medições',
    tira: sondas(banco(1, x => x.tp)),
    como: 'Quantas vezes a sonda antes do catalisador troca entre rico e pobre. Acima de 5 está boa.',
    sobe: 'A sonda está respondendo mais depressa.',
    desce: 'Pode ser a sonda envelhecendo, o que piora mistura e consumo.',
  },
  so2: {
    n: 'Sonda, banco 2',
    u: 'trocas em 10\u00a0s',
    d: 1,
    i: 'mistura',
    min: 2,
    ruim: -1,
    q: 'medições',
    tira: sondas(banco(2, x => x.tp)),
    como: 'Quantas vezes a sonda antes do catalisador troca entre rico e pobre. Acima de 5 está boa.',
    sobe: 'A sonda está respondendo mais depressa.',
    desce: 'Pode ser a sonda envelhecendo, o que piora mistura e consumo.',
  },
  ca1: {
    n: 'Catalisador, banco 1',
    u: '%',
    d: 0,
    i: 'motor',
    min: 15,
    ruim: 1,
    faixa: [0, 35],
    q: 'medições',
    tira: sondas(banco(1, x => (x.idx == null ? null : x.idx * 100))),
    como: 'Quanto a sonda de depois do catalisador imita a de antes. Quanto menos, melhor.',
    sobe: 'Pode ser o catalisador perdendo eficiência. Vazamento no escape e sonda cansada dão o mesmo sinal.',
    desce: 'O sinal melhorou.',
  },
  ca2: {
    n: 'Catalisador, banco 2',
    u: '%',
    d: 0,
    i: 'motor',
    min: 15,
    ruim: 1,
    faixa: [0, 35],
    q: 'medições',
    tira: sondas(banco(2, x => (x.idx == null ? null : x.idx * 100))),
    como: 'Quanto a sonda de depois do catalisador imita a de antes. Quanto menos, melhor.',
    sobe: 'Pode ser o catalisador perdendo eficiência. Vazamento no escape e sonda cansada dão o mesmo sinal.',
    desce: 'O sinal melhorou.',
  },
};

if (F30) {
  /* um banco só, e sonda de banda larga: as contas de troca entre rico e pobre não valem */
  for (const k of ['lt2', 'so1', 'so2', 'ca1', 'ca2']) delete METRICAS[k];
  Object.assign(METRICAS.lt1, { n: 'Mistura', como: 'Correção longa de combustível, andando com carga média.' });
  const troca = ' Trocar entre gasolina e etanol também muda este número.';
  METRICAS.lt1.sobe = 'O motor está ficando mais pobre. Pode ser entrada de ar, medidor de ar ou pressão de combustível.' + troca;
  METRICAS.lt1.desce = 'O motor está ficando mais rico. Pode ser bico pingando, respiro do motor ou medidor de ar.' + troca;
  METRICAS.pb = {
    n: 'Pico do turbo',
    u: 'bar',
    d: 2,
    i: 'ar',
    min: 0.12,
    ruim: 0,
    tira: viagens(v => v.pb),
    como: 'Maior pressão da viagem com o pé no fundo, acima de 2.000 rpm. Só conta viagem em que você pisou.',
    sobe: 'Pode ser wastegate presa, mapa diferente ou só dias mais frios.',
    desce: 'Pode ser mangueira com vazamento, válvula de alívio ou wastegate. Dias quentes, subir a serra e pisar por menos tempo também baixam.',
  };
}

/** Últimos valores de uma medida, do mais antigo para o mais novo: [[data, valor], …]. */
export const serie = (k, D = dados) =>
  METRICAS[k]
    .tira(D)
    .sort((a, b) => a[0] - b[0])
    .slice(-JANELA);

/** Mudança ao longo da série, sem supor nada sobre a forma dela. A inclinação é a mediana entre todos os pares (Theil-Sen),
    então uma viagem estranha não a move; a certeza é o teste de Mann-Kendall. { muda, z } */
export function inclina(y) {
  const n = y.length,
    p = [],
    rep = new Map();
  let s = 0;
  for (let i = 0; i < n; i++) {
    rep.set(y[i], (rep.get(y[i]) || 0) + 1);
    for (let j = i + 1; j < n; j++) {
      p.push((y[j] - y[i]) / (j - i));
      s += Math.sign(y[j] - y[i]);
    }
  }
  let v = n * (n - 1) * (2 * n + 5);
  for (const t of rep.values()) v -= t * (t - 1) * (2 * t + 5);
  p.sort((a, b) => a - b);
  const m = p.length ? (p[(p.length - 1) >> 1] + p[p.length >> 1]) / 2 : 0;
  return { muda: m * (n - 1), z: s && v > 0 ? (s - Math.sign(s)) / Math.sqrt(v / 18) : 0 };
}
/** O costume deste carro: { m: valor do meio, s: quanto varia de uma vez para outra, n }, ou null. */
export function costume(P, min) {
  if (P.length < MINIMO) return null;
  const y = P.map(p => p[1]),
    m = mediana(y);
  return { m, s: Math.max(1.4826 * mediana(y.map(x => Math.abs(x - m))), min / 4), n: y.length };
}
/** Número com a unidade, sem deixar os dois se separarem na quebra de linha. */
export const com = (x, M) => fx(x, M.d) + (M.u === '%' ? '%' : '\u00a0' + M.u);

/** Julga uma série. st: 'poucos', 'ok', 'av' (mudou para pior) ou 'muda' (mudou, sem preocupar). */
export function julga(P, M) {
  const q = M.q || 'viagens',
    n = P.length,
    ult = n ? P[n - 1][1] : null;
  if (n < MINIMO) {
    const f = MINIMO - n;
    return {
      st: 'poucos',
      ult,
      qt: n,
      tx: `Falta${f > 1 ? 'm' : ''} ${f} ${f > 1 ? q : q === 'viagens' ? 'viagem' : 'medição'} para comparar.`,
    };
  }
  const y = P.map(p => p[1]),
    { muda, z } = inclina(y),
    ruim = s => !M.ruim || s === M.ruim;
  if (Math.abs(z) >= CERTEZA && Math.abs(muda) >= M.min) {
    const dir = Math.sign(muda);
    return {
      st: ruim(dir) ? 'av' : 'muda',
      dir,
      muda,
      ult,
      qt: n,
      m: mediana(y),
      tx: `${dir > 0 ? 'Subiu' : 'Caiu'} ${com(Math.abs(muda), M)} nas últimas ${n} ${q}.`,
      porque: dir > 0 ? M.sobe : M.desce,
    };
  }
  const c = costume(P.slice(0, -1), M.min);
  if (c && Math.abs(ult - c.m) >= Math.max(M.min, 3.5 * c.s)) {
    const dir = Math.sign(ult - c.m);
    return {
      st: ruim(dir) ? 'av' : 'muda',
      fora: 1,
      dir,
      ult,
      qt: n,
      m: c.m,
      tx: `A última ${q === 'viagens' ? 'viagem' : 'medição'} deu ${com(ult, M)}. O costume é ${com(c.m, M)}.`,
      porque: `Uma vez só pode ser acaso. Se repetir: ${(dir > 0 ? M.sobe : M.desce).replace(/^P/, 'p')}`,
    };
  }
  const m = mediana(y);
  return { st: 'ok', ult, qt: n, m, tx: `Estável, perto de ${com(m, M)}.` };
}
export const olha = k => {
  const P = serie(k);
  return { k, ...METRICAS[k], P, ...julga(P, METRICAS[k]) };
};
/** Todas as medidas que já têm algum número, as que mudaram primeiro. */
export const olhaTudo = () => {
  const o = { av: 0, muda: 1, ok: 2, poucos: 3 };
  return Object.keys(METRICAS)
    .map(olha)
    .filter(x => x.qt)
    .sort((a, b) => o[a.st] - o[b.st]);
};
export const titulo = x => (x.fora ? `${x.n}: fora do costume` : `${x.n}: ${x.dir > 0 ? 'subindo' : 'caindo'}`);

/* ---------- quadro de luzes ---------- */
const NOME = { ok: 'normal', av: 'atenção', al: 'perigo', '': 'sem leitura' };
const pior = L => (L.length ? Math.max(...L) : null);
function luzesTurbo(luz, on, ao) {
  const p = serie('pb').pop();
  luz(
    'turbo',
    'Turbo',
    'carga',
    p ? 'ok' : '',
    p ? `${fx(p[1], 2)} bar` : '—',
    p ? 'pico recente' : 'sem medição',
    'diagnostico/tendencia/pb',
  );
  luz('adm', 'Admissão', 'ar', on && le('adm') != null ? nivel('adm') || 'ok' : '', ao('adm', 0, '°C'), '', 'diagnostico/leituras');
}
/** Uma luz por assunto: { k, n, i, st, v, tx, ir }. Sem dado nenhum a luz fica apagada e diz por quê. */
export function quadro() {
  const Q = [],
    luz = (k, n, i, st, v, tx, ir) => Q.push({ k, n, i, st, v, tx: tx || NOME[st], ir }),
    on = ligado() && con.fonte !== 'replay',
    ao = (k, casas, u) => (on && le(k) != null ? `${fx(le(k), casas)} ${u}` : '—');
  const ag = on ? le('agua') : null;
  luz(
    'agua',
    'Água',
    'termometro',
    ag == null ? '' : nivel('agua') || 'ok',
    ao('agua', 0, '°C'),
    ag != null && ag < 75 ? 'esquentando' : '',
    'diagnostico/tendencia/wq',
  );
  if (existe('oleo'))
    luz('oleo', 'Óleo', 'oleo', le('oleo') == null ? '' : nivel('oleo') || 'ok', ao('oleo', 0, '°C'), '', null);
  luz(
    'tensao',
    'Tensão',
    'bateria',
    on && le('bat') != null ? nivel('bat') || 'ok' : '',
    ao('bat', 1, 'V'),
    '',
    'diagnostico/tendencia/bt',
  );
  /* andando a mistura oscila de um segundo para o outro: vale a correção longa, que é a que a central guardou */
  const lt = on ? ['ltft1', 'ltft2'].map(le).filter(x => x != null) : [],
    mi = lt.length ? lt.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)) : null;
  luz(
    'mistura',
    'Mistura',
    'mistura',
    mi == null ? '' : Math.abs(mi) > 20 ? 'al' : Math.abs(mi) > 10 ? 'av' : 'ok',
    mi == null ? '—' : `${mi > 0 ? '+' : ''}${fx(mi)}%`,
    mi != null && Math.abs(mi) > 10 ? (mi > 0 ? 'pobre' : 'rica') : '',
    `diagnostico/tendencia/${lt.length && mi === lt[1] ? 'lt2' : 'lt1'}`,
  );
  const ld = serie('ld').pop(),
    u = ehDemo() ? null : ler('lenta', [])[0],
    osc = u && (!ld || u.d > ld[0]) ? u.dp : ld ? ld[1] : null;
  luz(
    'lenta',
    'Lenta',
    'giro',
    osc == null ? '' : osc <= 25 ? 'ok' : osc <= 45 ? 'av' : 'al',
    osc == null ? '—' : `± ${fx(osc)} rpm`,
    osc == null ? 'sem medição' : osc <= 25 ? 'estável' : 'irregular',
    'diagnostico/tendencia/ld',
  );
  if (F30) luzesTurbo(luz, on, ao);
  const vc = F30 ? null : dados('vigiaCat')[0],
    tp = vc ? vc.b.map(b => b.tp).filter(x => x != null) : [],
    ix = vc ? pior(vc.b.map(b => b.idx).filter(x => x != null)) : null,
    tm = tp.length ? Math.min(...tp) : null;
  if (!F30) luz(
    'sondas',
    'Sondas',
    'ar',
    tm == null ? '' : tm >= 5 ? 'ok' : tm >= 2 ? 'av' : 'al',
    tm == null ? '—' : fx(tm, 1),
    tm == null ? 'sem medição' : tm >= 5 ? 'rápidas' : 'lentas',
    'diagnostico/tendencia/so1',
  );
  if (!F30) luz(
    'cat',
    'Catalisador',
    'motor',
    ix == null ? '' : ix <= 0.35 ? 'ok' : ix <= 0.6 ? 'av' : 'al',
    ix == null ? '—' : `${fx(ix * 100)}%`,
    ix == null ? 'sem medição' : '',
    'diagnostico/tendencia/ca1',
  );
  const br = dados('batRep')[0],
    nb = br && Date.now() - br.d < 14 * DIA ? notaBat(br.v) : null;
  luz(
    'bat',
    'Bateria',
    'bateria',
    nb ? nb.st : '',
    nb ? `${fx(br.v, 1)} V` : '—',
    nb ? 'na partida' : 'sem medição',
    'diagnostico/tendencia/bat',
  );
  const dt = passado('ultDtc'),
    c = dt && dt.c ? dt.c.length : null;
  luz(
    'dtc',
    'Códigos',
    'alerta',
    /* falha de ignição manda gasolina crua para o catalisador; o resto pede atenção, não pressa */
    c == null ? '' : dt.c.some(x => /^P030\d$/.test(x)) ? 'al' : c ? 'av' : 'ok',
    c == null ? '—' : c === 1 ? dt.c[0] : fx(c),
    c == null ? 'não lidos' : c === 1 ? 'gravado' : 'gravados',
    'diagnostico/codigos',
  );
  const o = odometro(),
    rv = o == null ? null : vencidas().length;
  luz(
    'rev',
    'Revisões',
    'chave',
    rv == null ? '' : rv ? 'av' : 'ok',
    rv == null ? '—' : fx(rv),
    rv == null ? 'sem hodômetro' : rv === 1 ? 'vencida' : 'vencidas',
    'carro/manutencao',
  );
  return Q;
}
/** Uma frase só sobre o carro inteiro: { st, t }. */
export function resumo(Q = quadro(), T = olhaTudo()) {
  const al = Q.filter(x => x.st === 'al'),
    av = Q.filter(x => x.st === 'av'),
    tn = T.filter(x => x.st === 'av' && !x.solta),
    n = av.length + tn.length;
  if (al.length)
    return {
      st: 'al',
      t: al.length > 1 ? `${al.length} alertas agora` : `${al[0].n}: ${al[0].v}, ${al[0].tx}`,
    };
  if (n)
    return {
      st: 'av',
      t: n > 1 ? `${n} pontos para acompanhar` : av[0] ? `${av[0].n}: ${av[0].v}, ${av[0].tx}` : titulo(tn[0]),
    };
  if (!Q.some(x => x.st)) return { st: '', t: 'Ainda sem dados do carro' };
  return { st: 'ok', t: T.some(x => x.st === 'ok') ? 'Tudo dentro do costume' : 'Nada fora do normal' };
}

/* ---------- histórico de avisos ---------- */
const GUARDA = 150;
export const historico = () => (ehDemo() ? avisos : ler('histAvisos', []));
export const limpaHistorico = () => guardar('histAvisos', []);
ouve('aviso', a => {
  if (!a || ehDemo() || con.fonte === 'replay') return;
  /* depois dos outros ouvintes: a caixa-preta ainda vai dizer em qual gravação ficou */
  queueMicrotask(() => {
    const { id, nv, titulo, texto, i, d, g } = a;
    guardar('histAvisos', [{ id, nv, titulo, texto, i, d, g }, ...ler('histAvisos', [])].slice(0, GUARDA));
  });
});

/* ---------- no fim da viagem: alguma coisa mudou? ---------- */
/* a mesma tendência não volta a avisar por duas semanas; a tela continua mostrando */
const SILENCIO = 14 * DIA;
export function confere() {
  const D = ler('guardianDito', {}),
    t = Date.now();
  for (const x of olhaTudo()) {
    if (x.st !== 'av' || x.solta || t - (D[x.k] || 0) < SILENCIO) continue;
    D[x.k] = t;
    guardar('guardianDito', D);
    avisa('tend_' + x.k, 'av', titulo(x), `${x.tx} ${x.porque}`, {
      quieto: true,
      denovo: 0,
      curto: x.tx,
      i: x.i,
    });
    /* um por viagem: três faixas seguidas ninguém lê */
    return x;
  }
  return null;
}
let base = null;
ouve('viagem', v => {
  base = null;
  if (v && !v.demo) confere();
});

/* ---------- rodando: longe do costume deste carro ---------- */
/* o limite de perigo serve para qualquer carro; o costume é só deste, e aponta o problema antes */
const conta = { a: 0, b: 0 };
ouve('conexao', () => {
  if (con.estado === 'off') conta.a = conta.b = 0;
});
ouve('segundo', () => {
  if (!ligado() || ehDemo() || con.fonte === 'replay') return;
  base = base || {
    a: costume(serie('wq'), METRICAS.wq.min),
    b: costume(serie('bt'), METRICAS.bt.min),
    /* até onde a água costuma ir numa viagem comum: com pouca carga a central deixa o motor mais quente de propósito */
    topo: mediana(
      doCarro('viagens')
        .slice(0, JANELA)
        .map(v => v.wm)
        .filter(x => x != null),
    ),
  };
  const ag = le('agua'),
    b = le('bat'),
    A = base.a,
    B = base.b;
  if (A && ag != null) {
    const teto = Math.max(A.m + Math.max(6, 4 * A.s), (base.topo ?? 0) + 2);
    conta.a = (le('v') || 0) > 30 && ag > teto && ag < aj.agua ? conta.a + 1 : 0;
    if (conta.a > 90)
      avisa(
        'costAgua',
        'av',
        'Água acima do costume',
        `${Math.round(ag)} °C andando. Nas últimas ${A.n} viagens ficou perto de ${Math.round(A.m)} °C${base.topo ? `, com máxima de ${Math.round(base.topo)} °C` : ''}. Ainda não é superaquecimento: acompanhe e confira o nível com o motor frio.`,
        { denovo: 120, curto: `O costume é perto de ${Math.round(A.m)} °C. Acompanhe.`, i: 'termometro' },
      );
  }
  if (B && b != null && !F30) {
    const piso = B.m - Math.max(0.5, 4 * B.s);
    /* abaixo de 13 V quem avisa é o vigia do alternador */
    conta.b = (le('r') || 0) > 1500 && b < piso && b >= 13 ? conta.b + 1 : 0;
    if (conta.b > 60)
      avisa(
        'costTensao',
        'av',
        'Tensão abaixo do costume',
        `${fx(b, 1)} V com o motor girando. Nas últimas ${B.n} viagens ficou perto de ${fx(B.m, 1)} V. Pode ser só farol, ar e desembaçador ligados juntos. Se continuar, faça o teste de bateria e alternador.`,
        { denovo: 240, curto: `O costume é perto de ${fx(B.m, 1)} V.`, i: 'bateria' },
      );
  }
});
