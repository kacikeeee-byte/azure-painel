/* Modo Custom: a pessoa monta. Cada peça tem leitura, tipo e tamanho; o app encaixa tudo do maior jeito possível,
   deitado ou em pé, então ninguém precisa arrastar nada ao milímetro. */
import { esc } from '../../nucleo/util.js';
import { aj, F30 } from '../../nucleo/armazem.js';
import { hist } from '../../nucleo/estado.js';
import { CANAIS } from '../../carro/canais.js';
import { marcha } from '../../carro/motor.js';
import { EXTRAS, leitura } from './leitura.js';
import { Grande, Pequeno } from './relogio.js';
import { Barrinha } from './barrinha.js';
import { COR, apagado } from './anel.js';

export const TIPOS_PECA = {
  relogio: { n: 'Ponteiro', tam: [4, 9] },
  anel: { n: 'Luzes', tam: [1, 4] },
  numero: { n: 'Número', tam: [2, 1, 4] },
  barra: { n: 'Barra', tam: [2, 1, 4] },
  grafico: { n: 'Gráfico', tam: [2, 4] },
};
/** Colunas e linhas que cada tamanho ocupa. */
export const TAMANHOS = {
  1: { n: 'Pequeno', w: 1, h: 1 },
  2: { n: 'Largo', w: 2, h: 1 },
  4: { n: 'Grande', w: 2, h: 2 },
  9: { n: 'Enorme', w: 3, h: 3 },
};
export const MODELOS = {
  pista: {
    n: 'Pista',
    itens: [
      { k: 'r', t: 'relogio', s: 9 },
      { k: 'v', t: 'numero', s: 4 },
      { k: 'acel', t: 'grafico', s: 2 },
      { k: 'agua', t: 'barra', s: 2 },
      { k: 'bat', t: 'barra', s: 2 },
      { k: 'pot', t: 'barra', s: 2 },
    ],
  },
  viagem: {
    n: 'Viagem',
    itens: [
      { k: 'v', t: 'relogio', s: 9 },
      { k: 'med', t: 'relogio', s: 4 },
      { k: 'aut', t: 'numero', s: 2 },
      { k: 'viagem', t: 'numero', s: 2 },
      { k: 'agua', t: 'anel', s: 1 },
      { k: 'hora', t: 'numero', s: 2 },
      { k: 'bat', t: 'anel', s: 1 },
    ],
  },
  motor: {
    n: 'Motor',
    itens: [
      { k: 'r', t: 'relogio', s: 4 },
      { k: 'agua', t: 'relogio', s: 4 },
      { k: 'maf', t: 'grafico', s: 4 },
      { k: 'avanco', t: 'barra', s: 2 },
      { k: 'carga', t: 'barra', s: 2 },
      { k: 'map', t: 'barra', s: 2 },
      { k: 'ltft1', t: 'barra', s: 2 },
      { k: 'ltft2', t: 'barra', s: 2 },
      { k: 'bat', t: 'barra', s: 2 },
    ],
  },
};
if (F30) {
  MODELOS.motor.itens = MODELOS.motor.itens.filter(i => i.k !== 'ltft2');
  MODELOS.turbo = {
    n: 'Turbo',
    itens: [
      { k: 'turbo', t: 'relogio', s: 9 },
      { k: 'r', t: 'relogio', s: 9 },
      { k: 'v', t: 'numero', s: 4 },
      { k: 'pot', t: 'barra', s: 2 },
      { k: 'adm', t: 'barra', s: 2 },
      { k: 'oleo', t: 'barra', s: 2 },
      { k: 'agua', t: 'barra', s: 2 },
    ],
  };
}
export const itensCustom = () =>
  aj.custom && aj.custom.length ? aj.custom : (F30 ? MODELOS.turbo : MODELOS.pista).itens;

/** Encaixa as peças em ordem, cada uma no primeiro vão livre, e escolhe o número de colunas que deixa tudo maior. */
export function encaixa(L, w, h, vao = 8) {
  let m = null;
  const larga = Math.max(...L.map(i => TAMANHOS[i.s].w));
  for (let cols = larga; cols <= 14; cols++) {
    const ocup = [],
      pos = [];
    for (const it of L) {
      const { w: iw, h: ih } = TAMANHOS[it.s];
      let achou = null;
      for (let y = 0; !achou; y++)
        for (let x = 0; x + iw <= cols && !achou; x++) {
          let livre = true;
          for (let a = 0; a < ih && livre; a++)
            for (let b = 0; b < iw && livre; b++) if (ocup[(y + a) * cols + x + b]) livre = false;
          if (livre) achou = { x, y, w: iw, h: ih };
        }
      for (let a = 0; a < ih; a++) for (let b = 0; b < iw; b++) ocup[(achou.y + a) * cols + achou.x + b] = 1;
      pos.push(achou);
    }
    const lin = Math.max(...pos.map(p => p.y + p.h)),
      usa = Math.max(...pos.map(p => p.x + p.w)),
      c = Math.min((w - vao * (usa - 1)) / usa, (h - vao * (lin - 1)) / lin);
    if (!m || c > m.c) m = { c, pos, lin, usa };
  }
  /* sobra de largura vira peça mais larga (até um terço), nunca buraco no meio */
  const cl = Math.min((w - vao * (m.usa - 1)) / m.usa, m.c * 1.34),
    ch = Math.min((h - vao * (m.lin - 1)) / m.lin, m.c * 1.34),
    x0 = (w - cl * m.usa - vao * (m.usa - 1)) / 2,
    y0 = (h - ch * m.lin - vao * (m.lin - 1)) / 2;
  return m.pos.map(p => ({
    x: x0 + p.x * (cl + vao),
    y: y0 + p.y * (ch + vao),
    w: p.w * cl + (p.w - 1) * vao,
    h: p.h * ch + (p.h - 1) * vao,
  }));
}

class Numero {
  constructor(pai, { k, barra }) {
    if (k === 'g') {
      pai.insertAdjacentHTML(
        'beforeend',
        '<button class="br so" data-ac="detalhe" data-d="r" aria-label="Marcha"><small>Marcha</small><b><span>—</span></b></button>',
      );
      this.el = pai.lastElementChild;
      this.v = this.el.querySelector('span');
    } else {
      this.b = new Barrinha(pai, { k, barra });
      this.el = this.b.el;
      this.el.classList.add('so');
    }
  }
  poe({ x, y, w, h }) {
    Object.assign(this.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    this.el.style.setProperty('--f', Math.min(h * (this.b && this.b.barra ? 0.42 : 0.5), w * 0.27).toFixed(1) + 'px');
    this.quadro(0, 0);
  }
  quadro(dt, agora) {
    if (dt && agora - (this.t || 0) < 120) return false;
    this.t = agora;
    if (this.b) this.b.pinta();
    else {
      const m = marcha(),
        s = m == null ? '–' : typeof m === 'number' ? m + 'ª' : m;
      if (this.v.textContent !== s) this.v.textContent = s;
    }
    return false;
  }
}
class Grafico {
  constructor(pai, { k, t, escuro }) {
    Object.assign(this, { k, t, escuro });
    this.c = CANAIS[k];
    pai.insertAdjacentHTML(
      'beforeend',
      `<button class="br so gf1" data-ac="detalhe" data-d="${k}" aria-label="${esc(this.c.n)}, ver detalhes"><small>${this.c.c}</small><b><span>—</span><em>${this.c.u}</em></b><canvas></canvas></button>`,
    );
    this.el = pai.lastElementChild;
    this.cv = this.el.querySelector('canvas');
    this.v = this.el.querySelector('span');
  }
  poe({ x, y, w, h }) {
    Object.assign(this.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    this.el.style.setProperty('--f', Math.min(h * 0.24, w * 0.15).toFixed(1) + 'px');
    this.d = Math.min(3, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * this.d);
    this.cv.height = Math.round(this.cv.clientHeight * this.d);
    this.quadro(0, performance.now());
  }
  quadro(dt, agora) {
    if (dt && agora - (this.q || 0) < 200) return false;
    this.q = agora;
    const x = leitura(this.k);
    if (this.v.textContent !== x.t) this.v.textContent = x.t;
    const P = (hist[this.k] || []).filter(p => agora - p[0] < 61000),
      c = this.cv.getContext('2d'),
      W = this.cv.width,
      H = this.cv.height;
    c.clearRect(0, 0, W, H);
    if (P.length < 2 || !H) return false;
    const vs = P.map(p => p[1]),
      min = Math.min(...vs),
      max = Math.max(...vs),
      folga = Math.max((max - min) * 0.12, (this.c.max - this.c.min) * 0.04),
      a = min - folga,
      b = max + folga;
    c.strokeStyle = apagado(this.escuro);
    c.lineWidth = this.d;
    c.beginPath();
    c.moveTo(0, H - this.d);
    c.lineTo(W, H - this.d);
    c.stroke();
    c.beginPath();
    P.forEach(([t, v], i) => {
      const px = W - ((agora - t) / 60000) * W,
        py = H - ((v - a) / (b - a)) * H;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    c.strokeStyle = x.nv ? COR[x.nv] : this.t.luz;
    c.lineWidth = 2.2 * this.d;
    c.lineJoin = 'round';
    c.stroke();
    return false;
  }
}
const serve = i =>
  i && TIPOS_PECA[i.t] && TAMANHOS[i.s] && (CANAIS[i.k] || ((EXTRAS[i.k] || i.k === 'g') && i.t === 'numero'));

export class Custom {
  constructor(pai, op) {
    pai.insertAdjacentHTML('beforeend', '<div class="cu"></div>');
    this.el = pai.lastElementChild;
    this.L = itensCustom().filter(serve);
    this.p = this.L.map(({ k, t }, i) =>
      t === 'relogio'
        ? new Grande(this.el, { canal: k, centro: k === 'r' ? 'g' : k, pe: k === 'r' ? 'r' : null, ...op })
        : t === 'anel'
          ? new Pequeno(this.el, { lugar: ['agua', 'bat', 'adm', 'carga', 'acel', 'avanco'][i % 6], canal: k, ...op })
          : t === 'grafico'
            ? new Grafico(this.el, { k, ...op })
            : new Numero(this.el, { k, barra: t === 'barra' }),
    );
    if (!this.p.length) this.el.innerHTML = '<p class="cuv">Monte o painel em Ajustes, Modos, Custom.</p>';
  }
  canais() {
    return ['r', 'v', ...this.L.map(i => i.k)];
  }
  poe({ w, h }) {
    if (!this.p.length) return;
    const R = encaixa(this.L, w, h);
    this.p.forEach((p, i) => {
      const r = R[i];
      if (p instanceof Grande || p instanceof Pequeno) {
        const d = Math.min(r.w, r.h);
        p.poe({ x: r.x + (r.w - d) / 2, y: r.y + (r.h - d) / 2, d });
      } else p.poe(r);
    });
  }
  quadro(dt, agora, varre) {
    let m = false;
    for (const p of this.p) m = p.quadro(dt, agora, varre) || m;
    return m;
  }
}
