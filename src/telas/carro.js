/* Aba Carro: autonomia, viagens, abastecimentos, manutenção e bateria parada. */
import { $, fx, esc, milhar, real, quando, dura, dia, sinal, enviaArquivo } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { aj, ler, salvaAj, EH_E46, PERFIL } from '../nucleo/armazem.js';
import {
  bordo,
  resumoAtual,
  custo,
  apagaViagem,
  consumoReal,
  abastece,
  apagaAbast,
  revisoes,
} from '../carro/viagem.js';
import { odometro, acertaOdometro } from '../carro/motor.js';
import { medida } from '../carro/consumo.js';
import { notaBat } from '../carro/vigias.js';
import { tela, volta as sobe, abre } from './rotas.js';
import {
  acao,
  botao,
  linha,
  lista,
  secao,
  campo,
  numero,
  segs,
  vazio,
  diz,
  folha,
  fechaFolha,
  confirma,
  mudaAj,
} from './ui.js';
import { traca, limites } from './grafico.js';

const num = (t, v, u = '') => `<div><small>${t}</small><b>${v}${u ? ` <em>${u}</em>` : ''}</b></div>`;
export const nums = L => {
  const n = L.filter(Boolean);
  return `<div class="nums n${n.length}">${n.map(x => num(...x)).join('')}</div>`;
};
const corte = f => (f == null ? '' : f <= 0.08 ? 'al' : f <= 0.18 ? 'av' : '');

/* ---------- tela principal ---------- */
function resumo() {
  const b = bordo(),
    a = resumoAtual(),
    f = b.resta != null ? b.resta / b.tq : null;
  const topo =
    b.aut != null
      ? `<div class="heroi"><div class="gd">${milhar(b.aut)}<small>km de autonomia</small></div>${segs(f, corte(f))}<p>Cerca de <b>${fx(b.resta)} de ${fx(b.tq)} litros</b>, fazendo ${fx(b.kml, 1)} km/l.</p></div>`
      : `<div class="heroi"><h2>Autonomia</h2>${segs(0)}<p>${b.resta == null ? 'Registre um abastecimento com o tanque cheio. A partir dele o app calcula quanto falta para acabar.' : 'Falta rodar alguns quilômetros com o carro conectado para saber o consumo.'}</p></div>`;
  const agora = a
    ? secao(
        'Viagem de agora',
        nums([
          ['Distância', fx(a.dist, 1), 'km'],
          ['Tempo', dura(a.dur)],
          ['Consumo', fx(a.kml, 1), 'km/l'],
          custo(a) != null && ['Combustível', real(custo(a))],
        ]),
      )
    : '';
  const m = b.mes,
    mes = m.n
      ? secao(
          'Este mês',
          nums([
            ['Rodados', milhar(m.km), 'km'],
            m.kml && ['Média', fx(m.kml, 1), 'km/l'],
            m.L > 0.2 && ['Combustível', fx(m.L), 'litros'],
            m.custo != null && ['Gasto', real(m.custo)],
          ]),
        )
      : '';
  return { topo, agora, mes };
}
tela('carro', {
  titulo: () => (EH_E46 ? 'BMW E46 323i' : PERFIL),
  html: () => {
    const r = resumo(),
      vs = ler('viagens', []),
      cr = consumoReal(),
      rv = revisoes(),
      p = rv.find(m => m.falta != null),
      bt = ler('batRep', [])[0],
      nb = bt && notaBat(bt.v),
      md = medida();
    return `<div id="cTopo">${r.topo}</div><div class="bts">${botao('Abasteci', 'abasteci', { tipo: 'pri', i: 'bomba' })}</div><div id="cAgora">${r.agora}</div>${r.mes}${secao(
      '',
      lista([
        linha({
          t: 'Consumo',
          ir: 'carro/consumo',
          v: md.km >= 0.3 && md.l > 0.01 ? fx(md.km / md.l, 1) + ' km/l' : 'medir',
        }),
        linha({ t: 'Viagens', ir: 'carro/viagens', v: vs.length ? String(vs.length) : 'nenhuma' }),
        linha({
          t: 'Abastecimentos',
          ir: 'carro/abastecimentos',
          v: cr.length
            ? fx(cr[cr.length - 1].kml, 1) + ' km/l'
            : ler('abast', []).length
              ? String(ler('abast', []).length)
              : 'nenhum',
        }),
        linha({
          t: 'Manutenção',
          ir: 'carro/manutencao',
          st: p ? p.st : null,
          v:
            odometro() == null
              ? 'informe o hodômetro'
              : !p
                ? 'sem datas'
                : p.falta < 0
                  ? 'vencida'
                  : `em ${milhar(p.falta)} km`,
        }),
        linha({
          t: 'Bateria parada',
          ir: 'carro/bateria',
          st: nb ? nb.st : null,
          v: bt ? fx(bt.v, 2) + ' V' : 'sem medição',
        }),
      ]),
    )}`;
  },
  depois: () => {
    let n = 0;
    return ouve('segundo', () => {
      if (++n % 2) return;
      const r = resumo(),
        a = $('#cAgora'),
        t = $('#cTopo');
      if (a && a.innerHTML !== r.agora) a.innerHTML = r.agora;
      if (t && n % 10 === 0) t.innerHTML = r.topo;
    });
  },
});

/* ---------- viagens ---------- */
tela('carro/viagens', {
  titulo: 'Viagens',
  html: () => {
    const v = ler('viagens', []);
    if (!v.length)
      return vazio(
        'Nenhuma viagem ainda',
        'Cada viagem é guardada sozinha: começa quando o motor liga e termina quando ele desliga.',
      );
    const km = v.reduce((s, x) => s + x.dist, 0),
      L = v.reduce((s, x) => s + (x.litros || 0), 0);
    return `${nums([['Total', milhar(km), 'km'], L > 1 && ['Média', fx(km / L, 1), 'km/l'], ['Maior', fx(Math.max(...v.map(x => x.dist)), 1), 'km']])}${lista(v.map(x => linha({ t: quando(x.d), d: `${fx(x.dist, 1)} km em ${dura(x.dur)}`, v: x.kml ? fx(x.kml, 1) + ' km/l' : '', ir: 'carro/viagem/' + x.d })))}<div class="bts">${botao('Exportar planilha', 'csvViagens', { i: 'envia' })}</div>`;
  },
});
tela('carro/viagem', {
  titulo: d => (ler('viagens', []).find(v => String(v.d) === d) ? quando(+d) : 'Viagem'),
  html: d => {
    const v = ler('viagens', []).find(x => String(x.d) === d);
    if (!v) return vazio('Viagem apagada', 'Ela não está mais neste aparelho.');
    const c = custo(v),
      pq = v.dist > 0.1 && v.tmov > 5 ? v.dist / (v.tmov / 3600) : null,
      u = v.uso || [],
      porGiro = Array.from({ length: 7 }, (_, i) => u.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)),
      tot = porGiro.reduce((a, b) => a + b, 0),
      mx = Math.max(...porGiro);
    const mist = [
      [1, v.lt1],
      [2, v.lt2],
    ].filter(x => x[1] != null);
    return `${nums([['Distância', fx(v.dist, 1), 'km'], ['Tempo', dura(v.dur)], v.kml && ['Consumo', fx(v.kml, 1), 'km/l'], c != null && ['Combustível', real(c)], pq && ['Média andando', fx(pq), 'km/h'], ['Velocidade máxima', fx(v.vmax), 'km/h'], ['Rotação máxima', milhar(v.rmax), 'rpm'], v.litros > 0.05 && ['Gasto', fx(v.litros, 1), 'litros']])}
      ${tot > 60 ? secao('Tempo em cada rotação', `<div class="bars">${porGiro.map((s, i) => `<div><span>${i ? i + ' mil' : 'até mil'}</span><i style="width:${((s / mx) * 100).toFixed(1)}%"></i><b>${s / tot >= 0.005 ? fx((s / tot) * 100) + '%' : ''}</b></div>`).join('')}</div>`) : ''}
      ${secao('Motor', lista([v.aqu != null ? linha({ t: 'Aquecimento', d: 'Tempo até 80 °C', v: fx(v.aqu) + ' min', st: v.aqu > 13 ? 'av' : 'ok' }) : '', ...mist.map(([n, x]) => linha({ t: `Correção longa, banco ${n}`, d: 'Normal: de −10 a +10%', v: sinal(x, 1) + '%', st: Math.abs(x) > 10 ? 'av' : 'ok' })), linha({ t: 'Avisos na viagem', v: String(v.avisos || 0), st: v.avisos ? 'av' : 'ok' })]))}
      <div class="bts">${botao('Apagar viagem', 'apagaViagem', { tipo: 'txt', dado: d })}</div>`;
  },
});

/* ---------- abastecimentos ---------- */
tela('carro/abastecimentos', {
  titulo: 'Abastecimentos',
  html: () => {
    const L = ler('abast', [])
        .slice()
        .sort((a, b) => b.d - a.d),
      cr = consumoReal(),
      de = new Map(cr.map(x => [x.ate, x.kml]));
    if (!L.length)
      return vazio(
        'Nenhum abastecimento',
        'Com dois tanques cheios o app mostra o consumo real do carro, mais confiável que o calculado.',
        `<div class="bts">${botao('Abasteci', 'abasteci', { tipo: 'pri', i: 'bomba' })}</div>`,
      );
    const u = cr[cr.length - 1],
      pts = cr.map((x, i) => [i, x.kml]);
    return `${u ? `<div class="heroi"><div class="gd">${fx(u.kml, 1)}<small>km/l no último tanque</small></div><p>Medido de ${milhar(u.de)} a ${milhar(u.ate)} km, entre dois tanques cheios.</p></div>${pts.length > 2 ? '<canvas class="gf" id="gAb" style="height:150px"></canvas>' : ''}` : '<p class="ds">O consumo real aparece no segundo tanque cheio.</p>'}
      <div class="bts">${botao('Abasteci', 'abasteci', { tipo: 'pri', i: 'bomba' })}</div>${secao('Histórico', lista(L.map(a => linha({ t: `${fx(a.l, 1)} litros${a.p ? ', ' + real(a.l * a.p) : ''}`, d: `${dia(a.d)}, ${milhar(a.km)} km${a.cheio ? ', tanque cheio' : ''}`, v: de.has(a.km) ? fx(de.get(a.km), 1) + ' km/l' : '', ac: 'verAbast', dado: String(a.d) }))))}`;
  },
  depois: () => {
    const c = $('#gAb');
    if (!c) return null;
    const p = consumoReal().map((x, i) => [i, x.kml]),
      f = () =>
        traca(c, {
          series: [{ p, pontos: 1 }],
          x: [0, p.length - 1],
          y: limites(p, { minimo: 2 }),
          rx: () => '',
          ry: v => fx(v),
          nx: 1,
        });
    f();
    return ouve('ajustes', f);
  },
});
acao({
  abasteci() {
    const o = odometro();
    folha(
      'Abasteci',
      `<div class="dois">${campo('abL', 'Litros', { tipo: 'num', dica: '45,2' })}${campo('abP', 'Preço por litro', { tipo: 'num', v: aj.preco ? fx(aj.preco, 2) : '', dica: '6,19' })}</div>${campo('abK', 'Hodômetro agora, em km', { tipo: 'num', v: o != null ? Math.round(o) : '', dica: '213400' })}<button class="ln" role="switch" aria-checked="true" id="abC" data-ac="viraChave"><span class="lt"><b>Enchi o tanque</b><small>Precisa para calcular autonomia e consumo real</small></span><i class="cv"></i></button><div class="bts">${botao('Salvar', 'salvaAbast', { tipo: 'pri' })}</div>`,
    );
  },
  viraChave(e) {
    e.setAttribute('aria-checked', e.getAttribute('aria-checked') !== 'true');
  },
  salvaAbast() {
    const l = numero('abL'),
      p = numero('abP'),
      km = numero('abK');
    if (!l || l <= 0 || l > 120) {
      diz('Escreva quantos litros entraram.');
      $('#abL').focus();
      return;
    }
    if (!km) {
      diz('Escreva a quilometragem do painel do carro.');
      $('#abK').focus();
      return;
    }
    const ult = Math.max(0, ...ler('abast', []).map(a => a.km));
    if (km < ult) {
      diz(`O último abastecimento foi em ${milhar(ult)} km. Confira o hodômetro.`, 5000);
      return;
    }
    abastece({ l, p: p || null, km, cheio: $('#abC').getAttribute('aria-checked') === 'true' });
    acertaOdometro(km);
    salvaAj();
    fechaFolha();
    diz('Abastecimento salvo.');
    abre();
  },
  async verAbast(e, d) {
    const a = ler('abast', []).find(x => String(x.d) === d);
    if (
      a &&
      (await confirma(
        'Apagar abastecimento?',
        `${fx(a.l, 1)} litros em ${quando(a.d)}, com ${milhar(a.km)} km.`,
        'Apagar',
      ))
    ) {
      apagaAbast(a.d);
      abre();
      diz('Abastecimento apagado.');
    }
  },
  async apagaViagem(e, d) {
    if (await confirma('Apagar esta viagem?', 'Ela sai do histórico e da média do mês.', 'Apagar')) {
      apagaViagem(+d);
      sobe();
      diz('Viagem apagada.');
    }
  },
  async csvViagens() {
    const n = x => (x == null ? '' : String(x).replace('.', ',')),
      L = ler('viagens', []).map(v =>
        [
          new Date(v.d).toLocaleString('pt-BR'),
          n(v.dist.toFixed(2)),
          n((v.dur / 60).toFixed(1)),
          n(Math.round(v.vmax)),
          n(Math.round(v.rmax)),
          n(v.litros ? v.litros.toFixed(2) : ''),
          n(v.kml ? v.kml.toFixed(1) : ''),
          n(custo(v) != null ? custo(v).toFixed(2) : ''),
        ].join(';'),
      );
    await enviaArquivo(
      'azure-viagens.csv',
      '\ufeffData;Distância (km);Tempo (min);Velocidade máxima (km/h);Rotação máxima (rpm);Litros;km/l;Custo (R$)\n' +
        L.join('\n'),
      'text/csv',
      'Viagens',
    );
  },
});

/* ---------- manutenção ---------- */
const textoRev = m =>
  m.falta == null ? 'sem data' : m.falta < 0 ? `venceu há ${milhar(-m.falta)} km` : `faltam ${milhar(m.falta)} km`;
tela('carro/manutencao', {
  titulo: 'Manutenção',
  html: () => {
    const o = odometro(),
      rv = revisoes();
    return `${lista([linha({ t: 'Hodômetro', d: o == null ? 'Necessário para contar as revisões' : 'Soma sozinho com o carro conectado', v: o == null ? 'informar' : milhar(o) + ' km', ac: 'mudaOdo' })])}
      ${secao('Revisões', lista(rv.map(m => `<button class="ln rv" data-ac="verRev" data-d="${m.idx}"><span class="lt"><b>${esc(m.n)}</b><small>A cada ${milhar(m.i)} km${m.u != null ? `, última em ${milhar(m.u)}` : ''}</small>${m.falta != null ? segs(Math.max(0, m.falta) / m.i, m.st === 'ok' ? '' : m.st, 20).replace('sgs', 'sgs fino') : ''}</span><span class="lv${m.st === 'al' ? ' al-t' : m.st === 'av' ? ' av-t' : m.falta == null ? ' mut' : ''}">${textoRev(m)}</span></button>`)))}
      <div class="bts">${botao('Nova revisão', 'novaRev', { i: 'mais' })}</div>`;
  },
});
const refaz = () => {
  salvaAj();
  fechaFolha();
  mudaAj('manut', aj.manut);
  abre();
};
acao({
  mudaOdo() {
    const o = odometro();
    folha(
      'Hodômetro',
      `${campo('odK', 'Quilometragem do painel do carro', { tipo: 'num', v: o != null ? Math.round(o) : '', dica: '213400' })}<div class="bts">${botao('Salvar', 'salvaOdo', { tipo: 'pri' })}</div>`,
    );
  },
  salvaOdo() {
    const k = numero('odK');
    if (!k || k < 1) {
      diz('Escreva a quilometragem.');
      return;
    }
    acertaOdometro(k);
    refaz();
    diz('Hodômetro acertado.');
  },
  verRev(e, d) {
    const m = aj.manut[+d];
    if (!m) return;
    const o = odometro();
    folha(
      esc(m.n),
      `<div class="bts" style="margin:0 0 8px">${botao(o != null ? `Fiz agora, em ${milhar(o)} km` : 'Informe o hodômetro primeiro', o != null ? 'fizRev' : 'mudaOdo', { tipo: 'pri', dado: d, i: 'certo' })}</div><div class="dois">${campo('rvU', 'Última vez, em km', { tipo: 'num', v: m.u ?? '' })}${campo('rvI', 'Repetir a cada, em km', { tipo: 'num', v: m.i })}</div>${campo('rvN', 'Nome', { v: m.n, max: 60 })}<div class="bts">${botao('Salvar', 'salvaRev', { dado: d })}${botao('Apagar', 'apagaRev', { tipo: 'txt', dado: d })}</div>`,
    );
  },
  novaRev() {
    folha(
      'Nova revisão',
      `${campo('rvN', 'O que é', { dica: 'Buchas da suspensão', max: 60 })}<div class="dois">${campo('rvI', 'Repetir a cada, em km', { tipo: 'num', dica: '40000' })}${campo('rvU', 'Última vez, em km', { tipo: 'num' })}</div><div class="bts">${botao('Salvar', 'salvaRev', { tipo: 'pri', dado: 'nova' })}</div>`,
    );
  },
  fizRev(e, d) {
    aj.manut[+d].u = Math.round(odometro());
    refaz();
    diz('Revisão registrada.');
  },
  salvaRev(e, d) {
    const n = $('#rvN').value.trim(),
      i = numero('rvI'),
      u = numero('rvU');
    if (!n) {
      diz('Escreva o nome da revisão.');
      return;
    }
    if (!i || i < 100) {
      diz('Escreva de quantos em quantos km ela se repete.');
      return;
    }
    if (d === 'nova') aj.manut.push({ n, i, u });
    else Object.assign(aj.manut[+d], { n, i, u });
    refaz();
    diz('Revisão salva.');
  },
  async apagaRev(e, d) {
    const m = aj.manut[+d];
    if (m && (await confirma(`Apagar “${esc(m.n)}”?`, 'A revisão sai da lista.', 'Apagar'))) {
      aj.manut.splice(+d, 1);
      refaz();
    }
  },
});

/* ---------- bateria parada ---------- */
tela('carro/bateria', {
  titulo: 'Bateria parada',
  html: () => {
    const L = ler('batRep', []),
      b = L[0];
    const tx =
        '<p class="ds">Toda vez que você conecta com o motor desligado, o app mede a tensão antes da partida. Acima de 12,4 V a bateria está bem carregada; abaixo de 12,1 V pode faltar força para ligar.</p>',
      bt = `<div class="bts">${botao('Teste de bateria', null, { ir: 'diagnostico/teste/pt' })}</div>`;
    if (!b)
      return vazio(
        'Nenhuma medição ainda',
        'Conecte com a ignição ligada e o motor desligado. O app mede a tensão antes da partida e guarda aqui.',
        bt,
      );
    const n = notaBat(b.v);
    return `<div class="heroi"><div class="gd">${fx(b.v, 2)}<small>V, ${quando(b.d)}</small></div>${segs((b.v - 11.4) / 1.4, n.st)}<p><b>${n.t}.</b></p></div>${L.length > 2 ? '<canvas class="gf" id="gBa" style="height:170px"></canvas>' : ''}${tx}${bt}${secao('Medições', lista(L.slice(0, 20).map(x => linha({ t: quando(x.d), v: fx(x.v, 2) + ' V', st: notaBat(x.v).st }))))}`;
  },
  depois: () => {
    const c = $('#gBa');
    if (!c) return null;
    const p = ler('batRep', [])
      .slice(0, 30)
      .map(x => [x.d, x.v])
      .reverse();
    const f = () =>
      traca(c, {
        series: [{ p, pontos: p.length < 16 }],
        x: [p[0][0], p[p.length - 1][0]],
        y: limites(p, { minimo: 1, faixa: { lo: 12, hi: 12.6 } }),
        limite: { v: 12.1, n: 'mínimo bom, 12,1 V' },
        rx: v => dia(v),
        ry: v => fx(v, 1),
        nx: 3,
      });
    f();
    return ouve('ajustes', f);
  },
});

/* ---------- fim da viagem ---------- */
ouve('viagem', v => {
  if (v && !v.demo)
    diz(
      `Viagem de ${fx(v.dist, 1)} km em ${dura(v.dur)}.`,
      9000,
      botao('Ver', null, { ir: 'carro/viagem/' + v.d, tipo: 'txt' }),
    );
});
