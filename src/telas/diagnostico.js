/* Aba Diagnóstico: nota do motor, códigos, leituras, testes, gravações e relatório. */
import {
  $,
  fx,
  esc,
  quando,
  maiuscula,
  milhar,
  hora,
  cronometro,
  dura,
  enviaArquivo,
  copiaTexto,
} from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { ler, gravacoes, EH_E46, DE_FABRICA, F30 } from '../nucleo/armazem.js';
import { le, nivel, ligado, normalAgora, foraDoNormal, existe, situacao, con, ehDemo } from '../nucleo/estado.js';
import { CANAIS, ORDEM, SITUACAO } from '../carro/canais.js';
import { origem } from '../carro/origem.js';
import { saude, corNota } from '../carro/saude.js';
import { passado } from '../carro/guardian.js';
import { avisos, limpaAvisos } from '../carro/vigias.js';
import { leCodigos, apagaCodigos, lePrograma, leFoto, leTanque, descreve, dica } from '../carro/falhas.js';
import { TESTES, ultimoTeste, termo, comecaTermo, paraTermo } from '../carro/testes.js';
import { INTERRUPTORES, interruptor, coleta, descobre } from '../carro/coleta.js';
import { relatorioTexto, relatorioHtml, resumoMaple } from '../carro/relatorio.js';
import { caboAtual, elmAtual, ligaVgate, ligaCabo } from '../carro/conexao.js';
import { temCabo } from '../carro/ds2.js';
import { gravando, tempoGravado } from '../carro/gravador.js';
import { afer, comecaAfer, paraAfer } from '../carro/gps.js';
import { ehAutomatico } from '../carro/motor.js';
import { tela, volta as sobe, ir, abre, atual } from './rotas.js';
import {
  acao,
  botao,
  pedeCarro,
  linha,
  lista,
  secao,
  segs,
  vazio,
  diz,
  confirma,
  chave,
  opcoes,
  folha,
  fechaFolha,
} from './ui.js';
import { traca, limites, sobDedo, maisPerto } from './grafico.js';
import { roda } from './testar.js';
import { cartao } from './guardian.js';
import { reve } from './painel/index.js';

export const itens = L => lista(L.map(x => linha({ t: esc(x.t), d: x.d ? esc(x.d) : '', st: x.nv || '' })));

/* ---------- tela principal ---------- */
function listaAvisos() {
  return avisos.length
    ? secao(
        'Avisos',
        `${lista(avisos.slice(0, 8).map(a => `<div class="ln alto"><i class="pt ${a.nv}"></i><span class="lt"><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small>${a.g ? `<button class="mini" data-ir="diagnostico/gravacao/${a.g}">Ver antes e depois</button>` : ''}</span><span class="lv mut">${hora(a.d)}</span></div>`))}<div class="bts">${botao('Limpar avisos', 'limpaAvisos', { tipo: 'txt' })}</div>`,
      )
    : '';
}
const fora = () => ORDEM.filter(k => le(k) != null && (nivel(k) || foraDoNormal(k)));
tela('diagnostico', {
  titulo: 'Diagnóstico',
  html: () => {
    const c = passado('ultDtc'),
      n = c && c.c ? c.c.length : null,
      f = fora().length,
      s = saude(),
      t = Object.keys(TESTES)
        .map(ultimoTeste)
        .filter(Boolean)
        .sort((a, b) => b.d - a.d)[0];
    return `<div id="dTopo">${cartao()}</div><div id="dAv">${listaAvisos()}</div>${secao(
      '',
      lista([
        linha({
          i: 'motor',
          t: 'Códigos de falha',
          ir: 'diagnostico/codigos',
          v: n == null ? 'não lidos' : n ? (n > 1 ? n + ' gravados' : c.c[0]) : 'nenhum',
        }),
        linha({
          i: 'giro',
          t: 'Leituras',
          ir: 'diagnostico/leituras',
          v: `<span id="dFora">${!ligado() ? '' : f ? f + ' fora do normal' : 'tudo normal'}</span>`,
        }),
        linha({
          i: 'certo',
          t: 'Testes guiados',
          ir: 'diagnostico/testes',
          v: t ? quando(t.d).split(',')[0] : 'nenhum',
        }),
        linha({
          i: 'desempenho',
          t: 'Saúde do motor',
          ir: 'diagnostico/nota',
          v: s.nota == null ? 'sem nota' : `${s.nota} de 100`,
        }),
        linha({ i: 'gravar', t: 'Gravações', ir: 'diagnostico/gravacoes' }),
        F30 ? '' : linha({ i: 'cabo', t: 'Cabo K+DCAN', ir: 'diagnostico/cabo', v: caboAtual() ? 'conectado' : '' }),
        linha({ i: 'envia', t: 'Relatório para o mecânico', ir: 'diagnostico/relatorio' }),
      ]),
    )}`;
  },
  depois: () => {
    let n = 0,
      ant = '';
    const a = ouve('aviso', () => {
        const e = $('#dAv');
        if (e) e.innerHTML = listaAvisos();
      }),
      b = ouve('segundo', () => {
        const e = $('#dFora'),
          f = fora().length;
        if (e) e.textContent = !ligado() ? '' : f ? f + ' fora do normal' : 'tudo normal';
        const t = $('#dTopo'),
          h = t && ++n % 2 === 0 ? cartao() : null;
        if (h && h !== ant) t.innerHTML = ant = h;
      });
    return () => {
      a();
      b();
    };
  },
});
tela('diagnostico/nota', {
  titulo: 'Saúde do motor',
  html: () => {
    const s = saude();
    if (s.nota == null)
      return vazio(
        'Ainda sem nota',
        'Leia os códigos de falha e faça o check-up do motor.',
        `<div class="bts">${botao('Ler códigos', null, { ir: 'diagnostico/codigos', tipo: 'pri' })}</div>`,
      );
    return `<div class="heroi"><div class="gd">${s.nota}<small>de 100</small></div>${segs(s.nota / 100, corNota(s.nota))}</div>${lista(
      s.it.map(x => {
        const f = x.p / x.max,
          st = f >= 0.8 ? 'ok' : f >= 0.5 ? 'av' : 'al';
        return `<button class="ln rv" data-ir="${x.ir}"><span class="lt"><b>${x.n}</b><small>${esc(x.tx)}</small>${segs(f, st, 20).replace('sgs', 'sgs fino')}</span><span class="lv">${Math.round(x.p)}<span class="mut"> de ${x.max}</span></span></button>`;
      }),
    )}<p class="ds" style="margin-top:16px">${s.teto ? `Com código gravado a nota não passa de ${s.teto}. ` : ''}Ela junta o que o app mediu e não substitui o scanner da oficina.</p>`;
  },
});

/* ---------- códigos ---------- */
let lendo = '',
  erroC = '',
  foto = null,
  pront = null;
function corpoCodigos() {
  const u = ler('ultDtc'),
    R = ehDemo() || caboAtual() ? ultDemo : u;
  let h = '';
  if (erroC) h += `<p class="msg al">${esc(erroC)}</p>`;
  if (lendo) return h + `<p class="ds">${lendo}</p>`;
  if (R && R.cabo)
    h += secao(
      R.n ? `${R.n} ${R.n > 1 ? 'falhas gravadas' : 'falha gravada'}` : 'Nenhuma falha gravada',
      R.n
        ? lista(R.cabo.map(x => linha({ t: 'Código BMW ' + x.cod, d: 'Dados: ' + x.cru, st: 'av' }))) +
            '<p class="ds" style="margin-top:12px">Pelo cabo a central usa a numeração da BMW. Pelo Vgate os códigos vêm com descrição; no INPA eles também aparecem por extenso.</p>'
        : '<p class="ds">A central confirmou que a memória de falhas está vazia.</p>',
    );
  else if (R && R.c) {
    const um = (c, st, q) =>
      `<div class="ln alto"><i class="pt ${st}"></i><span class="lt"><b><strong>${c}</strong> ${esc(descreve(c))}</b>${(R.cambio || []).includes(c) ? '<small>Gravado no câmbio.</small>' : ''}${dica(c) && DE_FABRICA ? `<small>${esc(dica(c))}</small>` : ''}${q ? `<small>${q}</small>` : ''}</span></div>`;
    h += secao(
      R.c.length ? (R.c.length > 1 ? R.c.length + ' códigos gravados' : 'Um código gravado') : 'Nenhum código gravado',
      (R.c.length ? lista(R.c.map(c => um(c, 'al'))) : '') +
        `<p class="ds" style="margin-top:10px">Lido ${quando(R.d)}. Luz de injeção ${R.mil == null ? 'sem informação' : R.mil ? 'acesa' : 'apagada'}.</p>`,
    );
    if ((R.pend || []).length)
      h += secao(
        'Pendentes',
        lista(R.pend.map(c => um(c, 'av'))),
        'Aconteceram uma vez. Se repetirem, viram código gravado.',
      );
  }
  return h;
}
let ultDemo = null;
function outrasFalhas() {
  const f = foto || ler('ultFreeze'),
    p = pront || ler('ultPront');
  return secao(
    'Mais da central',
    lista([
      linha({
        t: 'Foto da falha',
        d:
          f && f.cod
            ? `${f.cod}: ${f.vals
                .slice(0, 4)
                .map(v => `${v[0].toLowerCase()} ${v[2]} ${v[1]}`)
                .join(', ')}`
            : f && f.vazio
              ? 'Nenhuma guardada.'
              : 'Como o motor estava quando a falha acendeu a luz',
        ac: 'leFoto',
        v: f && f.d ? quando(f.d).split(',')[0] : 'ler',
      }),
      linha({
        t: 'Autotestes de emissão',
        d:
          p && p.lin
            ? p.lin.filter(x => !x[1]).length
              ? 'Faltam: ' +
                p.lin
                  .filter(x => !x[1])
                  .map(x => x[0].toLowerCase())
                  .join(', ')
              : 'Todos concluídos'
            : 'Mostra o que a central já conferiu desde a última limpeza',
        ac: 'lePront',
        v: p && p.d ? quando(p.d).split(',')[0] : 'ler',
      }),
    ]),
  );
}
tela('diagnostico/codigos', {
  titulo: 'Códigos de falha',
  html: () =>
    `<div id="cod">${corpoCodigos()}</div><div class="bts" id="codB"></div>${caboAtual() ? '' : `<div id="codM">${outrasFalhas()}</div>`}`,
  depois: () => {
    erroC = '';
    pintaCod();
    const a = ouve('conexao', pintaCod),
      b = ouve('codigos', () => {
        if (!lendo) pintaCod();
      });
    return () => {
      a();
      b();
    };
  },
  sai: () => {
    foto = pront = null;
    erroC = '';
  },
});
function pintaCod() {
  const e = $('#cod');
  if (!e) return;
  e.innerHTML = corpoCodigos();
  const on = ligado() && con.fonte !== 'replay',
    R = ehDemo() || caboAtual() ? ultDemo : ler('ultDtc'),
    tem = R && ((R.c || []).length || (R.pend || []).length || R.n);
  $('#codB').innerHTML = on
    ? botao(lendo ? 'Lendo' : 'Ler códigos', 'leCod', { tipo: 'pri', off: !!lendo }) +
      (tem && !lendo ? botao('Apagar da central', 'apagaCod') : '')
    : pedeCarro();
  const m = $('#codM');
  if (m) m.innerHTML = outrasFalhas();
}
acao({
  vaiConectar() {
    ir('painel');
    ligaVgate();
  },
  limpaAvisos() {
    limpaAvisos();
  },
  async leCod() {
    lendo = 'Perguntando à central do motor. Leva uns 10 segundos.';
    erroC = '';
    pintaCod();
    const R = await leCodigos();
    lendo = '';
    if (R.erro) erroC = R.erro;
    else ultDemo = R;
    pintaCod();
  },
  async apagaCod() {
    if (
      !(await confirma(
        'Apagar os códigos?',
        'A luz de injeção apaga, mas o defeito continua: se a causa não foi corrigida, o código volta. A central também recomeça os autotestes de emissão. Faça com o motor desligado e a ignição ligada.',
        'Apagar',
      ))
    )
      return;
    lendo = 'Apagando.';
    pintaCod();
    const ok = await apagaCodigos();
    lendo = '';
    if (ok) {
      diz('Códigos apagados.');
      const R = await leCodigos();
      if (R.erro) erroC = R.erro;
      else ultDemo = R;
    } else erroC = 'A central não confirmou a limpeza. Tente com o motor desligado e a ignição ligada.';
    pintaCod();
  },
  async leFoto() {
    if (!ligado()) {
      diz('Conecte o carro para ler.');
      return;
    }
    diz('Lendo a foto da falha.', 9000);
    const R = await leFoto();
    if (R.erro) {
      diz(R.erro, 5000);
      return;
    }
    foto = R;
    diz(R.vazio ? 'Nenhuma foto guardada na central.' : 'Foto da falha lida.');
    pintaCod();
  },
  async lePront() {
    if (!ligado()) {
      diz('Conecte o carro para ler.');
      return;
    }
    diz('Lendo os autotestes.', 9000);
    const R = await lePrograma();
    if (R.erro) {
      diz(R.erro, 5000);
      return;
    }
    pront = R;
    diz('Autotestes lidos.');
    pintaCod();
  },
});

/* ---------- leituras ---------- */
/* leituras do carro de um lado, contas do app do outro, e o que não existe com o motivo */
const canaisDe = (...ts) => ORDEM.filter(k => (!CANAIS[k].raro || existe(k)) && ts.includes(origem(k).t));
const linhaL = k => {
  const c = CANAIS[k],
    o = origem(k);
  return `<button class="ln lei" data-ac="detalhe" data-d="${k}" data-k="${k}"><i class="pt"></i><span class="lt"><b>${c.n}</b>${o.t === 'calc' || o.t === 'est' ? `<em class="og ${o.t}">${o.n}</em>` : ''}<small></small></span><span class="lv"><b>—</b> ${c.u}</span></button>`;
};
function gruposL() {
  const g = (t, L, s) => (L.length ? secao(t, `<div class="lista">${L.map(linhaL).join('')}</div>`, s) : ''),
    falta = canaisDe('nao');
  return `${g(con.fonte === 'demo' ? 'Simuladas' : 'Lidas do carro', canaisDe('real', 'sim'))}${g('Contas do app', canaisDe('calc', 'est'), 'Calculado usa só leituras reais. Estimado depende de um valor suposto.')}${falta.length ? secao('Indisponíveis agora', lista(falta.map(k => linha({ t: CANAIS[k].n, d: origem(k).d })))) : ''}`;
}
function pintaL() {
  const t = $('#leiS');
  if (!t) return;
  t.textContent = ligado()
    ? `Agora: ${SITUACAO[situacao()]}. Toque numa leitura para ver o gráfico e o que é normal.`
    : 'Conecte o carro para comparar com o normal.';
  document.querySelectorAll('.lei').forEach(e => {
    const k = e.dataset.k,
      c = CANAIS[k],
      x = le(k),
      f = foraDoNormal(k),
      nv = nivel(k) || (f ? 'av' : f === false ? 'ok' : ''),
      n = normalAgora(k),
      casas = n && (n.lo % 1 || n.hi % 1) ? 1 : 0;
    e.querySelector('.lv b').textContent = fx(x, c.d);
    e.querySelector('.pt').className = 'pt ' + (x == null ? '' : nv);
    const t = n ? `Normal: ${fx(n.lo, casas)} a ${fx(n.hi, casas)}` : '',
      s = e.querySelector('small');
    if (s.textContent !== t) s.textContent = t;
  });
}
tela('diagnostico/leituras', {
  titulo: 'Leituras',
  html: () => `<p class="ds" id="leiS"></p><div id="leiL">${gruposL()}</div>`,
  depois: () => {
    pintaL();
    let ant = gruposL();
    return ouve('segundo', () => {
      const h = gruposL();
      if (h !== ant) $('#leiL').innerHTML = ant = h;
      pintaL();
    });
  },
});

/* ---------- testes guiados ---------- */
const stTermo = () => {
  const t = ler('ultTermo');
  return t && t.st;
};
tela('diagnostico/testes', {
  titulo: 'Testes guiados',
  html: () =>
    `<p class="ds">A tela e a voz dizem o que fazer. No fim sai o resultado com o que olhar primeiro.</p>${lista([
      ...Object.entries(TESTES).map(([k, t]) => {
        const u = ultimoTeste(k);
        return linha({
          t: t.n,
          d: t.d,
          st: u ? u.nv || '' : '',
          v: u ? quando(u.d).split(',')[0] : '',
          ir: 'diagnostico/teste/' + k,
        });
      }),
      linha({
        t: 'Termostato',
        d: 'Acompanha o aquecimento enquanto você dirige.',
        st: stTermo() || '',
        ir: 'diagnostico/termostato',
      }),
      linha({
        t: 'Velocímetro e GPS',
        d: 'Mostra quanto o velocímetro marca a mais.',
        st: ler('ultAfer') ? 'ok' : '',
        ir: 'diagnostico/velocimetro',
      }),
      linha({
        t: 'Nível do tanque',
        d: 'Vê se o Vgate consegue ler o combustível.',
        st: ler('ultTanque') ? (ler('ultTanque').pct != null ? 'ok' : 'si') : '',
        ir: 'diagnostico/tanque',
      }),
    ])}`,
});
const opT = {};
let resT = {};
tela('diagnostico/teste', {
  titulo: k => (TESTES[k] ? TESTES[k].n : 'Teste'),
  html: k => {
    const t = TESTES[k];
    if (!t) return vazio('Teste não encontrado', 'Volte e escolha outro.');
    const u = resT[k] || ultimoTeste(k),
      on = (ligado() && con.fonte !== 'replay') || (k === 'pt' && con.estado === 'semcarro'),
      off = t.vgate && caboAtual();
    opT[k] = opT[k] || Object.fromEntries((t.op || []).map(o => [o[0], o[3]]));
    return `<p class="ds">${t.d}</p>${secao('Antes de começar', `<ul class="pts">${[...t.antes, ...(ehAutomatico() ? t.antesAuto || [] : [])].map(a => `<li>${a}</li>`).join('')}</ul>`)}${t.op ? secao('O que fazer', lista(t.op.map(([o, n, d]) => `<button class="ln" role="switch" aria-checked="${!!opT[k][o]}" data-ac="opTeste" data-d="${k}|${o}"><span class="lt"><b>${n}</b><small>${d}</small></span><i class="cv"></i></button>`))) : ''}
      <div class="bts" id="tB">${off ? '<p class="ds">Este teste é feito com o Vgate, não com o cabo.</p>' : on ? botao('Começar', 'comecaTeste', { tipo: 'pri', dado: k }) : pedeCarro()}</div>
      ${u ? secao('Resultado, ' + quando(u.d), (u.c ? `<p class="mut">${k === 'tu' ? 'Pressão do turbo por rotação, em bar' : 'Ar por volta do motor, em % do que entra acima de 3.000 rpm'}</p><canvas class="gf" id="vaG"></canvas>` : '') + itens(u.itens) + (u.arquivo ? `<div class="bts">${botao('Enviar arquivo', 'enviaTeste', { i: 'envia', dado: k })}</div>` : '')) : ''}`;
  },
  depois: (e, k) => {
    const u = resT[k] || ultimoTeste(k),
      g = $('#vaG');
    if (g && u && u.c)
      traca(g, {
        series: [{ p: u.c, pontos: 1 }],
        x: [u.c[0][0], u.c[u.c.length - 1][0]],
        ...(k === 'tu'
          ? { y: [Math.min(0, ...u.c.map(p => p[1])), Math.max(...u.c.map(p => p[1])) * 1.15], ry: v => fx(v, 1) }
          : {
              y: [Math.min(60, ...u.c.map(p => p[1])) - 4, 112],
              limite: { v: 86, n: 'mínimo bom, 86%' },
              ry: v => fx(v),
            }),
        rx: v => milhar(v),
      });
    return ouve('conexao', () => {
      if (atual && atual.k === 'diagnostico/teste' && !document.querySelector('#cheia:not([hidden])')) {
        const on = !!$('#tB [data-ac=comecaTeste]');
        if (on !== (ligado() && con.fonte !== 'replay')) abre();
      }
    });
  },
});
acao({
  opTeste(e, d) {
    const [k, o] = d.split('|');
    opT[k][o] = opT[k][o] ? 0 : 1;
    e.setAttribute('aria-checked', !!opT[k][o]);
  },
  async comecaTeste(e, k) {
    const R = await roda(TESTES[k], k, opT[k] || {});
    if (R) {
      resT[k] = R;
      abre();
      requestAnimationFrame(() => {
        const s = [...document.querySelectorAll('.pagina .bloco')].pop();
        if (s) s.scrollIntoView({ block: 'start' });
      });
    }
  },
  async enviaTeste(e, k) {
    const a = resT[k] && resT[k].arquivo;
    if (a) await enviaArquivo(a.nome, a.txt, 'text/plain', 'Teste no carro');
  },
});
tela('diagnostico/termostato', {
  titulo: 'Termostato',
  html: () => {
    const u = ler('ultTermo'),
      a = le('agua');
    return `<p class="ds">Comece com o motor frio e dirija normalmente. O app acompanha a água por até 30 minutos e diz se o aquecimento está normal.</p>${termo.on ? `<div class="heroi"><div class="gd"><span id="teV">${fx(a)}</span><small>°C agora</small></div><p id="teT"></p></div><canvas class="gf" id="teG"></canvas><div class="bts">${botao('Parar', 'paraTermo')}</div>` : `<div class="bts">${ligado() ? botao('Começar', 'comecaTermo', { tipo: 'pri' }) : pedeCarro()}</div>`}${u && !termo.on ? secao('Resultado, ' + quando(u.d), itens([{ nv: u.st, t: u.st === 'ok' ? 'Aquecimento normal' : u.st === 'av' ? 'Vale observar' : 'Termostato suspeito', d: u.tx }]) + (u.pts ? '<canvas class="gf" id="teG"></canvas>' : '')) : ''}`;
  },
  depois: () => {
    const f = () => {
      const c = $('#teG'),
        P = termo.on ? termo.pts : (ler('ultTermo') || {}).pts;
      if (c && P && P.length)
        traca(c, {
          series: [{ p: P, fim: 1 }],
          x: [0, Math.max(5, P[P.length - 1][0])],
          y: [Math.min(20, ...P.map(p => p[1])), 110],
          limite: { v: 80, n: 'quente, 80 °C' },
          rx: v => fx(v) + ' min',
          ry: v => fx(v),
        });
      if (termo.on && $('#teV')) {
        $('#teV').textContent = fx(le('agua'));
        $('#teT').textContent =
          `Rodando há ${dura((Date.now() - termo.t0) / 1000)}. Pode usar o painel: o teste continua sozinho.`;
      }
    };
    f();
    const a = ouve('segundo', f),
      b = ouve('termo', abre);
    return () => {
      a();
      b();
    };
  },
});
tela('diagnostico/velocimetro', {
  titulo: 'Velocímetro e GPS',
  html: () => {
    const u = ler('ultAfer');
    return `<p class="ds">Rode acima de 30 km/h em linha reta por uns 30 segundos, ao ar livre. O app compara o velocímetro com o GPS do celular.</p>${u ? `<div class="heroi"><div class="gd">${fx(Math.abs(u.e), 1)}<small>% ${u.e >= 0 ? 'a mais no velocímetro' : 'a menos no velocímetro'}</small></div><p>Medido ${quando(u.d)}. Velocímetros costumam marcar de 2 a 5% a mais.</p></div>` : ''}${afer.on ? `<p class="ds" id="afT">Medindo.</p>${segs(0).replace('class="sgs ', 'id="afS" class="sgs ')}` : ''}<div class="bts">${afer.on ? botao('Parar', 'paraAfer') : ligado() ? botao('Medir', 'medeVel', { tipo: 'pri' }) : pedeCarro()}</div>${lista([chave('corVel', 'Corrigir a velocidade no painel', 'Usa a última medição. Com o mapa aberto ela se ajusta sozinha.')])}`;
  },
  depois: () =>
    ouve('segundo', () => {
      const e = $('#afT');
      if (e) {
        e.textContent = afer.p.length
          ? `${afer.p.length} de 25 medições boas.`
          : 'Esperando o GPS e velocidade acima de 30 km/h.';
        $('#afS')
          .querySelectorAll('i')
          .forEach((x, i) => {
            x.className = i < (afer.p.length / 25) * 24 ? 'a' : '';
          });
      }
    }),
});
acao({
  comecaTermo() {
    const e = comecaTermo();
    if (e) diz(e, 5000);
    else abre();
  },
  paraTermo() {
    paraTermo();
    abre();
  },
  medeVel() {
    comecaAfer(() => {
      if (atual && atual.k === 'diagnostico/velocimetro') abre();
      diz('Velocímetro medido.');
    });
    abre();
  },
  paraAfer() {
    paraAfer();
    abre();
  },
});

/* ---------- teste do tanque ---------- */
let lendoTq = false;
tela('diagnostico/tanque', {
  titulo: 'Nível do tanque',
  html: () => {
    const u = ler('ultTanque');
    let r = '';
    if (u && u.pct != null)
      r = `<div class="heroi"><div class="gd">${fx(u.pct, 0)}<small>% no tanque</small></div><p>A central do motor informa o nível. Testado ${quando(u.d)}. ${F30 ? 'A autonomia já usa este número.' : 'Dá para colocar o tanque no painel.'}</p></div>`;
    else if (u)
      r = `<div class="heroi"><h2>O Vgate não lê o tanque</h2><p>A central do motor não informa o nível${u.lista === false ? ' (nem aparece na lista do que ela informa)' : ''}. ${F30 ? 'O painel do carro sabe, mas não conta por este caminho. Registre os abastecimentos e o app faz a conta.' : 'Na E46 quem mede o tanque é o painel de instrumentos, e ele só responde pelo cabo K+DCAN.'} Testado ${quando(u.d)}.</p><p class="ds">Resposta: ${esc(u.resp)}</p></div>`;
    return `<p class="ds">Pergunta à central do motor o nível de combustível pelo pedido padrão do OBD (012F). Faça com a ignição ligada e o Vgate conectado. Leva poucos segundos.</p>${r}<div class="bts">${lendoTq ? '<p class="ds">Perguntando.</p>' : elmAtual() ? botao(u ? 'Testar de novo' : 'Testar', 'testaTanque', { tipo: 'pri' }) : pedeCarro()}</div>${EH_E46 ? lista([linha({ t: 'Ler no painel do carro', d: 'O próprio painel mostra os litros, sem cabo.', ir: 'carro/tanque' })]) : ''}`;
  },
});
acao({
  async testaTanque() {
    lendoTq = true;
    abre();
    const R = await leTanque();
    lendoTq = false;
    if (R.erro) diz(R.erro, 5000);
    else diz(R.pct != null ? 'O Vgate lê o tanque.' : 'O Vgate não lê o tanque.');
    if (atual && atual.k === 'diagnostico/tanque') abre();
  },
});

/* ---------- gravações ---------- */
tela('diagnostico/gravacoes', {
  titulo: 'Gravações',
  html: () =>
    `<p class="ds">Grava todas as leituras para ver em gráfico, rever no painel ou abrir em planilha. O botão também fica no canto do painel. Quando um aviso dispara, o app guarda sozinho os 3 minutos antes e o minuto depois.</p><div class="bts" id="gvB"></div><div id="gvL"></div>`,
  depois: () => {
    const b = () => {
      const e = $('#gvB');
      if (e)
        e.innerHTML = gravando
          ? botao(`Parar em ${cronometro(tempoGravado())}`, 'grava', { tipo: 'pri', i: 'parar' })
          : ligado() && con.fonte !== 'replay'
            ? botao('Gravar agora', 'grava', { tipo: 'pri', i: 'gravar' })
            : pedeCarro();
    };
    const l = async () => {
      const L = await gravacoes.lista(),
        e = $('#gvL');
      if (e)
        e.innerHTML = L.length
          ? secao(
              '',
              lista(
                L.map(g =>
                  linha({
                    st: g.auto ? g.auto.nv : null,
                    t: g.auto ? esc(g.auto.titulo) : quando(g.d),
                    d: [
                      g.auto ? quando(+new Date(g.d) + g.auto.t * 1000) : '',
                      dura(g.s),
                      g.km ? fx(g.km, 1) + ' km' : '',
                      g.fonte === 'demo' ? 'demonstração' : '',
                    ]
                      .filter(Boolean)
                      .join(', '),
                    ir: 'diagnostico/gravacao/' + g.id,
                  }),
                ),
              ),
            )
          : '';
    };
    b();
    l();
    const L = [ouve('segundo', b), ouve('gravador', b), ouve('gravou', l), ouve('conexao', b)];
    return () => L.forEach(f => f());
  },
});
let G = null,
  par = null /* a outra gravação, na comparação */,
  porKm = false;
/** Eixo de baixo: segundos, ou quilômetros somados pela velocidade. */
function eixoDe(s) {
  if (!porKm) return s.rows.map(r => r[0]);
  const iv = s.k.indexOf('v') + 1;
  let km = 0,
    ant = null;
  return s.rows.map(r => {
    if (ant && iv) km += ((r[iv] || 0) * Math.min(3, r[0] - ant[0])) / 3600;
    ant = r;
    return km;
  });
}
tela('diagnostico/gravacao', {
  titulo: () => (G ? quando(G.d) : 'Gravação'),
  html: () => '<div id="gv"><p class="ds">Abrindo.</p></div>',
  depois: (t, id) => {
    let vivo = true;
    gravacoes.le(id).then(s => {
      if (!vivo) return;
      G = s;
      mostraG(s, id);
    });
    return () => {
      vivo = false;
      G = par = null;
      porKm = false;
    };
  },
});
function mostraG(s, id) {
  const e = $('#gv');
  if (!e) return;
  if (!s || !s.rows.length) {
    e.innerHTML = vazio('Gravação não encontrada', 'Ela foi apagada ou ficou só na memória da última vez.');
    return;
  }
  $('.topo h1').textContent = s.auto ? s.auto.titulo : quando(s.d);
  const X = eixoDe(s),
    Y = par ? eixoDe(par) : null,
    fim = Math.max(X[X.length - 1], Y ? Y[Y.length - 1] : 0),
    pontos = (g, eixo, k) => {
      const i = g.k.indexOf(k) + 1;
      return i ? g.rows.map((r, j) => [eixo[j], r[i]]).filter(p => p[1] != null) : [];
    },
    ks = s.k.filter(k => CANAIS[k] && s.rows.some(r => r[s.k.indexOf(k) + 1] != null)),
    S = ks.map(k => ({ k, p: pontos(s, X, k), q: par ? pontos(par, Y, k) : [] })),
    aviso = s.auto
      ? X[
          Math.max(
            0,
            s.rows.findIndex(r => r[0] >= s.auto.t),
          )
        ]
      : null,
    onde = x => (porKm ? fx(x, 2) + ' km' : cronometro(x));
  let cur = aviso ?? 0;
  e.innerHTML = `<p class="ds">${s.auto ? `${maiuscula(quando(+new Date(s.d) + s.auto.t * 1000))}. A linha âmbar é o momento do aviso${s.auto.outros && s.auto.outros.length ? '. Depois veio: ' + esc(s.auto.outros.join(', ').toLowerCase()) : ''}` : dura(s.rows[s.rows.length - 1][0]) + (s.km ? ', ' + fx(s.km, 1) + ' km' : '')}. Passe o dedo nos gráficos para ver os valores no mesmo instante.</p><div class="bts" style="margin:0 0 14px">${botao('Rever no painel', 'reveG', { tipo: 'pri', i: 'toca', dado: id })}${par ? botao('Tirar comparação', 'semPar') : botao('Comparar', 'escolhePar', { dado: id })}${botao('Planilha', 'csvG', { i: 'envia', dado: id })}${botao('Apagar', 'apagaG', { tipo: 'txt', dado: id })}</div>${
    par
      ? `<div class="lg-t"><span style="--c:var(--s1)">${quando(s.d)}</span><span style="--c:var(--s2)">${quando(par.d)}</span></div><div class="op" role="radiogroup" style="margin-bottom:12px"><button role="radio" aria-checked="${!porKm}" data-ac="eixoG" data-d="0">Pelo tempo</button><button role="radio" aria-checked="${porKm}" data-ac="eixoG" data-d="1">Pela distância</button></div><p class="ds">${porKm ? 'No mesmo caminho, a distância põe as duas no mesmo ponto da rua.' : 'As duas contam a partir do começo da gravação.'}</p>`
      : ''
  }<div class="fxs"><div class="fxt" id="gvT">0:00</div>${S.map(x => `<div class="fxl"><span>${CANAIS[x.k].c}</span><b data-k="${x.k}">—</b><canvas data-k="${x.k}"></canvas></div>`).join('')}</div>`;
  let conv = null;
  const pinta = () => {
    $('#gvT').textContent = onde(cur);
    for (const x of S) {
      const c = CANAIS[x.k],
        cv = e.querySelector(`canvas[data-k="${x.k}"]`),
        y = limites([...x.p, ...x.q], { minimo: (c.max - c.min) * 0.08 }),
        q = maisPerto(x.p, cur),
        o = x.q.length ? maisPerto(x.q, cur) : null;
      conv = traca(cv, {
        series: [{ p: x.p, furo: porKm ? 0 : 15 }, ...(x.q.length ? [{ p: x.q, furo: porKm ? 0 : 15 }] : [])],
        x: [0, fim],
        y,
        cur,
        eixos: false,
        marca: aviso,
      });
      e.querySelector(`b[data-k="${x.k}"]`).innerHTML =
        `${fx(q && q[1], c.d)}${par ? `<i>${fx(o && o[1], c.d)}</i>` : ''} <em>${c.u}</em>`;
    }
  };
  let pd = 0;
  e.querySelectorAll('canvas').forEach(cv =>
    sobDedo(
      cv,
      px => {
        if (px == null || !conv) return;
        cur = conv(px);
        if (!pd)
          pd = requestAnimationFrame(() => {
            pd = 0;
            if ($('#gvT')) pinta();
          });
      },
      { segura: true },
    ),
  );
  requestAnimationFrame(pinta);
  addEventListener(
    'resize',
    () => {
      if ($('#gvT')) pinta();
    },
    { once: true },
  );
}
acao({
  async escolhePar(e, id) {
    const L = (await gravacoes.lista()).filter(g => String(g.id) !== String(id));
    folha(
      'Comparar com',
      L.length
        ? lista(
            L.slice(0, 20).map(g =>
              linha({
                t: g.auto ? esc(g.auto.titulo) : quando(g.d),
                d: [g.auto ? quando(g.d) : '', dura(g.s), g.km ? fx(g.km, 1) + ' km' : ''].filter(Boolean).join(', '),
                ac: 'comPar',
                dado: String(g.id),
              }),
            ),
          )
        : '<p>Só existe esta gravação. Grave outra vez o mesmo trecho para comparar.</p>',
    );
  },
  async comPar(e, id) {
    par = await gravacoes.le(id);
    fechaFolha();
    if (G) mostraG(G, G.id);
  },
  semPar() {
    par = null;
    porKm = false;
    mostraG(G, G.id);
  },
  eixoG(e, d) {
    porKm = d === '1';
    mostraG(G, G.id);
  },
  async reveG(e, id) {
    const s = await gravacoes.le(id);
    if (s) {
      reve(s);
      ir('painel');
    }
  },
  async csvG(e, id) {
    const s = await gravacoes.le(id);
    if (!s) return;
    const n = x => (x == null ? '' : String(x).replace('.', ','));
    await enviaArquivo(
      'azure-gravacao.csv',
      '\ufeffTempo (s);' +
        s.k.map(k => (CANAIS[k] ? `${CANAIS[k].n} (${CANAIS[k].u})` : k === 'g' ? 'Marcha' : k)).join(';') +
        '\n' +
        s.rows.map(r => r.map(n).join(';')).join('\n'),
      'text/csv',
      'Gravação',
    );
  },
  async apagaG(e, id) {
    if (await confirma('Apagar esta gravação?', 'Não dá para recuperar depois.', 'Apagar')) {
      await gravacoes.apaga(id);
      sobe();
      diz('Gravação apagada.');
    }
  },
});

/* ---------- cabo ---------- */
let resCo = null,
  resIn = null,
  opCo = 1;
tela('diagnostico/cabo', {
  titulo: 'Cabo K+DCAN',
  html: () => {
    const id = ler('ds2Id'),
      c = caboAtual(),
      co = ler('coletas', []),
      a = co[0],
      b = co[1];
    if (!c)
      return `<p class="ds">Pelo cabo o app fala direto com a central MS42, no protocolo da BMW, e lê o que o Vgate não alcança: óleo, saída do radiador, tempo de injeção e ajuste da lenta. Funciona no Chrome ou Edge do computador.</p>${id ? lista([linha({ t: 'Última central lida', d: esc(id.txt), v: quando(id.d).split(',')[0] })]) : ''}<div class="bts">${temCabo() ? botao('Conectar o cabo', 'vaiCabo', { tipo: 'pri', i: 'cabo' }) : '<p class="ds">Este navegador não acessa cabos USB. Abra o app no Chrome do computador.</p>'}</div>`;
    return `${lista([linha({ t: 'Central', d: esc(c.id ? c.id.txt : ''), v: 'MS42' })])}
      ${secao('Coleta de 60 segundos', `${lista([`<button class="ln" role="switch" aria-checked="${!!opCo}" data-ac="opCo"><span class="lt"><b>Acelerar parado</b><small>Pede 2.000 e 3.000 rpm. Desligue se for tarde.</small></span><i class="cv"></i></button>`])}<div class="bts">${botao('Coletar', 'coleta', { tipo: 'pri' })}</div>${resCo ? itens(resCo.itens) + `<div class="bts">${botao('Enviar arquivo', 'enviaCo', { i: 'envia' })}</div>` : ''}`, 'Pergunta à central tudo que ela responde, sem alterar nada, e guarda um resumo para comparar com o próximo.')}
      ${
        a && b
          ? secao(
              'Comparação',
              lista(
                [
                  ['Lenta', 'lenta', 0, 'rpm'],
                  ['Fluxo de ar na lenta', 'maf', 1, 'g/s'],
                  ['Injeção na lenta', 'inj', 2, 'ms'],
                  ['Bateria', 'bat', 1, 'V'],
                ].map(([n, k, d, u]) =>
                  linha({ t: n, d: `${quando(b.d).split(',')[0]}: ${fx(b[k], d)} ${u}`, v: `${fx(a[k], d)} ${u}` }),
                ),
              ),
            )
          : ''
      }
      ${secao('Interruptores', `${lista(INTERRUPTORES.map(([k, n]) => linha({ t: n, v: `<span data-int="${k}">não descoberto</span>` })))}<div class="bts">${botao('Descobrir', 'descobre')}</div>${resIn ? itens(resIn.itens) : ''}`, 'Mostra se a central percebe ar-condicionado, embreagem e freio.')}`;
  },
  depois: () => {
    const a = ouve('conexao', () => {
        if (atual && atual.k === 'diagnostico/cabo' && $('#cheia').hidden) abre();
      }),
      b = ouve('segundo', () => {
        document.querySelectorAll('[data-int]').forEach(e => {
          const x = interruptor(e.dataset.int);
          if (x != null) e.textContent = x ? 'ligado' : 'desligado';
        });
      });
    return () => {
      a();
      b();
    };
  },
});
acao({
  vaiCabo() {
    ir('painel');
    ligaCabo();
  },
  opCo(e) {
    opCo = opCo ? 0 : 1;
    e.setAttribute('aria-checked', !!opCo);
  },
  async coleta() {
    const R = await roda({ n: 'Coleta', roda: coleta }, 'co', { acelera: opCo });
    if (R) {
      resCo = R;
      abre();
    }
  },
  async enviaCo() {
    if (resCo) await enviaArquivo(resCo.arquivo.nome, resCo.arquivo.txt, 'application/json', 'Coleta da MS42');
  },
  async descobre() {
    const R = await roda({ n: 'Interruptores', roda: descobre }, 'in', {});
    if (R) {
      resIn = R;
      abre();
    }
  },
});

/* ---------- relatório ---------- */
let formato = 'html';
tela('diagnostico/relatorio', {
  titulo: 'Relatório',
  html: () =>
    `<p class="ds">Junta nota, códigos, testes, leituras, mistura e manutenção numa página para mostrar na oficina.</p>${opcoes(
      null,
      [
        ['html', 'Página'],
        ['txt', 'Texto'],
        ['md', 'Obsidian'],
      ],
      { ac: 'fmtRel', valor: formato },
    )}<div class="bts" style="margin-bottom:18px">${botao('Enviar', 'enviaRel', { tipo: 'pri', i: 'envia' })}${botao('Copiar texto', 'copiaRel')}</div><div class="txl" id="relT" tabindex="0">${esc(relatorioTexto())}</div>`,
});
acao({
  fmtRel(e, d) {
    formato = d;
    e.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b === e));
    $('#relT').textContent = d === 'md' ? resumoMaple() : relatorioTexto();
  },
  async enviaRel() {
    const n = 'relatorio-carro';
    const r =
      formato === 'html'
        ? await enviaArquivo(n + '.html', relatorioHtml(), 'text/html', 'Relatório do carro')
        : formato === 'md'
          ? await enviaArquivo(n + '.md', resumoMaple(), 'text/markdown', 'Resumo do carro')
          : await enviaArquivo(n + '.txt', relatorioTexto(), 'text/plain', 'Relatório do carro');
    if (r === 'baixado') diz('Relatório baixado.');
  },
  async copiaRel() {
    diz(
      (await copiaTexto(formato === 'md' ? resumoMaple() : relatorioTexto()))
        ? 'Relatório copiado.'
        : 'Não consegui copiar.',
    );
  },
});
