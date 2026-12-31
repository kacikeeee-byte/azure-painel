/* Folha de um relógio: valor, faixa normal, os últimos 3 minutos e a troca de leitura. */
import { $, fx, cronometro, quando } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { aj, DE_FABRICA } from '../nucleo/armazem.js';
import {
  le,
  min,
  max,
  hist,
  nivel,
  situacao,
  normalAgora,
  foraDoNormal,
  zeraPicos,
  ligado,
  existe,
} from '../nucleo/estado.js';
import { origem } from '../carro/origem.js';
import { CANAIS, ORDEM, textoRef } from '../carro/canais.js';
import { caboAtual } from '../carro/conexao.js';
import { vermelho } from '../carro/motor.js';
import { acao, folha, folhaAberta, mudaAj, botao, opcoes } from './ui.js';
import { medida } from '../carro/consumo.js';
import { EXTRAS, leitura, semGrafico } from './painel/leitura.js';
import { traca, limites, maisPerto, sobDedo } from './grafico.js';

const FRASE = {
  off: 'para o motor desligado',
  lenta: 'para a lenta quente',
  fria: 'para a lenta fria',
  roda: 'para o motor rodando',
};
/* explicação das contas do app */
const LIVRE = {
  med: () => {
    const m = medida();
    return m.km >= 1
      ? `Quanto o carro fez desde ${quando(m.ini)}, em ${fx(m.km, 1)} km. Continua de uma viagem para outra, até você zerar.`
      : 'Aparece depois de 1 km rodado e continua de uma viagem para outra, até você zerar.';
  },
  media: () => 'Conta desde que o motor ligou e aparece depois de 1 km.',
  aut: () => 'Vem do último tanque cheio registrado e do consumo do carro.',
};
let k = null,
  cur = null,
  px = null;
/** Leituras que podem ocupar um relógio pequeno. As do cabo só aparecem com ele ligado (ou se já escolhidas). */
const escolhiveis = atual =>
  ORDEM.filter(
    x =>
      !['r', 'v'].includes(x) &&
      (!CANAIS[x].cabo || caboAtual() || x === atual) &&
      (!CANAIS[x].raro || existe(x) || x === atual),
  );
export const lista = (atual, L = escolhiveis(atual)) =>
  L.map(x => `<option value="${x}"${x === atual ? ' selected' : ''}>${CANAIS[x].n}</option>`).join('');

function pinta() {
  if (!k || !$('#dtV')) return;
  const solta = semGrafico(k);
  if (solta) {
    $('#dtV').textContent = solta.x();
    return;
  }
  const cv = $('#dtG'),
    c = CANAIS[k],
    q = leitura(k),
    x = le(k),
    t = performance.now(),
    P = (hist[k] || []).map(([a, b]) => [(a - t) / 1000, b]).filter(p => p[0] > -180),
    f = normalAgora(k),
    nv = nivel(k) || (foraDoNormal(k) ? 'av' : '');
  $('#dtV').textContent = q.t;
  $('#dtU').textContent = q.u;
  $('#dtV').className = nv ? nv + '-t' : '';
  const s = FRASE[situacao()];
  $('#dtE').textContent =
    x == null && q.t !== '—'
      ? 'Parado com o motor ligado: litros por hora.'
      : x == null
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
/** Lugares que aceitam também as contas do app, que não têm escala. */
const ehCanto = l => /^[bcpst]\d$/.test(l || '');
const troca = (lugar, atual) =>
  lugar
    ? `<label class="cp" style="margin-top:22px"><span>Mostrar neste lugar</span><select id="dtS">${
        ehCanto(lugar)
          ? `<optgroup label="Viagem e consumo">${[['med', semGrafico('med')], ...Object.entries(EXTRAS)]
              .map(([x, e]) => `<option value="${x}"${x === atual ? ' selected' : ''}>${e.n}</option>`)
              .join('')}</optgroup><optgroup label="Leituras do carro">${lista(
              atual,
              escolhiveis(atual).filter(x => x !== 'med'),
            )}</optgroup>`
          : lista(atual)
      }</select></label>`
    : '';
/* de onde vem o número: leva para a página que explica */
const LEVA = {
  med: ['Abrir consumo', 'carro/consumo'],
  cons: ['Abrir consumo', 'carro/consumo'],
  lh: ['Abrir consumo', 'carro/consumo'],
  media: ['Abrir consumo', 'carro/consumo'],
  gasto: ['Abrir consumo', 'carro/consumo'],
  aut: ['Ver o tanque', 'carro'],
  viagem: ['Ver viagens', 'carro/viagens'],
};
function mostra(novo, lugar, retrato) {
  const e = semGrafico(novo),
    c = e || CANAIS[novo],
    leva = LEVA[novo] ? botao(LEVA[novo][0], null, { ir: LEVA[novo][1] }) : '',
    og = origem(novo),
    deOnde = novo === 'hora' ? '' : `<p class="dondev"><b class="og ${og.t}">${og.n}</b> ${og.d}</p>`;
  const b = folha(
    c.n,
    e
      ? `<div class="heroi"><div class="gd"><span id="dtV">—</span><small>${c.u}</small></div></div>${LIVRE[novo] ? `<p>${LIVRE[novo]()}</p>` : ''}${deOnde}${troca(lugar, novo)}${leva ? `<div class="bts">${leva}</div>` : ''}`
      : `<div class="heroi"><div class="gd"><span id="dtV">—</span><small id="dtU">${c.u}</small></div><p id="dtE"></p></div>
      <canvas class="gf" id="dtG" hidden></canvas><p class="mut" id="dtC" style="font-size:14px"></p>
      <div class="nums"><div><small>Menor</small><b id="dtMin">—</b></div><div><small>Maior</small><b id="dtMax">—</b></div></div>
      ${DE_FABRICA && textoRef(novo) ? `<p>${textoRef(novo)}</p>` : ''}${deOnde}
      ${troca(lugar, novo)}
      ${
        retrato
          ? `<h3 class="sub">Relógio grande</h3>${opcoes('heroi', [
              ['r', 'Conta-giros'],
              ['v', 'Velocímetro'],
            ])}`
          : ''
      }
      <div class="bts">${leva}${botao('Zerar menor e maior', 'zeraPicos', { tipo: 'txt' })}</div>`,
    {
      fecha: () => {
        k = null;
      },
    },
  );
  k = novo;
  cur = null;
  if (lugar)
    $('#dtS', b).onchange = x => {
      mudaAj('troca', { ...aj.troca, [lugar]: x.target.value });
      mostra(x.target.value, lugar);
    };
  if (!e)
    sobDedo($('#dtG', b), x => {
      cur = x == null || !px ? null : px(x);
      pinta();
    });
  pinta();
  requestAnimationFrame(pinta);
}
acao({
  detalhe(el) {
    const q = el.dataset.d;
    mostra(
      q,
      el.dataset.lugar,
      document.body.classList.contains('ret') && (q === 'r' || q === 'v') && el.classList.contains('gr'),
    );
  },
  zeraPicos() {
    zeraPicos();
    pinta();
  },
});
ouve('segundo', () => {
  if (k && folhaAberta()) pinta();
});
