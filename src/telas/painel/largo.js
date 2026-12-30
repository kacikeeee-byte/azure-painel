/* Painéis Arcos e Lâminas: duas trilhas de segmentos e a velocidade no meio. Deitado é o formato principal; em pé, a versão resumida. */
import { limita, fx } from '../../nucleo/util.js';
import { le, nivel } from '../../nucleo/estado.js';
import { CANAIS } from '../../carro/canais.js';
import { vermelho, giroTroca, marcha, tabela } from '../../carro/motor.js';
import { imagem } from '../temas.js';
import { Trilha, Mola, COR, apagado, vermelhoApagado } from './anel.js';
import { giroAcorda } from './relogio.js';

const G = Math.PI / 180;
const arcoPos = (cx, cy, r, a1, a2) => {
  const s = a2 > a1 ? 1 : -1;
  return t => {
    const a = (a1 + (a2 - a1) * t) * G,
      c = Math.cos(a),
      k = Math.sin(a);
    return { x: cx + r * c, y: cy + r * k, nx: c, ny: k, tx: -k * s, ty: c * s };
  };
};
/* lâmina: fatias horizontais; ponta no meio, virada para fora */
const laminaPos = (x0, x1, yb, yt, fora) => t => {
  const y = yb + (yt - yb) * t,
    f = 1 - Math.abs(t - 0.5) * 2;
  return { x: x0 + (x1 - x0) * f, y, nx: fora, ny: 0, tx: 0, ty: -1 };
};
const FORMAS = {
  arcos: {
    largo: {
      W: 1600,
      H: 600,
      v: arcoPos(716, 566, 500, 181, 255),
      r: arcoPos(884, 566, 500, 359, 285),
      /* onde começa o "0" da escala: é o ponto mais perto das leituras de canto */
      zero: { x: 149, y: 566 },
      larg: 34,
      lado: 1,
      fs: 30,
    },
    em_pe: { W: 700, H: 860, r: arcoPos(350, 372, 268, 155, 385), larg: 36, lado: 1, fs: 30 },
  },
  laminas: {
    largo: {
      W: 1600,
      H: 600,
      v: laminaPos(470, 268, 556, 44, -1),
      r: laminaPos(1130, 1332, 556, 44, 1),
      larg: 58,
      lado: 1,
      fs: 30,
    },
    em_pe: {
      W: 700,
      H: 860,
      v: laminaPos(160, 40, 640, 40, -1),
      r: laminaPos(540, 660, 640, 40, 1),
      larg: 44,
      lado: -1,
      fs: 24,
    },
  },
};
const E = {
  v: { min: 0, max: 260, n: 52, cada: 40, num: x => x },
  r: { min: 0, max: 7000, n: 70, cada: 1000, num: x => x / 1000 },
};

export class Largo {
  constructor(pai, { tipo, ret, t, escuro }) {
    this.t = t;
    this.escuro = escuro;
    this.F = FORMAS[tipo][ret ? 'em_pe' : 'largo'];
    this.ret = ret;
    const F = this.F;
    this.tr = {};
    this.tx = {};
    this.sig = '';
    const tk = escuro ? t.nu : '#0B0D10';
    let s = `<svg viewBox="0 0 ${F.W} ${F.H}" aria-hidden="true">`;
    for (const k of ['v', 'r']) {
      if (!F[k]) continue;
      const e = E[k],
        pos = F[k];
      this.tr[k] = {
        k,
        e,
        mola: new Mola(0, 10),
        trilha: new Trilha({ pos, n: e.n, larg: F.larg, folga: 0.28 }),
        pico: -1,
        picoT: 0,
      };
      for (let x = e.min; x <= e.max; x += e.cada / (k === 'v' ? 2 : 2)) {
        const p = pos((x - e.min) / (e.max - e.min)),
          g = x % e.cada === 0,
          d = F.larg / 2 + 9,
          c = g ? 15 : 8,
          q = (r, z) =>
            (p.x + F.lado * p.nx * r).toFixed(1) + (z ? ' ' : '" y="') + (p.y + F.lado * p.ny * r).toFixed(1);
        s += `<path d="M${q(d, 1)} L${q(d + c, 1)}" stroke="${tk}" stroke-width="${g ? 3 : 1.6}" stroke-opacity="${g ? 1 : 0.55}"/>`;
        if (g) {
          const tx = String(e.num(x));
          s += `<text x="${q(d + c + 8 + tx.length * 0.3 * F.fs * Math.abs(p.nx) + 0.38 * F.fs * Math.abs(p.ny))}" fill="${tk}" font-size="${F.fs}" font-weight="700" text-anchor="middle" dominant-baseline="central">${tx}</text>`;
        }
      }
    }
    s += '</svg>';
    pai.insertAdjacentHTML(
      'beforeend',
      `<div class="lg ${ret ? 'ep' : 'dt'} ${tipo}">${ret || !t.solta ? '' : ['v', 'r'].map(q => `<img class="lga ${q}" src="${imagem(t, q)}" alt=""${t.filtro ? ` style="filter:${t.filtro}"` : ''}>`).join('')}${s}<canvas></canvas><button class="lgc" data-ac="detalhe" data-d="v" aria-label="Velocidade, ver detalhes"><b class="vel">—</b><small>km/h</small></button><button class="lgm" data-ac="detalhe" data-d="r" aria-label="Rotação e marcha, ver detalhes"><b class="mar">—</b><span class="rot">—</span></button><button class="lgb a" data-ac="detalhe" data-d="agua"><small>Água</small><b>—</b></button><button class="lgb b" data-ac="detalhe" data-d="bat"><small>Bateria</small><b>—</b></button></div>`,
    );
    this.el = pai.lastElementChild;
    this.cv = this.el.querySelector('canvas');
    const q = c => this.el.querySelector(c);
    this.els = { vel: q('.vel'), mar: q('.mar'), rot: q('.rot'), agua: q('.a b'), bat: q('.b b') };
    this.barras = { agua: { m: new Mola(0, 6), el: q('.a') }, bat: { m: new Mola(0, 6), el: q('.b') } };
  }
  /** Altura que ocupa usando a largura toda. */
  altura(w) {
    return (this.F.H * w) / this.F.W;
  }
  /** canto: { w, h } de uma leitura de canto. Encolhe só se a escala fosse encostar nela. */
  poe({ w, h, canto }) {
    const F = this.F;
    let k = Math.min(w / F.W, h / F.H);
    if (canto && F.zero && (h - F.H * k) / 2 + F.zero.y * k + 12 > h - canto.h)
      k = Math.min(k, (w / 2 - canto.w) / (F.W / 2 - F.zero.x));
    const W = F.W * k,
      H = F.H * k;
    Object.assign(this.el.style, {
      width: W + 'px',
      height: H + 'px',
      left: (w - W) / 2 + 'px',
      top: (h - H) / 2 + 'px',
    });
    this.el.style.setProperty('--u', k + 'px');
    const d = Math.min(3, window.devicePixelRatio || 1);
    this.cv.width = Math.round(W * d);
    this.cv.height = Math.round(H * d);
    this.k = this.cv.width / F.W;
    this.sig = '';
    this.quadro(0, performance.now());
  }
  t1(k, v) {
    if (this.tx[k] !== v) {
      this.tx[k] = v;
      this.els[k].textContent = v;
    }
  }
  quadro(dt, agora, varre) {
    let mexe = false,
      sig = '';
    const V = {};
    for (const k in this.tr) {
      const T = this.tr[k],
        e = T.e,
        x = le(k),
        f = varre != null ? varre : x == null ? 0 : limita((x - e.min) / (e.max - e.min), 0, 1);
      mexe = T.mola.anda(f, dt, 0.0015) || mexe;
      const ac = x == null && varre == null ? 0 : Math.round(T.mola.x * e.n);
      if (ac - 1 >= T.pico) {
        T.pico = ac - 1;
        T.picoT = agora;
      } else if (agora - T.picoT > 2500) T.pico = Math.max(ac - 1, T.pico - 1);
      if (agora - T.picoT < 2600 && T.pico > 0) mexe = true;
      V[k] = { ac, p: T.pico };
      sig += k + ac + ',' + T.pico + ';';
    }
    const iv = Math.round(vermelho() / 100),
      it = Math.round(giroTroca() / 100),
      at = apagado(this.escuro),
      va = vermelhoApagado(this.escuro);
    sig += iv + '|' + it;
    for (const k in this.barras) {
      const B = this.barras[k],
        c = CANAIS[k],
        x = le(k);
      mexe = B.m.anda(x == null ? 0 : limita((x - c.min) / (c.max - c.min), 0, 1), dt, 0.003) || mexe;
      B.nv = nivel(k);
      B.n = x == null ? 0 : Math.max(1, Math.round(B.m.x * 18));
      sig += k + B.n + B.nv;
      if (B.cl !== B.nv) {
        B.cl = B.nv;
        B.el.classList.toggle('av', B.nv === 'av');
        B.el.classList.toggle('al', B.nv === 'al');
      }
    }
    if (sig !== this.sig) {
      this.sig = sig;
      const c = this.cv.getContext('2d');
      c.clearRect(0, 0, this.cv.width, this.cv.height);
      for (const k in this.tr) {
        const { ac, p } = V[k];
        this.tr[k].trilha.pinta(
          c,
          this.k,
          k === 'v'
            ? i => (i < ac || (i === p && ac) ? this.t.luz : at)
            : i => (i < ac || (i === p && ac) ? (i >= iv ? COR.al : i >= it ? COR.av : this.t.luz) : i >= iv ? va : at),
        );
      }
      const R = this.ret
        ? { agua: [54, 806, 270], bat: [376, 806, 270] }
        : { agua: [560, 538, 220], bat: [820, 538, 220] };
      for (const k in R) {
        const [x, y, w] = R[k],
          B = this.barras[k],
          q = w / 18;
        for (let i = 0; i < 18; i++) {
          c.fillStyle = i < B.n ? (B.nv ? COR[B.nv] : this.t.luz) : at;
          c.fillRect((x + i * q) * this.k, y * this.k, q * 0.72 * this.k, 12 * this.k);
        }
      }
    }
    if (agora - (this.nT || 0) > 90 || !mexe) {
      this.nT = agora;
      const v = le('v'),
        r = le('r'),
        m = marcha();
      this.t1('vel', v == null ? '—' : String(Math.round(v)));
      this.t1('mar', m == null ? (r != null && !tabela().t.length ? '' : '—') : typeof m === 'number' ? m + 'ª' : m);
      this.t1(
        'rot',
        r == null ? '— rpm' : (this.tr.r ? Math.round(this.tr.r.mola.x * 700) * 10 : Math.round(r / 10) * 10) + ' rpm',
      );
      for (const k of ['agua', 'bat']) {
        const x = le(k);
        this.t1(k, x == null ? '—' : fx(x, CANAIS[k].d) + ' ' + CANAIS[k].u);
      }
      if (r >= giroAcorda()) this.vivoAte = agora + 3000;
      this.el.classList.toggle('vivo', agora < (this.vivoAte || 0));
      const tr = r != null && r >= giroTroca();
      if (tr !== this.troca) {
        this.troca = tr;
        this.el.classList.toggle('troca', tr);
      }
    }
    return mexe;
  }
}
