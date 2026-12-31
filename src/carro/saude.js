/* Nota de saúde do motor, de 0 a 100, com o que pesou em cada item. Tempo de aquecimento em minutos. */
import { EH_E46, F30, MODELO } from '../nucleo/armazem.js';
import { le, ligado } from '../nucleo/estado.js';
import { fx } from '../nucleo/util.js';
import { notaBat } from './vigias.js';
import { caboAtual } from './conexao.js';
import { passado } from './guardian.js';

export function saude() {
  const it = [],
    vs = passado('viagens', []).slice(0, 5),
    lt = vs.flatMap(v => [v.lt1, v.lt2]).filter(x => x != null),
    dtc = passado('ultDtc'),
    len = passado('lenta', [])[0],
    pt = passado('guiados', []).find(t => t.tipo === 'pt'),
    fr = vs.filter(v => v.aqu != null);
  const add = (n, p, max, tx, ir) => it.push({ n, p: Math.max(0, Math.min(max, p)), max, tx, ir });
  if (lt.length) {
    const m = Math.max(...lt.map(Math.abs));
    add(
      'Mistura',
      m <= 5 ? 25 : m <= 10 ? 25 - (m - 5) * 2.4 : m <= 15 ? 13 - (m - 10) * 2 : 3,
      25,
      m <= 5
        ? `Correção de ${fx(m, 1)}%, normal.`
        : m <= 10
          ? `Correção de ${fx(m, 1)}%. Vale olhar ${F30 ? 'entrada de ar, combustível e bicos' : 'ar falso, sensor MAF e bicos'}.`
          : `Correção alta, ${fx(m, 1)}%. Procure ar falso primeiro.`,
      'diagnostico/leituras',
    );
  }
  if (len)
    add(
      'Marcha lenta',
      len.nota * 0.2,
      20,
      len.nota >= 75
        ? `Estável, oscila ${Math.round(len.dp)} rpm.`
        : len.nota >= 55
          ? `Um pouco irregular, oscila ${Math.round(len.dp)} rpm.`
          : 'Irregular. Pode ser falha de ignição.',
      'diagnostico/testes',
    );
  if (dtc && dtc.c)
    add(
      'Códigos de falha',
      dtc.c.length ? Math.max(0, 20 - dtc.c.length * 8) : 20,
      20,
      dtc.c.length
        ? (dtc.c.length > 1 ? 'Gravados: ' : 'Gravado: ') + dtc.c.join(', ') + '.'
        : 'Nenhum na última leitura.',
      'diagnostico/codigos',
    );
  const b = le('bat');
  if (ligado() && b != null && (le('r') || 0) > 900)
    add(
      'Alternador',
      F30 ? (b >= MODELO.tensao.lo && b <= MODELO.tensao.hi ? 15 : 5) : b >= 13.5 && b <= 14.8 ? 15 : b >= 13.1 ? 9 : 3,
      15,
      `${fx(b, 1)} V com o motor ligado.`,
      'diagnostico/testes',
    );
  else if (pt)
    add(
      'Bateria e alternador',
      pt.nv === 'al' ? 4 : pt.nv === 'av' ? 10 : 15,
      15,
      'Pelo último teste guiado.',
      'diagnostico/testes',
    );
  if (fr.length && (EH_E46 || F30)) {
    const a = fr.reduce((s, v) => s + v.aqu, 0) / fr.length;
    add(
      'Aquecimento',
      a <= 9 ? 15 : a <= 13 ? 11 : 5,
      15,
      `Chega a 80 °C em ${Math.round(a)} min.` + (a > 13 ? ' Lento: o termostato pode estar abrindo cedo.' : ''),
      'diagnostico/testes',
    );
  }
  const br = passado('batRep', [])[0];
  if (br && Date.now() - br.d < 14 * 864e5) {
    const n = notaBat(br.v);
    add(
      'Bateria parada',
      n.st === 'ok' ? 10 : n.st === 'av' ? 6 : 2,
      10,
      `${fx(br.v, 2)} V antes da partida.`,
      'carro/bateria',
    );
  }
  const ag = le('agua'),
    rd = le('agR');
  if (caboAtual() && ag != null && rd != null) {
    if (ag >= 100 && rd < 45)
      add(
        'Radiador',
        3,
        10,
        `Motor a ${Math.round(ag)} °C e água voltando a ${Math.round(rd)} °C: pode ser termostato fechado ou radiador entupido.`,
      );
    else if (ag < 80 && rd > ag - 8 && (le('v') || 0) > 20)
      add(
        'Radiador',
        5,
        10,
        'Água do radiador quase igual à do motor ainda frio: o termostato pode estar preso aberto.',
      );
    else if (ag >= 85) add('Radiador', 10, 10, `Motor a ${Math.round(ag)} °C, radiador a ${Math.round(rd)} °C.`);
  }
  const tot = it.reduce((s, x) => s + x.max, 0),
    pts = it.reduce((s, x) => s + x.p, 0),
    pior = it.slice().sort((x, y) => x.p / x.max - y.p / y.max)[0];
  const teto = dtc && dtc.c && dtc.c.length ? (dtc.mil ? 69 : 79) : null; /* falha gravada nunca fica verde */
  return { nota: tot >= 30 ? Math.min(teto ?? 100, Math.round((pts / tot) * 100)) : null, it, pior, teto };
}
export const corNota = n => (n == null ? '' : n >= 80 ? 'ok' : n >= 60 ? 'av' : 'al');
