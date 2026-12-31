/* Montagem do modo Custom: uma amostra em cima e a lista de peças embaixo. Nada de arrastar: o app encaixa sozinho. */
import { $ } from '../nucleo/util.js';
import { existe } from '../nucleo/estado.js';
import { CANAIS, ORDEM } from '../carro/canais.js';
import { caboAtual } from '../carro/conexao.js';
import { tela, abre } from './rotas.js';
import { acao, botao, secao, mudaAj, diz } from './ui.js';
import { icone } from './icones.js';
import { EXTRAS, semGrafico } from './painel/leitura.js';
import { TIPOS_PECA, TAMANHOS, MODELOS, encaixa, itensCustom } from './painel/custom.js';

const MAX = 14;
let deitado = true;
const clona = L => L.map(i => ({ ...i }));
const nome = k => (k === 'g' ? 'Marcha' : (EXTRAS[k] || CANAIS[k]).n);
function leituras(atual, t) {
  const L = ORDEM.filter(
      k => (!CANAIS[k].cabo || caboAtual() || k === atual) && (!CANAIS[k].raro || existe(k) || k === atual),
    ),
    op = k =>
      `<option value="${k}"${k === atual ? ' selected' : ''}>${k === 'med' ? semGrafico('med').n : nome(k)}</option>`;
  return L.map(op).join('') + (t === 'numero' ? ['g', ...Object.keys(EXTRAS)].map(op).join('') : '');
}
function amostra() {
  const L = itensCustom(),
    /* nos celulares de 320 pontos a amostra deitada encolhe junto */
    e = Math.min(1, (innerWidth - 40) / 320),
    [w, h] = deitado ? [Math.floor(320 * e), Math.floor(148 * e)] : [170, 300],
    curto = k => (k === 'g' ? 'Marcha' : (EXTRAS[k] || CANAIS[k]).c);
  return `<div class="am" style="width:${w}px;height:${h}px">${encaixa(L, w - 12, h - 12, 4)
    .map((p, i) => {
      const { t, k } = L[i],
        red = t === 'relogio' || t === 'anel',
        d = Math.min(p.w, p.h),
        x = red ? p.x + (p.w - d) / 2 : p.x,
        y = red ? p.y + (p.h - d) / 2 : p.y;
      return `<span class="${t}" style="left:${(x + 6).toFixed(1)}px;top:${(y + 6).toFixed(1)}px;width:${(red ? d : p.w).toFixed(1)}px;height:${(red ? d : p.h).toFixed(1)}px">${curto(k)}</span>`;
    })
    .join('')}</div>`;
}
tela('ajustes/custom', {
  titulo: 'Montar o painel',
  html: () => {
    const L = itensCustom();
    return `<div class="amc">${amostra()}</div><div class="bts" style="margin-top:12px">${botao(deitado ? 'Ver em pé' : 'Ver deitado', 'viraAmostra')}${botao('Usar', 'usaModo', { tipo: 'pri', dado: 'custom' })}</div>
      ${secao(
        'Peças',
        `<div class="lista">${L.map(
          (p, i) =>
            `<div class="ln mt"><span class="lt"><select data-i="${i}" data-q="k" aria-label="Leitura da peça ${i + 1}">${leituras(p.k, p.t)}</select><span class="mt2"><select data-i="${i}" data-q="t" aria-label="Tipo da peça ${i + 1}">${Object.entries(
              TIPOS_PECA,
            )
              .map(([k, t]) => `<option value="${k}"${k === p.t ? ' selected' : ''}>${t.n}</option>`)
              .join('')}</select><select data-i="${i}" data-q="s" aria-label="Tamanho da peça ${i + 1}">${TIPOS_PECA[
              p.t
            ].tam
              .map(s => `<option value="${s}"${s === p.s ? ' selected' : ''}>${TAMANHOS[s].n}</option>`)
              .join(
                '',
              )}</select></span></span><button class="ib" data-ac="sobePeca" data-d="${i}" aria-label="Mover para cima"${i ? '' : ' disabled'}>${icone('seta')}</button><button class="ib" data-ac="tiraPeca" data-d="${i}" aria-label="Tirar"${L.length > 1 ? '' : ' disabled'}>${icone('fecha')}</button></div>`,
        ).join(
          '',
        )}</div><div class="bts">${botao('Adicionar peça', 'maisPeca', { i: 'mais', off: L.length >= MAX })}</div>`,
        'As primeiras da lista ficam em cima e à esquerda. O app encaixa tudo do maior jeito que couber.',
      )}
      ${secao(
        'Começar de um modelo',
        `<div class="bts" style="margin-top:0">${Object.entries(MODELOS)
          .map(([k, m]) => botao(m.n, 'usaModelo', { dado: k }))
          .join('')}</div>`,
        'Troca todas as peças. O painel em uso pode ser guardado antes em Aparência, Seus painéis.',
      )}`;
  },
  depois: t => {
    t.addEventListener('change', e => {
      const { i, q } = e.target.dataset;
      if (i == null) return;
      const L = clona(itensCustom()),
        p = L[+i];
      p[q] = q === 's' ? +e.target.value : e.target.value;
      if (q === 't') {
        /* cada tipo tem seus tamanhos, e só o número aceita leitura sem escala */
        if (!TIPOS_PECA[p.t].tam.includes(p.s)) p.s = TIPOS_PECA[p.t].tam[0];
        if (p.t !== 'numero' && !CANAIS[p.k]) p.k = 'v';
      }
      muda(L);
    });
  },
});
function muda(L) {
  mudaAj('custom', L);
  const p = $('.pagina'),
    y = p.scrollTop;
  abre();
  $('.pagina').scrollTop = y;
}
acao({
  viraAmostra() {
    deitado = !deitado;
    muda(clona(itensCustom()));
  },
  sobePeca(e, i) {
    const L = clona(itensCustom());
    i = +i;
    [L[i - 1], L[i]] = [L[i], L[i - 1]];
    muda(L);
  },
  tiraPeca(e, i) {
    muda(clona(itensCustom()).filter((x, j) => j !== +i));
  },
  maisPeca() {
    const L = clona(itensCustom()),
      k = ['agua', 'bat', 'med', 'adm', 'acel', 'avanco', 'maf', 'carga'].find(x => !L.some(i => i.k === x)) || 'agua';
    muda([...L, { k, t: 'barra', s: 2 }]);
  },
  usaModelo(e, k) {
    muda(clona(MODELOS[k].itens));
    diz(`Modelo ${MODELOS[k].n} em uso.`);
  },
});
