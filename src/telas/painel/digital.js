/* Painel digital e modo Foco: números grandes, luzes de troca e blocos com a faixa normal marcada. */
import { limita } from '../../nucleo/util.js';
import { aj } from '../../nucleo/armazem.js';
import { le, nivel, normalAgora, foraDoNormal } from '../../nucleo/estado.js';
import { CANAIS } from '../../carro/canais.js';
import { vermelho, giroTroca, marcha, tabela } from '../../carro/motor.js';
import { leitura } from './leitura.js';
import { giroAcorda } from './relogio.js';

const N = 24;
/** Fila de luzes de troca: enche nos 2.400 rpm antes do ponto e pisca ao chegar nele. */
class Luzes {
  constructor(pai) {
    pai.insertAdjacentHTML('beforeend', `<div class="lz" aria-hidden="true">${'<i></i>'.repeat(N)}</div>`);
    this.el = pai.lastElementChild;
    this.i = [...this.el.children];
    this.n = -1;
  }
  poe(r) {
    const g = giroTroca(),
      n = r == null ? 0 : limita(Math.round(((r - (g - 2400)) / 2400) * N), 0, N);
    if (n !== this.n) {
      this.n = n;
      this.i.forEach((e, i) => {
        e.className = i < n ? (i >= N - 3 ? 'v' : i >= N - 9 ? 'm' : 'a') : '';
      });
    }
    const t = r != null && r >= g;
    if (t !== this.t) {
      this.t = t;
      this.el.classList.toggle('troca', t);
    }
  }
}
const texto = k => {
  if (k === 'g') {
    const m = marcha();
    if (m == null && le('r') != null && !tabela().t.length) return ''; // ainda aprendendo o câmbio
    return m == null ? '—' : typeof m === 'number' ? m + 'ª' : m;
  }
  const x = le(k);
  return k === 'r' && x != null ? String(Math.round(x / 10) * 10) : leitura(k).t;
};

export class Digital {
  constructor(pai, { ret }) {
    this.ks = aj.blocos.filter(k => CANAIS[k]);
    this.tx = {};
    pai.insertAdjacentHTML('beforeend', '<div class="dg"></div>');
    this.el = pai.lastElementChild;
    this.lz = new Luzes(this.el);
    this.el.insertAdjacentHTML(
      'beforeend',
      `<div class="dgt"><button class="v" data-ac="detalhe" data-d="v"><b data-k="v">—</b><small>km/h</small></button><button class="g" data-ac="detalhe" data-d="r" aria-label="Marcha"><b data-k="g">—</b></button><button class="r" data-ac="detalhe" data-d="r"><b data-k="r">—</b><small>rpm</small></button></div><div class="dgb"></div>`,
    );
    this.gr = this.el.querySelector('.dgb');
    this.ret = ret;
    this.tops = [...this.el.querySelectorAll('.dgt [data-k]')];
    this.b = [];
  }
  poe({ w, h }) {
    Object.assign(this.el.style, { width: w + 'px', height: h + 'px' });
    const cols = this.ret ? 2 : w > 1100 ? 4 : 3,
      hA = this.ret ? h * 0.64 : h - 26,
      lin = Math.max(2, Math.floor(hA / (this.ret ? 62 : 74))),
      n = Math.min(this.ks.length, cols * lin);
    this.gr.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    if (n !== this.nb) {
      this.nb = n;
      this.gr.innerHTML = this.ks
        .slice(0, n)
        .map(k => {
          const c = CANAIS[k];
          return `<button class="bl" data-ac="detalhe" data-d="${k}"><small>${c.c}</small><span><b>—</b> <em>${c.u}</em></span><i class="tr"><u></u><s></s></i></button>`;
        })
        .join('');
      this.b = this.ks.slice(0, n).map((k, i) => {
        const e = this.gr.children[i];
        return {
          k,
          e,
          b: e.querySelector('b'),
          em: e.querySelector('em'),
          u: e.querySelector('u'),
          s: e.querySelector('s'),
        };
      });
      this.tx = {};
    }
    this.quadro(0, performance.now());
  }
  canais() {
    return ['r', 'v', ...this.ks];
  }
  quadro(dt, agora) {
    if (dt && agora - (this.t || 0) < 90) return false;
    this.t = agora;
    this.lz.poe(le('r'));
    for (const e of this.tops) {
      const v = texto(e.dataset.k);
      if (e.textContent !== v) e.textContent = v;
    }
    if ((le('r') || 0) >= giroAcorda()) this.vivoAte = agora + 3000;
    this.el.classList.toggle('vivo', agora < (this.vivoAte || 0));
    const rr = (le('r') || 0) >= vermelho();
    if (rr !== this.rr) {
      this.rr = rr;
      this.el.classList.toggle('corte', rr);
    }
    for (const o of this.b) {
      const c = CANAIS[o.k],
        { t: v, u: un, x } = leitura(o.k),
        f = normalAgora(o.k),
        nv = nivel(o.k) || (aj.refs && foraDoNormal(o.k) ? 'av' : ''),
        pc = y => limita((y - c.min) / (c.max - c.min), 0, 1) * 100,
        sig = v + un + nv + (f ? f.lo + '-' + f.hi : '');
      if (this.tx[o.k] === sig) continue;
      this.tx[o.k] = sig;
      o.b.textContent = v;
      o.em.textContent = un;
      o.e.className = 'bl ' + (v === '—' ? 'na' : nv);
      o.s.style.left = x == null ? '0' : pc(x) + '%';
      o.s.style.opacity = x == null ? 0 : 1;
      if (f) {
        o.u.style.left = pc(f.lo) + '%';
        o.u.style.width = Math.max(2, pc(f.hi) - pc(f.lo)) + '%';
        o.u.hidden = false;
      } else o.u.hidden = true;
    }
    return false;
  }
}
const dadosFoco = k => (k === 'g' ? { c: 'Marcha', u: '' } : CANAIS[k]);
export class Foco {
  constructor(pai) {
    this.f = Object.assign({ a: 'v', b: 'r', c: 'g' }, aj.foco);
    pai.insertAdjacentHTML('beforeend', '<div class="fo"></div>');
    this.el = pai.lastElementChild;
    this.lz = new Luzes(this.el);
    this.el.insertAdjacentHTML(
      'beforeend',
      `<div class="fog">${['a', 'b', 'c']
        .map(q => {
          const k = this.f[q],
            c = dadosFoco(k) || CANAIS.v;
          return `<button class="q${q}" data-ac="detalhe" data-d="${k === 'g' ? 'r' : k}"><b data-k="${k}">—</b><small>${c.c}${c.u ? ', ' + c.u : ''}</small></button>`;
        })
        .join('')}</div>`,
    );
    this.bs = [...this.el.querySelectorAll('[data-k]')];
  }
  canais() {
    return ['r', 'v', this.f.a, this.f.b, this.f.c];
  }
  poe({ w, h }) {
    Object.assign(this.el.style, { width: w + 'px', height: h + 'px' });
    const r = h > w,
      H = h - 34;
    this.cx = r
      ? { a: [w * 0.94, H * 0.42], b: [w * 0.5, H * 0.24], c: [w * 0.4, H * 0.24] }
      : { a: [w * 0.58, H * 0.78], b: [w * 0.33, H * 0.34], c: [w * 0.33, H * 0.34] };
    this.bs.forEach(e => {
      e.dataset.t = '';
    });
    this.quadro(0, performance.now());
  }
  /* o número enche o espaço, mas só muda de tamanho quando muda a quantidade de dígitos */
  ajusta(e, i, n) {
    const [w, h] = this.cx['abc'[i]];
    e.style.fontSize = Math.floor(Math.min(h, w / (Math.max(2, n) * 0.62))) + 'px';
  }
  quadro(dt, agora) {
    if (dt && agora - (this.t || 0) < 90) return false;
    this.t = agora;
    this.lz.poe(le('r'));
    for (const [i, e] of this.bs.entries()) {
      const k = e.dataset.k,
        v = texto(k);
      if (e.textContent !== v) e.textContent = v;
      const n = v.replace(',', '').length;
      if (e.dataset.t !== String(n)) {
        e.dataset.t = n;
        this.ajusta(e, i, n);
      }
      if (k === 'g' || k === 'cons') {
        const t = k === 'cons' ? 'Imediato, ' + leitura(k).u : v === '' ? 'Aprendendo as marchas' : 'Marcha',
          sm = e.nextElementSibling;
        if (sm.textContent !== t) sm.textContent = t;
      }
      const nv = k === 'g' ? '' : nivel(k);
      if (e.nv !== nv) {
        e.nv = nv;
        e.parentElement.classList.toggle('av', nv === 'av');
        e.parentElement.classList.toggle('al', nv === 'al');
      }
    }
    return false;
  }
}
