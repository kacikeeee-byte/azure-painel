/* Uma leitura com nome, número e barra inclinada. Usada nos modos Sport, Race e Custom. Tocar abre o detalhe e deixa trocar. */
import { limita, esc } from '../../nucleo/util.js';
import { aj } from '../../nucleo/armazem.js';
import { CANAIS } from '../../carro/canais.js';
import { EXTRAS, leitura } from './leitura.js';

/** Leitura do lugar: a escolhida pela pessoa ou a padrão. */
export const noLugar = (l, padrao) => {
  const k = (aj.troca || {})[l];
  return k && (CANAIS[k] || EXTRAS[k]) ? k : padrao;
};
export class Barrinha {
  /** barra: mostra a barra quando a leitura tem escala. */
  constructor(pai, { lugar, k, barra = true, classe = '' }) {
    this.k = k;
    this.c = CANAIS[k];
    this.barra = barra && !!this.c;
    pai.insertAdjacentHTML(
      'beforeend',
      `<button class="br ${classe}" data-ac="detalhe" data-d="${k}"${lugar ? ` data-lugar="${lugar}"` : ''} aria-label="${esc((EXTRAS[k] || this.c).n)}, ver detalhes"><small></small><b><span>—</span><em></em></b>${this.barra ? '<i><u></u></i>' : ''}</button>`,
    );
    this.el = pai.lastElementChild;
    const q = s => this.el.querySelector(s);
    [this.n, this.v, this.u, this.b] = [q('small'), q('span'), q('em'), q('u')];
  }
  pinta() {
    const x = leitura(this.k),
      sig = x.t + x.u + x.nv;
    if (sig === this.sig) return;
    this.sig = sig;
    if (this.n.textContent !== x.c) this.n.textContent = x.c;
    this.v.textContent = x.t;
    if (this.u.textContent !== x.u) this.u.textContent = x.u;
    if (this.b) {
      const { min, max } = this.c,
        f = x.x == null ? 0 : limita((x.x - min) / (max - min), 0.02, 1);
      this.b.style.transform = `scaleX(${f.toFixed(3)})`;
    }
    for (const n of ['av', 'al']) this.el.classList.toggle(n, x.nv === n);
  }
}
