/* Atualização do app: baixa em segundo plano e só troca quando a pessoa toca (ou na próxima abertura). */
import { acao, botao, diz } from './ui.js';
import { $ } from '../nucleo/util.js';
import { con } from '../nucleo/estado.js';
let reg = null,
  pronta = null,
  indo = false;
export const versaoPronta = () => !!pronta;
function chegou(w) {
  pronta = w;
  if (con.estado === 'on') return;
  mostra();
}
function mostra() {
  const m = $('#diz');
  m.innerHTML = `<span>Atualização pronta.</span>${botao('Atualizar', 'atualiza', { tipo: 'txt' })}`;
  m.classList.add('v', 'ac');
  setTimeout(() => m.classList.remove('v', 'ac'), 12000);
}
export function iniciaAtualizacao() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker
    .register('sw.js')
    .then(r => {
      reg = r;
      if (r.waiting && navigator.serviceWorker.controller) chegou(r.waiting);
      r.addEventListener('updatefound', () => {
        const w = r.installing;
        if (w)
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) chegou(w);
          });
      });
    })
    .catch(e => console.warn('[azure] sem funcionamento offline:', e.message));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (indo) location.reload();
  });
}
export async function procuraVersao() {
  if (!reg) return 'erro';
  try {
    await reg.update();
    const w = reg.installing || reg.waiting;
    if (!w) return 'igual';
    for (let i = 0; i < 40 && !pronta; i++) await new Promise(r => setTimeout(r, 250));
    return pronta ? 'pronta' : 'erro';
  } catch (e) {
    return 'erro';
  }
}
acao({
  atualiza() {
    if (!pronta) return;
    indo = true;
    diz('Atualizando.');
    pronta.postMessage('assume');
  },
});
