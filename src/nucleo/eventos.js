/* Barramento de eventos e um único relógio para o app inteiro.
   Eventos: dado, conexao, origem, segundo, quarto, aviso, passou, viagem, consumo, ajustes, tela, cheia, tamanho, gps,
   entrou, queda, codigos, trajeto */
const ouv = {};
export function ouve(ev, fn) {
  (ouv[ev] = ouv[ev] || new Set()).add(fn);
  return () => ouv[ev].delete(fn);
}
export function emite(ev, x) {
  if (!ouv[ev]) return;
  for (const f of [...ouv[ev]]) {
    try {
      f(x);
    } catch (e) {
      console.error('[azure] ' + ev, e);
    }
  }
}
let n = 0,
  t = null;
/** Quatro batidas por segundo; "segundo" sai a cada quatro. Para quando a tela está apagada. */
export function ligaRelogio() {
  if (t) return;
  t = setInterval(() => {
    emite('quarto', performance.now());
    if (++n % 4 === 0) emite('segundo', performance.now());
  }, 250);
}
