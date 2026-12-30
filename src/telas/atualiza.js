/* Atualização do app: baixa em segundo plano e só troca quando a pessoa toca (ou na próxima abertura). */
import { acao, botao, diz } from './ui.js';
import { con } from '../nucleo/estado.js';
let reg = null,
  pronta = null,
  indo = false;
export const versaoPronta = () => !!pronta;
/** Pergunta ao arquivo que chegou de qual montagem ele é. */
const montagemDe = w =>
  new Promise(r => {
    const c = new MessageChannel(),
      t = setTimeout(() => r(null), 1500);
    c.port1.onmessage = e => {
      clearTimeout(t);
      r(e.data);
    };
    w.postMessage('versao', [c.port2]);
  });
async function chegou(w) {
  /* a página já é desta versão (primeira vez depois do app antigo): assume sem avisar */
  if ((await montagemDe(w)) === __MONTAGEM__) {
    w.postMessage('assume');
    return;
  }
  pronta = w;
  if (con.estado !== 'on') diz('Atualização pronta.', 12000, botao('Atualizar', 'atualiza', { tipo: 'txt' }));
}
export function iniciaAtualizacao() {
  if (!navigator.serviceWorker || !/^https?:$/.test(location.protocol)) return;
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
/** Sem modo offline (o Bluefy não oferece), compara a montagem publicada com a desta página. */
async function olhaSite() {
  const t = await (await fetch('index.html', { cache: 'reload' })).text(),
    m = t.match(/app\.js\?v=(\w+)/);
  if (!m) return 'erro';
  if (m[1] === __MONTAGEM__) return 'igual';
  pronta = { postMessage: () => location.reload() };
  return 'pronta';
}
export async function procuraVersao() {
  try {
    if (!reg) return await olhaSite();
    await reg.update();
    if (!reg.installing && !reg.waiting) return 'igual';
    for (let i = 0; i < 60 && !pronta; i++) await new Promise(r => setTimeout(r, 250));
    return pronta ? 'pronta' : 'igual';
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
