/* Folha de um relógio: valor, faixa normal, os últimos 3 minutos e a troca de leitura. */
import { $, fx, cronometro } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { aj, EH_E46 } from '../nucleo/armazem.js';
import { le, min, max, hist, nivel, situacao, normalAgora, foraDoNormal, zeraPicos, ligado } from '../nucleo/estado.js';
import { CANAIS, ORDEM, textoRef } from '../carro/canais.js';
import { caboAtual } from '../carro/conexao.js';
import { vermelho } from '../carro/motor.js';
import { acao, folha, folhaAberta, mudaAj, botao, opcoes } from './ui.js';
import { traca, limites, maisPerto, sobDedo } from './grafico.js';

const FRASE = {
  off: 'para o motor desligado',
  lenta: 'para a lenta quente',
  fria: 'para a lenta fria',
  roda: 'para o motor rodando',
};
let k = null,
  cur = null,
  px = null;
/** Leituras que podem ocupar um relógio pequeno. As do cabo só aparecem com ele ligado (ou se já escolhidas). */
const escolhiveis = atual =>
  ORDEM.filter(x => !['r', 'v'].includes(x) && (!CANAIS[x].cabo || caboAtual() || x === atual));
export const lista = (atual, L = escolhiveis(atual)) =>
  L.map(x => `<option value="${x}"${x === atual ? ' selected' : ''}>${CANAIS[x].n}</option>`).join('');

function pinta() {
  const cv = $('#dtG');
  if (!cv || !k) return;
  const c = CANAIS[k],
    x = le(k),
    t = performance.now(),
    P = (hist[k] || []).map(([a, b]) => [(a - t) / 1000, b]).filter(p => p[0] > -180),
    f = normalAgora(k),
    nv = nivel(k) || (foraDoNormal(k) ? 'av' : '');
  $('#dtV').textContent = fx(x, c.d);
  $('#dtV').className = nv ? nv + '-t' : '';
  const s = FRASE[situacao()];
  $('#dtE').textContent =
    x == null
      ? ligado()
        ? 'O carro não está mandando esta leitura.'
        : 'Conecte o carro para ver ao vivo.'
      : nv === 'al'
        ? 'Fora do limite.'
        : nv === 'av'
          ? `Fora do normal ${s}.`
          : f && x < f.lo
            ? 'Ainda aquecendo.'
            : f
              ? `Normal ${s}.`
              : '';
  $('#dtMin').textContent = fx(min[k], c.d) + (min[k] != null ? ' ' + c.u : '');
  $('#dtMax').textContent = fx(max[k], c.d) + (max[k] != null ? ' ' + c.u : '');
  cv.hidden = P.length < 3;
  if (P.length < 3) return;
  const lim =
      k === 'r' ? { v: vermelho(), n: 'faixa vermelha' } : k === 'agua' ? { v: aj.agua, n: 'seu limite' } : null,
    y = limites(P, { minimo: (c.max - c.min) * 0.12, faixa: f }),
    L = lim && lim.v < y[1] && lim.v > y[0] ? lim : null;
  px = traca(cv, {
    series: [{ p: P, fim: 1, furo: 12 }],
    x: [-180, 0],
    y,
    faixa: f,
    limite: L,
    rx: v => (v === 0 ? 'agora' : '−' + cronometro(-v)),
    ry: v => fx(v, y[1] - y[0] < 4 ? 1 : 0),
    xs: [-180, -120, -60, 0],
    cur,
  });
  const p = cur != null ? maisPerto(P, cur) : null;
  $('#dtC').textContent = p
    ? `${fx(p[1], c.d)} ${c.u}, há ${cronometro(-p[0])}`
    : 'Últimos 3 minutos' + (f ? '. A área clara é a faixa normal.' : '');
}
acao({
  detalhe(el) {
    k = el.dataset.d;
    const lugar = el.dataset.lugar,
      c = CANAIS[k],
      retrato = document.body.classList.contains('ret') && (k === 'r' || k === 'v') && el.classList.contains('gr');
    cur = null;
    const b = folha(
      c.n,
      `<div class="heroi"><div class="gd"><span id="dtV">—</span><small>${c.u}</small></div><p id="dtE"></p></div>
      <canvas class="gf" id="dtG" hidden></canvas><p class="mut" id="dtC" style="font-size:14px"></p>
      <div class="nums"><div><small>Menor</small><b id="dtMin">—</b></div><div><small>Maior</small><b id="dtMax">—</b></div></div>
      ${EH_E46 && textoRef(k) ? `<p>${textoRef(k)}</p>` : ''}
      ${lugar ? `<label class="cp" style="margin-top:22px"><span>Mostrar neste lugar</span><select id="dtS">${lista(k)}</select></label>` : ''}
      ${
        retrato
          ? `<h3 class="sub">Relógio grande</h3>${opcoes('heroi', [
              ['r', 'Conta-giros'],
              ['v', 'Velocímetro'],
            ])}`
          : ''
      }
      <div class="bts">${botao('Zerar menor e maior', 'zeraPicos', { tipo: 'txt' })}</div>`,
      {
        fecha: () => {
          k = null;
        },
      },
    );
    if (lugar)
      $('#dtS', b).onchange = e => {
        mudaAj('troca', { ...aj.troca, [lugar]: e.target.value });
        k = e.target.value;
        const n = CANAIS[k];
        $('#folhaC h2').textContent = n.n;
        $('.gd small', b).textContent = n.u;
        pinta();
      };
    sobDedo($('#dtG', b), x => {
      cur = x == null || !px ? null : px(x);
      pinta();
    });
    pinta();
    requestAnimationFrame(pinta);
  },
  zeraPicos() {
    zeraPicos();
    pinta();
  },
});
ouve('segundo', () => {
  if (k && folhaAberta()) pinta();
});
