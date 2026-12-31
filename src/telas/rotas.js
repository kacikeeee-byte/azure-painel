/* Navegação por endereço (#/diagnostico/codigos): o botão voltar do navegador funciona. */
import { emite } from '../nucleo/eventos.js';
const telas = {};
export function tela(caminho, def) {
  if (telas[caminho]) console.error('[azure] tela repetida: ' + caminho);
  telas[caminho] = def;
}
export const ABAS = [
  ['painel', 'Painel'],
  ['carro', 'Carro'],
  ['diagnostico', 'Diagnóstico'],
  ['desempenho', 'Desempenho'],
  ['ajustes', 'Ajustes'],
];
export let atual = null;
/** 'carro/viagem/123' acha a tela 'carro/viagem' com parâmetro '123'. */
function acha(c) {
  const p = c.split('/');
  for (let i = p.length; i > 0; i--) {
    const k = p.slice(0, i).join('/');
    if (telas[k]) return { k, def: telas[k], arg: p.slice(i).map(decodeURIComponent).join('/') };
  }
  return { k: 'painel', def: telas.painel, arg: '' };
}
const lido = () => location.hash.replace(/^#\/?/, '') || 'painel';
let nav = 0;
export function ir(c, { troca } = {}) {
  if (c === lido() && atual) {
    abre();
    return;
  }
  nav++;
  if (troca) {
    history.replaceState(null, '', '#/' + c);
    abre();
  } else location.hash = '#/' + c;
}
/** Volta um nível. Se a pessoa entrou direto numa tela de dentro, sobe para a tela de cima. */
export function volta() {
  const c = lido();
  if (nav > 0) {
    nav--;
    history.back();
    return;
  }
  const p = c.split('/');
  ir(p.length > 1 ? p.slice(0, -1).join('/') : 'painel', { troca: true });
}
export function abre() {
  const a = acha(lido());
  if (atual && atual.def.sai) atual.def.sai();
  atual = a;
  emite('tela', a);
}
export function iniciaRotas() {
  addEventListener('hashchange', abre);
  abre();
}
