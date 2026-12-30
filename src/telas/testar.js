/* Tela cheia dos testes guiados. Só mostra o que o roteiro manda; sair dela para o roteiro na hora. */
import { $, esc } from '../nucleo/util.js';
import { ouve, emite } from '../nucleo/eventos.js';
import { fala } from '../nucleo/voz.js';
import { Roteiro, Parou } from '../carro/testes.js';
import { motorista } from '../carro/conexao.js';
import { acao, botao, segs, diz, folha } from './ui.js';
import { traca } from './grafico.js';

let atual = null;
const MOTIVO = {
  parado: null,
  caiu: [
    'A conexão caiu',
    'O teste parou porque o adaptador desconectou. Confira o encaixe do Vgate e comece de novo.',
  ],
};
/** Roda um teste e devolve o resultado, ou null se a pessoa parou. */
export async function roda(T, tipo, op) {
  if (atual) return null;
  const e = $('#cheia');
  let sig = '';
  const mostra = t => {
    const s = t.titulo + '|' + t.dica;
    if (s !== sig) {
      sig = s;
      $('#chT').textContent = t.titulo;
      $('#chD').textContent = t.dica;
    }
    const l = $('#chL');
    l.textContent = t.leitura;
    l.className = 'gde ' + (t.nv || '');
    $('#chN').textContent = t.nota || '';
    const a = Math.round((t.prog || 0) * 40);
    if (a !== mostra.a) {
      mostra.a = a;
      $('#chS').innerHTML = segs(a / 40, '', 40);
    }
    const g = $('#chG');
    g.hidden = !t.sondas;
    g.parentElement.classList.toggle('g', !!t.sondas);
    if (t.sondas) {
      const S =
        [
          ['14', '15'],
          ['18', '19'],
        ]
          .map(p => p.map(k => t.sondas[k]).filter(x => x && x.length))
          .filter(x => x.length)[0] || [];
      traca(g, {
        series: S.map(p => ({ p })),
        x: [0, 14],
        y: [0, 1.1],
        rx: v => v + ' s',
        ry: v => String(v).replace('.', ','),
        ny: 2,
      });
      $('#chLg').hidden = false;
    }
  };
  e.innerHTML = `<div class="ch-t"><h2 id="chT">${esc(T.n)}</h2><p id="chD"></p><div class="gde" id="chL">—</div><canvas id="chG" hidden></canvas><div class="lg-t" id="chLg" hidden><span style="--c:#338CED">antes do catalisador</span><span style="--c:#E76624">depois</span></div><div class="no" id="chN" aria-live="polite"></div></div><div id="chS">${segs(0, '', 40)}</div><div class="bts">${botao('Pular etapa', 'pulaTeste', { tipo: 'txt' })}${botao('Parar', 'paraTeste')}</div>`;
  e.hidden = false;
  $('#app').inert = true;
  emite('cheia', true);
  const R = (atual = new Roteiro(tipo, mostra));
  let res = null;
  try {
    res = await T.roda(R, op);
    fala(
      'Teste concluído. ' +
        (res.nv === 'ok'
          ? 'Tudo certo.'
          : res.nv === 'av'
            ? 'Há um ponto para observar.'
            : 'Achei algo que precisa de atenção.'),
      true,
    );
  } catch (x) {
    const m =
      x instanceof Parou || x.tipo === 'caiu'
        ? MOTIVO[x.tipo === 'caiu' ? 'caiu' : x.message]
        : ['O teste parou', x.message];
    if (x instanceof Parou && m === undefined)
      folha(
        'O teste parou',
        `<p>${esc(x.message)}</p><div class="bts">${botao('Entendi', 'fechaFolha', { tipo: 'pri' })}</div>`,
      );
    else if (m)
      folha(m[0], `<p>${esc(m[1])}</p><div class="bts">${botao('Entendi', 'fechaFolha', { tipo: 'pri' })}</div>`);
    if (!(x instanceof Parou) && x.tipo !== 'caiu') console.error('[azure] teste', x);
  } finally {
    motorista(null);
    atual = null;
    emite('cheia', false); /* antes de limpar: a faixa de aviso volta para o lugar dela */
    e.hidden = true;
    e.innerHTML = '';
    $('#app').inert = false;
  }
  return res;
}
acao({
  pulaTeste() {
    if (atual) {
      atual.pula = true;
      diz('Etapa pulada.', 1200);
    }
  },
  paraTeste() {
    if (atual) atual.para();
  },
});
ouve('tela', () => {
  if (atual) atual.para();
});
