/* Códigos de falha: ler, traduzir e apagar. Só diz "nenhum código" quando a central confirma. */
import { guardar } from '../nucleo/armazem.js';
import { ehDemo } from '../nucleo/estado.js';
import { elmAtual, caboAtual, exclusivo, reg } from './conexao.js';
import { bytes, linhas, mensagens } from './elm.js';
import { F30 } from '../nucleo/modelo.js';
import { hexa } from './ds2.js';
import { HISTORICO_SIM } from './simulador.js';

const T = {
  P0100: 'Sensor de fluxo de ar (MAF): circuito',
  P0101: 'Sensor de fluxo de ar (MAF): fora da faixa',
  P0102: 'Sensor de fluxo de ar (MAF): sinal baixo',
  P0103: 'Sensor de fluxo de ar (MAF): sinal alto',
  P0110: 'Temperatura do ar de admissão: circuito',
  P0111: 'Temperatura do ar de admissão: fora da faixa',
  P0112: 'Temperatura do ar de admissão: sinal baixo',
  P0113: 'Temperatura do ar de admissão: sinal alto',
  P0115: 'Temperatura da água: circuito',
  P0116: 'Temperatura da água: fora da faixa',
  P0117: 'Temperatura da água: sinal baixo',
  P0118: 'Temperatura da água: sinal alto',
  P0125: 'Água não esquenta o bastante para a central ajustar a mistura',
  P0128: 'Termostato: água abaixo da temperatura',
  P0120: 'Sensor da borboleta: circuito',
  P0121: 'Sensor da borboleta: fora da faixa',
  P0122: 'Sensor da borboleta: sinal baixo',
  P0123: 'Sensor da borboleta: sinal alto',
  P0220: 'Sensor do pedal: circuito',
  P0221: 'Sensor do pedal: fora da faixa',
  P0222: 'Sensor do pedal: sinal baixo',
  P0223: 'Sensor do pedal: sinal alto',
  P0170: 'Ajuste da mistura no limite, banco 1',
  P0171: 'Mistura pobre, banco 1',
  P0172: 'Mistura rica, banco 1',
  P0173: 'Ajuste da mistura no limite, banco 2',
  P0174: 'Mistura pobre, banco 2',
  P0175: 'Mistura rica, banco 2',
  P0300: 'Falha de ignição em vários cilindros',
  P0313: 'Falha de ignição com pouco combustível',
  P0325: 'Sensor de detonação 1: circuito',
  P0327: 'Sensor de detonação 1: sinal baixo',
  P0330: 'Sensor de detonação 2: circuito',
  P0332: 'Sensor de detonação 2: sinal baixo',
  P0335: 'Sensor de rotação (virabrequim): circuito',
  P0336: 'Sensor de rotação (virabrequim): sinal irregular',
  P0340: 'Sensor do comando de admissão: circuito',
  P0341: 'Sensor do comando de admissão: sinal irregular',
  P0365: 'Sensor do comando de escape: circuito',
  P0366: 'Sensor do comando de escape: sinal irregular',
  P0410: 'Ar secundário: sistema',
  P0411: 'Ar secundário: fluxo incorreto',
  P0412: 'Ar secundário: válvula',
  P0418: 'Ar secundário: relé da bomba',
  P0420: 'Eficiência do catalisador abaixo do limite, banco 1',
  P0421: 'Catalisador demora a aquecer, banco 1',
  P0430: 'Eficiência do catalisador abaixo do limite, banco 2',
  P0431: 'Catalisador demora a aquecer, banco 2',
  P0440: 'Vapores do tanque (EVAP): sistema',
  P0441: 'Vapores do tanque (EVAP): purga incorreta',
  P0442: 'Vapores do tanque (EVAP): vazamento pequeno',
  P0443: 'Vapores do tanque (EVAP): válvula de purga',
  P0455: 'Vapores do tanque (EVAP): vazamento grande',
  P0456: 'Vapores do tanque (EVAP): vazamento muito pequeno',
  P0480: 'Ventoinha elétrica: comando',
  P0500: 'Sensor de velocidade',
  P0505: 'Controle da marcha lenta',
  P0506: 'Marcha lenta abaixo do esperado',
  P0507: 'Marcha lenta acima do esperado',
  P0560: 'Tensão do sistema',
  P0562: 'Tensão do sistema baixa',
  P0563: 'Tensão do sistema alta',
  P0600: 'Comunicação entre centrais',
  P0601: 'Memória da central do motor',
  P0603: 'Memória da central do motor',
  P0604: 'Memória da central do motor',
  P0605: 'Memória da central do motor',
  P0606: 'Processador da central do motor',
  P0700: 'O câmbio automático registrou uma falha',
  P0010: 'Comando variável de admissão (VANOS): circuito',
  P0011: 'Comando variável de admissão (VANOS): adiantado demais',
  P0012: 'Comando variável de admissão (VANOS): atrasado demais',
  P0013: 'Comando variável de escape (VANOS): circuito',
  P0014: 'Comando variável de escape (VANOS): adiantado demais',
  P0015: 'Comando variável de escape (VANOS): atrasado demais',
  P0016: 'Virabrequim e comando de admissão fora de sincronismo',
  P0017: 'Virabrequim e comando de escape fora de sincronismo',
  P0033: 'Válvula de alívio do turbo: circuito',
  P0034: 'Válvula de alívio do turbo: sinal baixo',
  P0035: 'Válvula de alívio do turbo: sinal alto',
  P0087: 'Pressão da linha de combustível baixa demais',
  P0088: 'Pressão da linha de combustível alta demais',
  P0106: 'Sensor de pressão do coletor: fora da faixa',
  P0107: 'Sensor de pressão do coletor: sinal baixo',
  P0108: 'Sensor de pressão do coletor: sinal alto',
  P0190: 'Sensor de pressão da linha de combustível: circuito',
  P0191: 'Sensor de pressão da linha de combustível: fora da faixa',
  P0234: 'Turbo: pressão acima do permitido',
  P0235: 'Sensor de pressão do turbo: circuito',
  P0236: 'Sensor de pressão do turbo: fora da faixa',
  P0237: 'Sensor de pressão do turbo: sinal baixo',
  P0238: 'Sensor de pressão do turbo: sinal alto',
  P0243: 'Válvula de controle do turbo (wastegate): circuito',
  P0245: 'Válvula de controle do turbo (wastegate): sinal baixo',
  P0246: 'Válvula de controle do turbo (wastegate): sinal alto',
  P0299: 'Turbo: pressão abaixo do esperado',
  P0597: 'Termostato elétrico: circuito',
  P0598: 'Termostato elétrico: sinal baixo',
  P0599: 'Termostato elétrico: sinal alto',
  P2263: 'Turbo: desempenho do sistema de pressão',
  P1083: 'Mistura pobre no limite do ajuste, banco 1',
  P1084: 'Mistura rica no limite do ajuste, banco 1',
  P1085: 'Mistura pobre no limite do ajuste, banco 2',
  P1086: 'Mistura rica no limite do ajuste, banco 2',
  P1188: 'Controle da mistura, banco 1',
  P1189: 'Controle da mistura, banco 2',
};
for (let c = 1; c <= 6; c++) {
  T['P030' + c] = 'Falha de ignição no cilindro ' + c;
  T['P020' + c] = 'Bico injetor do cilindro ' + c + ': circuito';
}
const SONDA = ['circuito', 'sinal baixo', 'sinal alto', 'resposta lenta', 'sem atividade', 'aquecimento'];
[
  [130, 'antes do catalisador, banco 1'],
  [136, 'depois do catalisador, banco 1'],
  [150, 'antes do catalisador, banco 2'],
  [156, 'depois do catalisador, banco 2'],
].forEach(([b, n]) =>
  SONDA.forEach((s, i) => {
    T['P0' + (b + i)] = `Sonda lambda ${n}: ${s}`;
  }),
);

const D_F30 = [
  [
    /^P0(299)$|^P2263$/,
    'Procure mangueira solta ou rachada entre o turbo, o intercooler e a borboleta. Depois, wastegate e válvula de alívio.',
  ],
  [/^P0(234|243|245|246)$/, 'Veja a wastegate, o atuador e a mangueira de vácuo dela. Com remap, o mapa também pode pedir pressão demais.'],
  [/^P0(23[5-8]|10[678])$/, 'Confira o conector do sensor de pressão, no caminho do ar depois do intercooler.'],
  [
    /^P001[67]$/,
    'Peça para medir o sincronismo antes de rodar muito. No N20, desgaste da corrente de comando e das guias é uma causa conhecida.',
  ],
  [/^P001[0-5]$/, 'Comece pelo nível e pela validade do óleo. Depois, a válvula do VANOS e a tela dela.'],
  [/^P0(087|088|190|191)$/, 'Bomba de alta, bomba do tanque ou sensor da linha. Precisa de scanner que leia as duas pressões.'],
  [/^P0(171|170)$/, 'Procure ar entrando depois do medidor: mangueiras, tampa de óleo e respiro do motor. Depois, combustível.'],
  [/^P0172$/, 'Procure bico pingando ou respiro do motor. Combustível diferente do habitual também mexe.'],
  [
    /^P030[1-4]$/,
    'Troque a bobina e a vela desse cilindro com as de outro. Se a falha mudar de cilindro, a peça trocada é a principal suspeita.',
  ],
  [/^P0300$/, 'Em vários cilindros ao mesmo tempo, comece por velas, combustível e entrada de ar.'],
  [/^P0(125|128|116|59[789])$/, 'O termostato da F30 é elétrico, numa peça só com a carcaça. Confira também o nível da água.'],
  [/^P0420$/, 'Antes de condenar o catalisador, veja se há vazamento no escape. Escape esportivo sem catalisador dá este código.'],
  [/^P0(44\d|45\d)$/, 'Comece pela tampa do tanque: borracha ressecada é a causa mais barata.'],
  [/^P0700$/, 'O câmbio guarda o defeito dele em outro módulo. Peça a leitura completa num scanner BMW.'],
];
const D = [
  [/^P0(100|101|102|103)$/, 'Limpe ou troque o sensor MAF e confira a sanfona de admissão, que costuma rachar na E46.'],
  [
    /^P0(171|174|170|173)$|^P108[35]$|^P118[89]$/,
    'O mais comum na E46 é ar falso: sanfona de admissão, mangueiras de vácuo e respiro do cárter (CCV). Depois, sensor MAF e pressão de combustível.',
  ],
  [/^P0(172|175)$|^P108[46]$/, 'Procure bico pingando, pressão de combustível alta ou MAF lendo a mais.'],
  [
    /^P030[1-6]$/,
    'Troque a bobina e a vela desse cilindro com as de outro. Se a falha mudar de cilindro, a peça trocada é a principal suspeita.',
  ],
  [/^P0300$/, 'Em vários cilindros ao mesmo tempo, comece por ar falso, combustível e velas.'],
  [/^P0(125|128|116)$/, 'Na E46 o mais comum é o termostato travado aberto. O teste do termostato ajuda a confirmar.'],
  [/^P0(420|430)$/, 'Antes de condenar o catalisador, veja se há vazamento no escape e se as sondas estão boas.'],
  [
    /^P0(13[0-5]|15[0-5])$/,
    'Confira o conector e o aquecimento da sonda. Sonda com mais de 160 mil km costuma estar no fim.',
  ],
  [
    /^P0(335|336|340|341|365|366)$/,
    'Sensores de rotação e de comando falham com o calor e podem apagar o motor. Prefira peça original.',
  ],
  [/^P0(44\d|45\d)$/, 'Comece pela tampa do tanque: borracha ressecada é a causa mais barata.'],
  [/^P050[567]$/, 'Limpe a válvula de marcha lenta e procure ar falso.'],
  [/^P056[023]$/, 'Faça o teste de bateria e alternador.'],
  [/^P041\d$/, 'Veja a válvula de ar secundário e a mangueira de vácuo dela. Não afeta o motor quente.'],
];
export const descreve = c => T[c] || (F30 ? 'Código sem descrição aqui. Consulte um scanner BMW (ISTA).' : 'Código sem descrição aqui. Consulte o INPA ou o manual de oficina.');
export const dica = c => {
  const d = (F30 ? D_F30 : D).find(([r]) => r.test(c));
  return d ? d[1] : '';
};

/** Dois bytes do OBD2 viram "P0171". */
export const codigo = (a, b) =>
  'PCBU'[a >> 6] + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() + b.toString(16).toUpperCase().padStart(2, '0');
export function separa(L) {
  const c = [];
  for (const l of L)
    for (let i = 0; i + 1 < l.length; i += 2)
      if (l[i] || l[i + 1]) {
        const x = codigo(l[i], l[i + 1]);
        if (!c.includes(x)) c.push(x);
      }
  return c;
}

/** Códigos de uma resposta em CAN: depois do 43 ou 47 vem a quantidade, que na linha K não existe. */
export function separaCan(r, modo) {
  const M = mensagens(r).filter(m => m[0] === modo && m.length > 1);
  return { ok: M.length > 0, c: separa(M.map(m => m.slice(2, 2 + m[1] * 2))) };
}
/** Pergunta ao câmbio (endereço 7E1 da norma). Sempre volta a falar com o motor. */
async function noCambio(e, f) {
  await e.tenta('ATSH7E1', { prazo: 1500 });
  try {
    return await f();
  } finally {
    await e.tenta('ATSH' + e.alvo, { prazo: 1500 });
  }
}

/** Só quantos códigos a central tem gravados, ou null. É a pergunta mais curta que existe sobre isso. */
export async function contaCodigos() {
  if (!elmAtual()) return null;
  return exclusivo(async e => {
    const b = bytes(await e.tenta('0101', { prazo: 2500, espera: '4101' }), '41', '01');
    return b && b.length ? b[0] & 0x7f : null;
  }).catch(() => null);
}
/** O que há em `agora` que a última leitura não tinha. Um pendente que virou gravado conta como novo: a luz acendeu. */
export function codigosNovos(antes, agora) {
  const c = new Set((antes && antes.c) || []),
    p = new Set([...c, ...((antes && antes.pend) || [])]);
  return { c: agora.c.filter(x => !c.has(x)), pend: agora.pend.filter(x => !p.has(x)) };
}
/** Lê gravados e pendentes. Devolve { c, pend, mil, certeza } ou { erro }. */
export async function leCodigos() {
  if (caboAtual()) return leCabo();
  if (!elmAtual()) return { erro: 'Conecte o carro para ler os códigos.' };
  return exclusivo(async e => {
    const st = bytes(await e.tenta('0101', { prazo: 4000, espera: '4101' }), '41', '01');
    const r3 = await e.tenta('03', { prazo: 7000 }),
      r7 = await e.tenta('07', { prazo: 5000 });
    let l3 = linhas(r3, '43'),
      c,
      p7,
      cb = [];
    if (e.can) {
      const a = separaCan(r3, 0x43);
      /* em pedaços nenhuma linha começa com 43: quem diz se houve resposta é a mensagem montada */
      l3 = a.ok ? [a.c] : [];
      c = a.c;
      p7 = separaCan(r7, 0x47).c;
      /* em alguns carros o câmbio não responde a isto: pergunta uma vez por conexão */
      if (e.alvo && !e.semCambio) {
        const q = await noCambio(e, () => e.tenta('03', { prazo: 3000 })),
          b = separaCan(q, 0x43);
        if (!b.ok) e.semCambio = true;
        cb = b.c.filter(x => !c.includes(x));
        c = [...c, ...cb];
      }
    } else {
      c = separa(l3);
      p7 = separa(linhas(r7, '47'));
    }
    const pend = p7.filter(x => !c.includes(x)),
      n = st && st.length ? st[0] & 0x7f : null,
      mil = st && st.length ? !!(st[0] & 0x80) : null;
    reg(`Códigos: contagem ${n}, lidos ${c.join(' ') || 'nenhum'}, pendentes ${pend.join(' ') || 'nenhum'}`);
    if (!l3.length && n !== 0)
      return {
        erro: n
          ? `A central diz que há ${n} código(s), mas não respondeu quais. Tente de novo com a ignição ligada.`
          : 'A central não respondeu ao pedido de códigos. Tente de novo com a ignição ligada.',
      };
    const R = { d: Date.now(), c, pend, mil, n, ...(cb.length ? { cambio: cb } : {}) };
    if (ehDemo()) HISTORICO_SIM.ultDtc = R;
    else guardar('ultDtc', R);
    return R;
  }).catch(x => ({ erro: x.message }));
}
async function leCabo() {
  return exclusivo(async () => {
    const r = await caboAtual().pede([0x04], 3000);
    if (!r || r[2] !== 0xa0) return { erro: 'A MS42 não respondeu à leitura de falhas pelo cabo.' };
    const d = r.slice(3, -1),
      n = d[0] || 0,
      c = [];
    for (let i = 1; i + 1 < d.length && c.length < n; i += 4)
      c.push({ cod: d[i].toString(16).toUpperCase().padStart(2, '0'), cru: hexa(d.slice(i, i + 4)) });
    return { d: Date.now(), cabo: c, n, cru: hexa(r) };
  }).catch(x => ({ erro: x.message }));
}
/** Apaga a memória de falhas. Devolve true só com a confirmação da central. */
export async function apagaCodigos() {
  if (caboAtual())
    return exclusivo(async () => {
      const r = await caboAtual().pede([0x05], 3000);
      return !!(r && r[2] === 0xa0);
    }).catch(() => false);
  if (!elmAtual()) return false;
  return exclusivo(async e => {
    const apaga = async () => /^44/m.test((await e.tenta('04', { prazo: 7000 })).replace(/ /g, ''));
    const ok = await apaga();
    if (ok && e.alvo && !e.semCambio) await noCambio(e, apaga);
    return ok;
  }).catch(() => false);
}

const MON = [
  ['Catalisador', 0],
  ['Aquecimento do catalisador', 1],
  ['Vapores do tanque (EVAP)', 2],
  ['Ar secundário', 3],
  ['Gás do ar-condicionado', 4],
  ['Sondas lambda', 5],
  ['Aquecimento das sondas', 6],
  ['Recirculação de gases', 7],
];
/** Autotestes de emissão que a central já terminou. */
export async function lePrograma() {
  if (!elmAtual()) return { erro: 'Conecte o Vgate para ler os autotestes.' };
  return exclusivo(async e => {
    const b = bytes(await e.tenta('0101', { prazo: 4000, espera: '4101' }), '41', '01');
    if (!b || b.length < 4) return { erro: 'A central não respondeu a este pedido.' };
    const [A, B, C, D2] = b,
      lin = [];
    [
      ['Falha de ignição', 0, 4],
      ['Sistema de combustível', 1, 5],
      ['Componentes', 2, 6],
    ].forEach(([n, s, i]) => {
      if (B & (1 << s)) lin.push([n, !(B & (1 << i))]);
    });
    MON.forEach(([n, s]) => {
      if (C & (1 << s)) lin.push([n, !(D2 & (1 << s))]);
    });
    const R = { d: Date.now(), mil: !!(A & 0x80), n: A & 0x7f, lin };
    if (!ehDemo()) guardar('ultPront', R);
    return R;
  }).catch(x => ({ erro: x.message }));
}
/** Situação do motor no instante em que a falha acendeu a luz. */
export async function leFoto() {
  if (!elmAtual()) return { erro: 'Conecte o Vgate para ler a foto da falha.' };
  const P = [
    ['0C', 'Rotação', 'rpm', b => (b[0] * 256 + b[1]) / 4, 0],
    ['0D', 'Velocidade', 'km/h', b => b[0], 0],
    ['05', 'Água', '°C', b => b[0] - 40, 0],
    ['04', 'Carga', '%', b => (b[0] * 100) / 255, 0],
    ['11', 'Acelerador', '%', b => (b[0] * 100) / 255, 0],
    ['06', 'Correção curta B1', '%', b => ((b[0] - 128) * 100) / 128, 1],
    ['07', 'Correção longa B1', '%', b => ((b[0] - 128) * 100) / 128, 1],
    ['08', 'Correção curta B2', '%', b => ((b[0] - 128) * 100) / 128, 1],
    ['09', 'Correção longa B2', '%', b => ((b[0] - 128) * 100) / 128, 1],
  ];
  if (F30) P.splice(7, 2);
  if (F30) P.splice(4, 0, ['0B', 'Pressão do coletor', 'kPa', b => b[0], 0]);
  return exclusivo(async e => {
    const b = bytes(await e.tenta('020200', { prazo: 4000, espera: '4202' }), '42', '02');
    if (!b || b.length < 3) return { erro: 'A central não guarda essa informação, ou não respondeu.' };
    if (!b[1] && !b[2]) return { vazio: true };
    const vals = [];
    for (const [p, n, u, f, d] of P) {
      const r = bytes(await e.tenta('02' + p + '00', { prazo: 4000, espera: '42' + p }), '42', p);
      if (r && r.length > 1) vals.push([n, u, f(r.slice(1)).toFixed(d).replace('.', ',')]);
    }
    const R = { d: Date.now(), cod: codigo(b[1], b[2]), vals };
    if (!ehDemo()) guardar('ultFreeze', R);
    return R;
  }).catch(x => ({ erro: x.message }));
}

/** Teste: a central do motor informa o nível do tanque pelo OBD padrão (item 2F)?
    Na E46 quem mede o tanque é o painel de instrumentos, então o esperado é "não informa". */
export async function leTanque() {
  if (!elmAtual()) return { erro: 'Conecte o Vgate para fazer este teste.' };
  return exclusivo(async e => {
    const lista = e.sup && e.sup.size ? e.sup.has('2F') : null,
      r = await e.tenta('012F', { prazo: 4000, espera: '412F' }),
      b = bytes(r, '41', '2F'),
      resp =
        String(r || '')
          .replace(/\s+/g, ' ')
          .trim() || 'sem resposta';
    reg('Teste do tanque: lista ' + (lista == null ? '?' : lista ? 'sim' : 'não') + ', resposta ' + resp);
    const R = { d: Date.now(), lista, resp, pct: b && b.length ? (b[0] * 100) / 255 : null };
    if (!ehDemo()) guardar('ultTanque', R);
    return R;
  }).catch(x => ({ erro: x.message }));
}
