/* Voz, bipes e tela acesa. */
import { aj } from './armazem.js';
let ctx = null;
export function fala(t, sempre) {
  if ((!aj.voz && !sempre) || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'pt-BR';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {
    /* sem voz neste aparelho */
  }
}
export function bip(f = 880, d = 0.12, v = 0.2, tipo = 'square') {
  if (!aj.sons) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime;
    o.type = tipo;
    o.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch (e) {
    /* sem som neste aparelho */
  }
}
/* o iPhone só libera som e tela acesa depois de um toque */
let trava = null;
async function telaAcesa() {
  try {
    const b = navigator.bluetooth;
    if (b && b.setScreenDimEnabled) b.setScreenDimEnabled(false);
  } catch (e) {
    /* só o Bluefy tem */
  }
  try {
    if ('wakeLock' in navigator && !trava && document.visibilityState === 'visible') {
      trava = await navigator.wakeLock.request('screen');
      trava.addEventListener('release', () => {
        trava = null;
      });
    }
  } catch (e) {
    trava = null;
  }
}
export function iniciaVoz() {
  document.addEventListener('pointerup', () => {
    try {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    } catch (e) {
      /* ignora */
    }
    telaAcesa();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') telaAcesa();
  });
}
