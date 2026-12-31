/* Ponto de partida do Azure. */
import { $, $$, esc, deNoite } from './nucleo/util.js';
import { ouve, ligaRelogio } from './nucleo/eventos.js';
import { aj, MODELO } from './nucleo/armazem.js';
import { con, ehDemo, le } from './nucleo/estado.js';
import { iniciaVoz } from './nucleo/voz.js';
import { iniciaUi, diz, acoes } from './telas/ui.js';
import { iniciaRotas, ABAS, atual } from './telas/rotas.js';
import { icone } from './telas/icones.js';
import { escuroAgora } from './telas/painel/index.js';
import { tentaSozinho } from './carro/conexao.js';
import { avisos, cd } from './carro/vigias.js';
import { marcha, tabela } from './carro/motor.js';
import './carro/saude.js';
import './carro/medidas.js';
import './carro/caixa.js';
import './carro/guardian.js';
import './carro/pista.js';
import './carro/trajeto.js';
import './carro/navega.js';
import './telas/carro.js';
import './telas/viagem.js';
import './telas/tanque.js';
import './telas/consumo.js';
import './telas/diagnostico.js';
import './telas/guardian.js';
import './telas/desempenho.js';
import './telas/ajustes.js';
import './telas/montar.js';
import './telas/detalhe.js';
import './telas/faixa.js';
import './telas/destino.js';
import { iniciaAtualizacao } from './telas/atualiza.js';

$('#abas').innerHTML = ABAS.map(([k, n]) => `<button data-ir="${k}">${icone(k)}<span>${n}</span></button>`).join('');
let saiu = null;
ouve('tela', a => {
  const t = $('#tela'),
    aba = a.k.split('/')[0];
  $$('#abas button').forEach(b => b.setAttribute('aria-current', b.dataset.ir === aba));
  if (saiu) {
    saiu();
    saiu = null;
  }
  t.innerHTML = aba === 'painel' ? a.def.html(a.arg) : `<div class="pagina">${topo(a)}${a.def.html(a.arg)}</div>`;
  document.title = (typeof a.def.titulo === 'function' ? a.def.titulo(a.arg) : a.def.titulo) + ' | ' + MODELO.nome;
  if (a.def.depois) saiu = a.def.depois(t, a.arg) || null;
});
function topo(a) {
  const n = typeof a.def.titulo === 'function' ? a.def.titulo(a.arg) : a.def.titulo,
    d = a.k.includes('/');
  return `<header class="topo${d ? ' dentro' : ''}">${d ? `<button class="ib" data-volta aria-label="Voltar">${icone('volta')}</button>` : ''}<h1>${esc(n)}</h1></header>`;
}

/* ---------- claro, escuro e noite ---------- */
function clima() {
  document.documentElement.classList.toggle('claro', !escuroAgora());
  const noCarro = atual && atual.k === 'painel' && con.estado === 'on' && !ehDemo();
  document.documentElement.classList.toggle(
    'noite',
    noCarro && (aj.noite === 'sempre' || (aj.noite === 'auto' && deNoite())),
  );
  $('meta[name=theme-color]').content = escuroAgora() ? '#000000' : '#F1F4F6';
}
ouve('ajustes', clima);
ouve('conexao', clima);
ouve('tela', clima);
let n = 0;
ouve('segundo', () => {
  if (++n % 60 === 0) clima();
});
clima();

addEventListener('error', e => {
  console.error('[azure]', e.message);
  if (!window.__avisouErro) {
    window.__avisouErro = 1;
    diz('Algo falhou no app: ' + e.message + '. Mande um print no chat.', 8000);
  }
});
/* pede ao navegador para não apagar os dados quando faltar espaço */
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
iniciaUi();
iniciaVoz();
iniciaRotas();
ligaRelogio();
iniciaAtualizacao();
tentaSozinho();
if (__TESTE__) window.__azure = { acoes, con, le, aj, avisos, marcha, tabela, cd, modelo: MODELO.nome };
