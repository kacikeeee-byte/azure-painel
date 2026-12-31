/* Telas do Azure Guardian: quadro de luzes, tendências entre viagens, histórico de avisos e o que vem de revisão. */
import { $, esc, fx, hora, dia, maiuscula } from '../nucleo/util.js';
import { ouve, emite } from '../nucleo/eventos.js';
import { aj } from '../nucleo/armazem.js';
import { ehDemo } from '../nucleo/estado.js';
import { METRICAS, MINIMO, quadro, resumo, com, olha, olhaTudo, historico, limpaHistorico } from '../carro/guardian.js';
import { saude, corNota } from '../carro/saude.js';
import { revisoes, textoRevisao, vence, ritmo } from '../carro/viagem.js';
import { limpaAvisos } from '../carro/vigias.js';
import { tela, abre, atual } from './rotas.js';
import { acao, botao, linha, lista, secao, vazio, chave, confirma, diz } from './ui.js';
import { icone } from './icones.js';
import { traca, limites, sobDedo, maisPerto } from './grafico.js';

/* ---------- cartão no topo do Diagnóstico ---------- */
export function cartao() {
  const Q = quadro(),
    R = resumo(Q);
  return `<button class="gua" data-ir="diagnostico/guardian"><small>Azure Guardian</small><b class="${R.st}">${esc(R.t)}</b><span class="lzs">${Q.map(x => `<i class="${x.st}">${icone(x.i)}</i>`).join('')}</span></button>`;
}

/* ---------- a tela ---------- */
const luzes = Q =>
  `<div class="qdr">${Q.map(x => {
    const c = `<i></i>${icone(x.i)}<span>${x.n}</span><b>${esc(x.v)}</b><small>${esc(x.tx)}</small>`;
    return x.ir
      ? `<button class="luzg ${x.st}" data-ir="${x.ir}" data-k="${x.k}">${c}</button>`
      : `<div class="luzg ${x.st}" data-k="${x.k}">${c}</div>`;
  }).join('')}</div>`;
/** Risco pequeno com o caminho das últimas viagens. O ponto é a mais recente. */
function risco(P, st) {
  const y = P.map(p => p[1]),
    a = Math.min(...y),
    b = Math.max(...y),
    X = i => 4 + (i / Math.max(1, P.length - 1)) * 64,
    Y = v => 23 - ((v - a) / (b - a || 1)) * 18,
    n = P.length - 1;
  return `<svg class="rsc" viewBox="0 0 74 28" aria-hidden="true"><path d="${y.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}"/><circle class="${st}" cx="${X(n).toFixed(1)}" cy="${Y(y[n]).toFixed(1)}" r="3.4"/></svg>`;
}
const COR = { av: 'av', ok: 'ok', muda: '', poucos: '' };
const linhaT = x =>
  `<button class="ln tdl" data-ir="diagnostico/tendencia/${x.k}"><span class="lt"><b>${x.n}</b><small class="${x.st === 'av' ? 'av-t' : ''}">${x.tx}</small></span>${x.P.length > 1 ? risco(x.P, COR[x.st]) : ''}${icone('segue', 'sg')}</button>`;
function linhaAviso(a) {
  return `<div class="ln alto"><i class="pt ${a.nv}"></i><span class="lt"><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small>${a.g ? `<button class="mini" data-ir="diagnostico/gravacao/${a.g}">Ver antes e depois</button>` : ''}</span><span class="lv mut">${hora(a.d)}</span></div>`;
}
const MESES = 'janeiro,fevereiro,março,abril,maio,junho,julho,agosto,setembro,outubro,novembro,dezembro'.split(',');
/** "12 de fevereiro", ou só o mês quando está longe: a conta não acerta o dia com meses de antecedência. */
export function quandoVence(m) {
  const t = vence(m);
  /* longe demais a data seria chute */
  if (!t || t - Date.now() > 730 * 864e5) return '';
  const d = new Date(t),
    ano = d.getFullYear() === new Date().getFullYear() ? '' : ' de ' + d.getFullYear(),
    mes = MESES[d.getMonth()] + ano;
  return t - Date.now() < 45 * 864e5 ? `perto de ${d.getDate()} de ${mes}` : `por volta de ${mes}`;
}
function proximas() {
  const L = revisoes().filter(m => m.f != null);
  if (!L.length) return '';
  const k = ritmo();
  return secao(
    'Próximas revisões',
    lista(
      L.slice(0, 3).map(m =>
        linha({
          st: m.st,
          t: esc(m.n),
          d: maiuscula(quandoVence(m) || textoRevisao(m)),
          v: quandoVence(m) ? textoRevisao(m).replace('faltam ', '') : '',
          ir: 'carro/manutencao',
        }),
      ),
    ),
    k ? `No seu ritmo, de ${fx(k)} km por dia medidos pelo app.` : '',
  );
}
function topo() {
  const Q = quadro(),
    R = resumo(Q);
  return `<p class="gh ${R.st}">${esc(R.t)}</p>${luzes(Q)}`;
}
/* as que mudaram vêm na frente: as outras só aparecem se a pessoa quiser */
const CURTA = 5;
let tudo = false;
ouve('tela', a => {
  if (a.k !== 'diagnostico/guardian') tudo = false;
});
tela('diagnostico/guardian', {
  titulo: 'Azure Guardian',
  html: () => {
    const T = olhaTudo(),
      H = historico(),
      s = saude();
    return `<div id="guT">${topo()}</div>
      ${ehDemo() ? '<p class="ds abaixo">Demonstração: as viagens daqui para baixo são inventadas.</p>' : ''}
      ${secao(
        'Tendências',
        T.length
          ? lista(T.slice(0, tudo ? T.length : CURTA).map(linhaT)) +
              (T.length > CURTA && !tudo ? `<div class="bts">${botao(`Ver as ${T.length}`, 'verTend')}</div>` : '')
          : `<p class="ds">Cada viagem de mais de 1 minuto com o motor quente deixa um número por assunto. Com ${MINIMO} viagens o Guardian começa a comparar.</p>`,
        T.length ? 'Do carro com ele mesmo, viagem a viagem.' : '',
      )}
      ${secao(
        'Avisos',
        H.length
          ? lista(H.slice(0, 3).map(linhaAviso)) +
              (H.length > 3
                ? `<div class="bts">${botao(`Ver os ${H.length}`, null, { ir: 'diagnostico/avisos' })}</div>`
                : '')
          : '<p class="ds">Nenhum aviso guardado.</p>',
      )}
      ${ehDemo() ? '' : proximas()}
      ${secao(
        '',
        lista([
          linha({
            t: 'Saúde do motor',
            d: 'A nota junta testes, códigos e viagens',
            v: s.nota == null ? 'sem nota' : `${s.nota} de 100`,
            st: s.nota == null ? '' : corNota(s.nota),
            ir: 'diagnostico/nota',
          }),
          linha({
            t: 'Seus avisos',
            d: 'Você escolhe a leitura e o limite',
            v: (aj.avisos || []).length ? String(aj.avisos.length) : '',
            ir: 'ajustes/avisos',
          }),
          chave('voz', 'Avisar por voz', 'Tendências nunca falam: ficam para depois da viagem.'),
        ]),
      )}
      ${secao(
        'Como ele decide',
        `<p class="ds">O perigo tem limite fixo, como a água a ${fx(aj.agua)} °C. O costume é só deste carro: o meio das últimas viagens e quanto ele varia. Uma tendência só aparece quando a mudança é grande o bastante para importar e dificilmente seria acaso.</p><p class="ds">O que ele sugere é hipótese, não diagnóstico. Antes de trocar uma peça, confirme na oficina.</p>`,
      )}`;
  },
  depois: () => {
    let ant = '';
    const a = ouve('segundo', () => {
        const e = $('#guT'),
          h = e && topo();
        if (e && h !== ant) e.innerHTML = ant = h;
      }),
      b = ouve('aviso', x => {
        if (x && atual && atual.k === 'diagnostico/guardian') abre();
      });
    return () => {
      a();
      b();
    };
  },
});

/* ---------- uma tendência ---------- */
const TESTE = {
  aqu: ['diagnostico/termostato', 'Testar o termostato'],
  wq: ['diagnostico/termostato', 'Testar o termostato'],
  bt: ['diagnostico/teste/pt', 'Testar bateria e alternador'],
  bat: ['diagnostico/teste/pt', 'Testar bateria e alternador'],
  ld: ['diagnostico/teste/ck', 'Fazer o check-up'],
  lt1: ['diagnostico/teste/ck', 'Fazer o check-up'],
  lt2: ['diagnostico/teste/ck', 'Fazer o check-up'],
  pb: ['diagnostico/teste/tu', 'Testar o turbo'],
  kml: ['carro/consumo', 'Ver consumo'],
  so1: ['diagnostico/teste/so', 'Testar as sondas'],
  so2: ['diagnostico/teste/so', 'Testar as sondas'],
  ca1: ['diagnostico/teste/so', 'Testar as sondas'],
  ca2: ['diagnostico/teste/so', 'Testar as sondas'],
};
tela('diagnostico/tendencia', {
  titulo: k => (METRICAS[k] ? METRICAS[k].n : 'Tendência'),
  html: k => {
    if (!METRICAS[k]) return vazio('Medida não encontrada', 'Volte e escolha outra.');
    const x = olha(k),
      q = x.q || 'viagens',
      par = { so1: 'so2', so2: 'so1', ca1: 'ca2', ca2: 'ca1', lt1: 'lt2', lt2: 'lt1' }[k],
      temPar = par && METRICAS[par];
    if (!x.qt)
      return `${vazio('Ainda sem números', `${x.como} ${q === 'viagens' ? 'Vem das viagens com o motor quente.' : 'O app mede sozinho quando dá.'}`)}<div class="bts">${botao(TESTE[k][1], null, { ir: TESTE[k][0] })}</div>`;
    return `<div class="heroi"><div class="gd">${fx(x.ult, x.d)}<small>${x.u}</small></div><p class="${x.st === 'av' ? 'av-t' : ''}">${x.tx}</p></div>
      ${x.P.length > 1 ? `<p class="mut" id="tdC" style="margin-top:20px;min-height:1.4em"></p><canvas class="gf" id="tdG"></canvas>${x.st !== 'poucos' && x.st !== 'ok' && !x.fora ? '<div class="lg-t"><span style="--c:var(--s1)">cada ' + (q === 'viagens' ? 'viagem' : 'medição') + '</span><span style="--c:var(--s2)">tendência</span></div>' : ''}` : ''}
      ${x.porque ? secao('O que pode ser', `<p class="ds">${x.porque}</p>`) : ''}
      ${secao('O que é este número', `<p class="ds">${x.como}${x.faixa ? ` A faixa clara do gráfico é o normal: de ${fx(x.faixa[0], x.faixa[0] % 1 ? 1 : 0)} a ${com(x.faixa[1], { ...x, d: x.faixa[1] % 1 ? 1 : 0 })}.` : ''}</p>`)}
      <div class="bts">${botao(TESTE[k][1], null, { ir: TESTE[k][0] })}${temPar ? botao(`Ver banco ${par.slice(-1)}`, null, { ir: 'diagnostico/tendencia/' + par }) : ''}</div>`;
  },
  depois: (e, k) => {
    const cv = $('#tdG');
    if (!cv) return null;
    const x = olha(k),
      n = x.P.length,
      p = x.P.map(([, v], i) => [i, v]),
      meio = x.muda != null && !x.fora ? x.m : null,
      reta =
        meio == null
          ? null
          : [
              [0, meio - x.muda / 2],
              [n - 1, meio + x.muda / 2],
            ],
      y = limites([...p, ...(reta || [])], {
        minimo: x.min * 2,
        faixa: x.faixa && x.faixa[1] - x.faixa[0] < x.min * 12 ? { lo: x.faixa[0], hi: x.faixa[1] } : null,
      });
    let cur = null,
      conv = null;
    const pinta = () => {
      if (!$('#tdG')) return;
      conv = traca(cv, {
        series: [{ p, pontos: n < 30 && cur == null }, ...(reta ? [{ p: reta }] : [])],
        x: [0, n - 1],
        y,
        faixa: x.faixa ? { lo: x.faixa[0], hi: x.faixa[1] } : null,
        xs: n > 2 ? [0, Math.round((n - 1) / 2), n - 1] : [0, n - 1],
        rx: i => dia(x.P[Math.round(i)][0]),
        ry: v => fx(v, x.min < 1 ? 1 : 0),
        cur,
      });
      const i = cur == null ? null : maisPerto(p, cur)[0];
      $('#tdC').textContent =
        i == null
          ? 'Toque no gráfico para ver cada uma.'
          : `${dia(x.P[i][0])}, ${hora(x.P[i][0])}: ${com(x.P[i][1], x)}`;
    };
    sobDedo(cv, px => {
      cur = px == null || !conv ? null : conv(px);
      pinta();
    });
    requestAnimationFrame(pinta);
    const r = () => pinta();
    addEventListener('resize', r);
    return () => removeEventListener('resize', r);
  },
});

/* ---------- histórico ---------- */
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const nomeDia = d => {
  const x = new Date(d),
    h = new Date(),
    dif = Math.round(
      (new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(x.getFullYear(), x.getMonth(), x.getDate())) /
        864e5,
    );
  return dif === 0 ? 'Hoje' : dif === 1 ? 'Ontem' : `${maiuscula(DIAS[x.getDay()])}, ${dia(x)}`;
};
tela('diagnostico/avisos', {
  titulo: 'Histórico de avisos',
  html: () => {
    const H = historico();
    if (!H.length)
      return vazio(
        'Nenhum aviso guardado',
        'Tudo que o Guardian avisar fica aqui, com a hora e a gravação do momento.',
      );
    const G = new Map();
    for (const a of H) {
      const d = nomeDia(a.d);
      G.set(d, [...(G.get(d) || []), a]);
    }
    return `${[...G].map(([d, L]) => secao(d, lista(L.map(linhaAviso)))).join('')}<div class="bts">${botao('Limpar histórico', 'limpaHist', { tipo: 'txt' })}</div>`;
  },
});
acao({
  verTend() {
    tudo = true;
    abre();
  },
  async limpaHist() {
    if (!(await confirma('Limpar o histórico?', 'Os avisos guardados somem. As gravações continuam.', 'Limpar')))
      return;
    if (ehDemo()) limpaAvisos();
    else limpaHistorico();
    emite('ajustes', 'avisos');
    abre();
    diz('Histórico limpo.');
  },
});
