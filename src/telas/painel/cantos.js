/* Leituras nos cantos do painel. Tocar numa delas mostra o detalhe e deixa trocar. */
import { limita } from '../../nucleo/util.js';
import { aj } from '../../nucleo/armazem.js';
import { tanque, media } from '../../carro/consumo.js';
import { CANAIS } from '../../carro/canais.js';
import { EXTRAS, leitura } from './leitura.js';

/* o que aparece em cada lugar enquanto a pessoa não escolhe:
   c = cantos de Arcos e Lâminas deitados, b = fila de baixo deles em pé, p = ao lado do relógio grande em pé */
const PADRAO = {
  c0: 'med',
  c1: 'viagem',
  c2: 'aut',
  c3: 'hora',
  b0: 'med',
  b1: 'viagem',
  b2: 'aut',
  p0: 'med',
  p1: 'aut',
};
/* sem tanque registrado não existe autonomia */
const SEM_TANQUE = { c2: 'adm', b2: 'hora', p1: 'viagem' };
/** Leitura de um canto. */
export function noCanto(l) {
  const k = (aj.troca || {})[l];
  if (k && (CANAIS[k] || EXTRAS[k])) return k;
  return (SEM_TANQUE[l] && !tanque() && SEM_TANQUE[l]) || PADRAO[l];
}
export class Cantos {
  constructor(pai, lugares) {
    pai.insertAdjacentHTML(
      'beforeend',
      lugares
        .map(
          l =>
            `<button class="ct ${l}" data-ac="detalhe" data-lugar="${l}"><small></small><b><span></span> <em></em></b></button>`,
        )
        .join(''),
    );
    this.L = lugares.map(l => {
      const e = pai.querySelector('.ct.' + l);
      return { l, e, c: e.querySelector('small'), t: e.querySelector('span'), u: e.querySelector('em') };
    });
  }
  canais() {
    return this.L.map(o => noCanto(o.l));
  }
  /** f: tamanho do número. onde: posição de cada um, por lugar. some: não cabem nesta tela. */
  poe({ f, onde = {}, some = false }) {
    for (const o of this.L) {
      o.e.hidden = some;
      o.e.style.setProperty('--f', f + 'px');
      Object.assign(o.e.style, onde[o.l]);
    }
    this.quadro(0, performance.now());
  }
  quadro(dt, agora) {
    if (dt && agora - (this.t || 0) < 200) return false;
    this.t = agora;
    for (const o of this.L) {
      const k = noCanto(o.l),
        x = leitura(k),
        sig = k + x.t + x.u + x.nv;
      if (sig === o.sig) continue;
      o.sig = sig;
      o.e.dataset.d = k;
      o.e.setAttribute('aria-label', (EXTRAS[k] || CANAIS[k]).n + ', ver detalhes');
      /* nos cantos a unidade vai no nome, como nos relógios pequenos: o número fica livre da escala ao lado */
      const junto = o.l[0] === 'c' && x.u;
      o.c.textContent = x.c + (junto ? ' ' + x.u : '');
      o.t.textContent = x.t;
      o.u.textContent = junto ? '' : x.u;
      o.e.classList.toggle('av', x.nv === 'av');
      o.e.classList.toggle('al', x.nv === 'al');
    }
    return false;
  }
}
/** Parte cheia do arco de consumo, de 0 a 1. */
export const parteDaMedia = () => {
  const m = media();
  return m == null ? null : limita(m / CANAIS.med.max, 0, 1);
};
