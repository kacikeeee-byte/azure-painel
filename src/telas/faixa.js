/* Aviso grande: uma faixa embaixo da tela, em qualquer aba, para ler de relance dirigindo.
   A tela encolhe para ela caber, então nenhum relógio fica coberto. */
import { $, esc } from '../nucleo/util.js';
import { ouve, emite } from '../nucleo/eventos.js';
import { le } from '../nucleo/estado.js';
import { icone } from './icones.js';
import { acao } from './ui.js';

const BREVE = 15000,
  F = $('#faixa');
let a = null,
  tm = null;
const titulo = () => (a.id === 'agua' && le('agua') != null ? `Água a ${Math.round(le('agua'))} °C` : a.titulo);
/* num teste guiado o resto do app está bloqueado: a faixa muda para a tela do teste */
ouve('cheia', aberta => {
  $(aberta ? '#cheia' : '#meio').append(F);
});
function mostra(x) {
  const e = F;
  a = x;
  clearTimeout(tm);
  e.className = x.nv;
  e.dataset.ac = 'entendi';
  e.innerHTML = `${icone(x.i)}<div><b>${esc(titulo())}</b>${x.curto ? `<p>${esc(x.curto)}</p>` : ''}</div><button class="bt" data-ac="entendi"><span>Entendi</span></button>`;
  e.hidden = false;
  document.body.classList.add('comfaixa');
  /* atenção some sozinha; perigo fica até a pessoa tocar ou voltar ao normal */
  if (x.nv !== 'al') tm = setTimeout(fecha, BREVE);
  emite('tamanho');
}
function fecha() {
  if (!a) return;
  a = null;
  clearTimeout(tm);
  F.hidden = true;
  document.body.classList.remove('comfaixa');
  emite('tamanho');
}
ouve('aviso', x => {
  if (!x) fecha();
  else if (a && a.nv === 'al' && (x.nv !== 'al' || (a.id === 'agua' && x.id !== 'agua'))) return;
  else mostra(x);
});
/* foi para a demonstração ou para uma gravação: o aviso era do carro, e o número da faixa passaria a ser o de lá */
ouve('origem', fecha);
ouve('passou', id => {
  if (a && a.id === id) fecha();
});
ouve('segundo', () => {
  const b = a && F.querySelector('b');
  if (b && b.textContent !== titulo()) b.textContent = titulo();
});
acao({ entendi: fecha });
